import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { activityStatus } from '../src/shared/constants';
import { SEED_ACTIVITY_COUNT } from '../src/server/db/seed';
import { SETUP_TOKEN, closeTestDatabase, createTestApp, type TestApp } from './helpers';

afterAll(closeTestDatabase);

let t: TestApp;
beforeEach(async () => {
  t = await createTestApp();
});

const year = new Date().getUTCFullYear();

describe('activity status (computed)', () => {
  it('derives status from dates and verified progress', () => {
    expect(activityStatus('2026-03-01', '2026-09-30', 100, '2026-05-01')).toBe('selesai');
    expect(activityStatus('2026-03-01', '2026-09-30', 40, '2026-02-01')).toBe('belum_mulai');
    expect(activityStatus('2026-03-01', '2026-09-30', 40, '2026-05-01')).toBe('berjalan');
    expect(activityStatus('2026-03-01', '2026-09-30', 99.9, '2026-10-01')).toBe('terlambat');
  });
});

describe('programmes and activities', () => {
  it('lists programmes with budget-weighted progress for every role, OPD only their own', async () => {
    const pimpinan = await t.login('pimpinan');
    const { data } = await (await t.request('/programs', { cookie: pimpinan })).json();
    expect(data).toHaveLength(8);
    expect(data.reduce((s: number, p: { activities: number }) => s + p.activities, 0)).toBe(SEED_ACTIVITY_COUNT);
    const opd = await (await t.request('/programs', { cookie: await t.login('opd') })).json();
    expect(opd.data.map((p: { code: string }) => p.code).sort()).toEqual(['P.01', 'P.07']);
  });

  it('filters activities by status, keyword and unit', async () => {
    const cookie = await t.login('perencana');
    const late = await (await t.request('/activities?status=terlambat', { cookie })).json();
    expect(late.data.length).toBeGreaterThanOrEqual(4);
    expect(late.data.every((a: { status: string }) => a.status === 'terlambat')).toBe(true);
    const q = await (await t.request('/activities?q=Embung', { cookie })).json();
    expect(q.data).toHaveLength(1);
    const wildcard = await (await t.request('/activities?q=%25', { cookie })).json();
    expect(wildcard.data).toHaveLength(0);
  });

  it('lets managers create, edit and delete programmes and activities with validation', async () => {
    const cookie = await t.login('perencana');
    const unit = await t.unitId('DINSOS');
    expect((await t.request('/programs', { method: 'POST', cookie, json: { code: 'P.09', name: 'Program Uji Coba', description: 'Program sintetis untuk pengujian otomatis.', unit_id: unit } })).status).toBe(201);
    expect((await t.request('/programs', { method: 'POST', cookie, json: { code: 'P.09', name: 'Program Uji Dua', description: 'Duplikat kode program untuk pengujian.', unit_id: unit } })).status).toBe(409);
    const programId = Number(await t.db.prepare("SELECT id FROM programs WHERE code = 'P.09'").first('id'));
    const bad = await t.request('/activities', { method: 'POST', cookie, json: { program_id: programId, code: 'X1', name: 'Kegiatan', unit_id: unit, location: 'Lembah Subur', start_date: `${year}-05-01`, end_date: `${year}-04-01`, budget: 10 } });
    expect(bad.status).toBe(422);
    const errors = (await bad.json()).errors;
    expect(errors.code).toBeDefined();
    expect(errors.budget).toBeDefined();
    const ok = await t.request('/activities', { method: 'POST', cookie, json: { program_id: programId, code: 'P.09.01', name: 'Kegiatan Uji Coba', unit_id: unit, location: 'Lembah Subur', start_date: `${year}-02-01`, end_date: `${year}-11-30`, budget: 250_000_000 } });
    expect(ok.status).toBe(201);
    const id = (await ok.json()).data.id;
    expect((await t.request(`/activities/${id}/indicators`, { method: 'POST', cookie, json: { name: 'Peserta terlayani', unit_label: 'orang', baseline: 0, target: 100, polarity: 'naik' } })).status).toBe(201);
    expect((await t.request(`/programs/${programId}`, { method: 'DELETE', cookie })).status).toBe(409);
    expect((await t.request(`/activities/${id}`, { method: 'DELETE', cookie })).status).toBe(200);
    expect((await t.request(`/programs/${programId}`, { method: 'DELETE', cookie })).status).toBe(200);
  });

  it('refuses writes by OPD staff and the leader, and refuses deleting an activity that has reports', async () => {
    const used = Number(await t.db.prepare('SELECT activity_id FROM reports LIMIT 1').first('activity_id'));
    for (const role of ['opd', 'pimpinan'] as const) {
      const cookie = await t.login(role);
      expect((await t.request('/programs', { method: 'POST', cookie, json: {} })).status, role).toBe(403);
      expect((await t.request(`/activities/${used}`, { method: 'DELETE', cookie })).status, role).toBe(403);
    }
    expect((await t.request(`/activities/${used}`, { method: 'DELETE', cookie: await t.login('perencana') })).status).toBe(409);
  });

  it('does not let the ceiling drop below reported realisation', async () => {
    const row = await t.db.prepare('SELECT a.id, a.program_id, a.code, a.name, a.unit_id, a.location, a.start_date, a.end_date, MAX(r.realization) AS spent FROM activities a JOIN reports r ON r.activity_id = a.id WHERE r.realization > 0 GROUP BY a.id, a.program_id, a.code, a.name, a.unit_id, a.location, a.start_date, a.end_date LIMIT 1').first<Record<string, unknown>>();
    const res = await t.request(`/activities/${row!.id}`, { method: 'PUT', cookie: await t.login('admin'), json: { ...row, budget: Number(row!.spent) - 1_000_000 } });
    expect(res.status).toBe(422);
  });
});

describe('dashboard, timeline, recap, scenarios, public summary', () => {
  it('summarises the year for managers and scopes OPD staff to their unit', async () => {
    const all = await (await t.request('/dashboard', { cookie: await t.login('pimpinan') })).json();
    expect(all.totals.activities).toBe(SEED_ACTIVITY_COUNT);
    expect(all.totals.terlambat).toBeGreaterThanOrEqual(4);
    expect(all.by_unit).toHaveLength(6);
    expect(all.quarters).toHaveLength(4);
    expect(all.totals.pending).toBe(all.pending.length > 7 ? all.totals.pending : all.pending.length);
    const opd = await (await t.request('/dashboard', { cookie: await t.login('opd') })).json();
    expect(opd.by_unit).toHaveLength(1);
    expect(opd.totals.activities).toBe(8);
  });

  it('serves the Gantt timeline and recaps by programme, unit and kecamatan, logging exports', async () => {
    const cookie = await t.login('perencana');
    const timeline = await (await t.request('/timeline', { cookie })).json();
    expect(timeline.data).toHaveLength(SEED_ACTIVITY_COUNT);
    for (const group of ['program', 'unit', 'location']) {
      const recap = await (await t.request(`/recap?group=${group}`, { cookie })).json();
      expect(recap.data.reduce((s: number, r: { activities: number }) => s + r.activities, 0)).toBe(SEED_ACTIVITY_COUNT);
    }
    const exported = await (await t.request('/recap?group=unit&all=1', { cookie })).json();
    expect(exported.rows).toHaveLength(SEED_ACTIVITY_COUNT);
    expect(Number(await t.db.prepare("SELECT COUNT(*) AS n FROM activity_logs WHERE action = 'exported'").first('n'))).toBe(1);
  });

  it('saves budget scenarios within ±50 % without touching activity ceilings', async () => {
    const before = Number(await t.db.prepare('SELECT SUM(budget) AS n FROM activities').first('n'));
    const cookie = await t.login('perencana');
    const program = Number(await t.db.prepare("SELECT id FROM programs WHERE code = 'P.04'").first('id'));
    expect((await t.request('/scenarios', { method: 'POST', cookie, json: { name: 'Uji skenario', adjustments: { [program]: 80 } } })).status).toBe(422);
    expect((await t.request('/scenarios', { method: 'POST', cookie, json: { name: 'Uji skenario', adjustments: { 99999: 10 } } })).status).toBe(422);
    expect((await t.request('/scenarios', { method: 'POST', cookie, json: { name: 'Uji skenario', adjustments: { [program]: 25 } } })).status).toBe(201);
    expect((await t.request('/scenarios', { method: 'POST', cookie, json: { name: 'Uji skenario', adjustments: {} } })).status).toBe(409);
    expect((await t.request('/scenarios', { method: 'POST', cookie: await t.login('pimpinan'), json: { name: 'Pimpinan', adjustments: {} } })).status).toBe(403);
    expect(Number(await t.db.prepare('SELECT SUM(budget) AS n FROM activities').first('n'))).toBe(before);
    const list = await (await t.request('/scenarios', { cookie: await t.login('opd') })).json();
    expect(list.data.map((s: { name: string }) => s.name)).toContain('Uji skenario');
  });

  it('publishes only aggregates on the public summary', async () => {
    const res = await t.request('/public/summary');
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ programs: 8, activities: SEED_ACTIVITY_COUNT, units: 6 });
    expect(data.kecamatan).toHaveLength(12);
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/@rencanakita-demo|narrative|Demo\b/);
  });

  it('keeps seeded progress monotonic per activity', async () => {
    const { results } = await t.db.prepare("SELECT activity_id, quarter, physical_pct, realization FROM reports WHERE status = 'diverifikasi' ORDER BY activity_id, quarter").all<{ activity_id: number; physical_pct: number; realization: number }>();
    for (let i = 1; i < results.length; i++) {
      if (results[i]!.activity_id !== results[i - 1]!.activity_id) continue;
      expect(Number(results[i]!.physical_pct)).toBeGreaterThanOrEqual(Number(results[i - 1]!.physical_pct));
      expect(Number(results[i]!.realization)).toBeGreaterThanOrEqual(Number(results[i - 1]!.realization));
    }
  });
});

describe('admin', () => {
  it('requires a unit for OPD accounts and protects demo accounts in demo mode', async () => {
    const admin = await t.login('admin');
    const noUnit = await t.request('/users', { method: 'POST', cookie: admin, json: { name: 'Staf Baru', email: 'staf.baru@rencanakita-demo.test', role: 'opd', is_active: true, password: 'Rahasia123' } });
    expect(noUnit.status).toBe(422);
    const ok = await t.request('/users', { method: 'POST', cookie: admin, json: { name: 'Staf Baru', email: 'staf.baru@rencanakita-demo.test', role: 'opd', unit_id: await t.unitId('DINSOS'), is_active: true, password: 'Rahasia123' } });
    expect(ok.status).toBe(201);
    const demo = await createTestApp({ demoMode: true });
    const demoAdmin = await demo.login('admin');
    const id = Number(await demo.db.prepare("SELECT id FROM users WHERE email = 'opd@rencanakita-demo.test'").first('id'));
    expect((await demo.request(`/users/${id}`, { method: 'DELETE', cookie: demoAdmin })).status).toBe(403);
  });

  it('manages units (admin only) and refuses deleting a unit in use', async () => {
    const admin = await t.login('admin');
    expect((await t.request('/units', { method: 'POST', cookie: admin, json: { code: 'DISKOMINFO', name: 'Dinas Komunikasi dan Informatika' } })).status).toBe(201);
    expect((await t.request('/units', { method: 'POST', cookie: admin, json: { code: 'DISKOMINFO', name: 'Dinas Lain' } })).status).toBe(409);
    expect((await t.request(`/units/${await t.unitId('DPUPR')}`, { method: 'DELETE', cookie: admin })).status).toBe(409);
    expect((await t.request('/units', { method: 'POST', cookie: await t.login('perencana'), json: { code: 'XX', name: 'Unit Tidak Boleh' } })).status).toBe(403);
  });

  it('protects setup endpoints and restores demo data', async () => {
    expect((await t.request('/setup/migrate', { method: 'POST' })).status).toBe(401);
    expect((await t.request('/setup/seed', { method: 'POST', headers: { authorization: `Bearer ${SETUP_TOKEN}` } })).status).toBe(409);
    const demo = await createTestApp({ demoMode: true });
    expect((await demo.request('/setup/demo-reset', { method: 'POST', cookie: await demo.login('admin') })).status).toBe(200);
    expect(Number(await demo.db.prepare('SELECT COUNT(*) AS n FROM activities').first('n'))).toBe(SEED_ACTIVITY_COUNT);
  });
});
