import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeTestDatabase, createTestApp, fileForm, pdfFile, type TestApp } from './helpers';

afterAll(closeTestDatabase);

let t: TestApp;
beforeEach(async () => {
  t = await createTestApp();
});

const quarterNow = () => `TW${Math.floor(new Date().getUTCMonth() / 3) + 1}`;

/** An activity of DPUPR that has no report yet in the current quarter (and has started). */
async function freshActivity() {
  const q = quarterNow();
  const row = await t.db
    .prepare(
      `SELECT a.id, a.budget FROM activities a JOIN units u ON u.id = a.unit_id
        WHERE u.code = 'DPUPR' AND a.start_date <= ? AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.activity_id = a.id AND r.quarter = ?)
        ORDER BY a.id LIMIT 1`,
    )
    .bind(new Date().toISOString().slice(0, 10), q)
    .first<{ id: number; budget: number }>();
  if (!row) throw new Error('no fresh DPUPR activity');
  const prev = await t.db.prepare(`SELECT MAX(physical_pct) AS p, MAX(realization) AS r FROM reports WHERE activity_id = ? AND status = 'diverifikasi'`).bind(row.id).first<{ p: number | null; r: number | null }>();
  return { id: Number(row.id), budget: Number(row.budget), prevPct: Number(prev?.p ?? 0), prevReal: Number(prev?.r ?? 0), quarter: q };
}

const body = (pct: number, real: number, values: Record<string, number> = {}) => ({
  physical_pct: pct,
  realization: real,
  narrative: 'Pekerjaan lapangan berjalan sesuai jadwal; opname bersama pengawas sudah dilakukan.',
  obstacles: null,
  values,
});

describe('quarterly reports', () => {
  it('lets OPD staff draft, submit, and Bappeda verify a report; verified progress feeds the activity', async () => {
    const a = await freshActivity();
    const opd = await t.login('opd');
    const pct = Math.min(100, a.prevPct + 10);
    const real = Math.min(a.budget, a.prevReal + 1_000_000);
    const save = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(pct, real) });
    expect(save.status).toBe(201);
    const id = (await save.json()).data.id;
    expect((await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(pct, real) })).status).toBe(200);
    expect((await t.request(`/reports/${id}/submit`, { method: 'POST', cookie: opd })).status).toBe(200);
    expect((await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(pct, real) })).status).toBe(409);
    const bappeda = await t.login('perencana');
    expect((await t.request(`/reports/${id}/verify`, { method: 'POST', cookie: bappeda })).status).toBe(200);
    const detail = await (await t.request(`/activities/${a.id}`, { cookie: bappeda })).json();
    expect(detail.data.progress).toBe(pct);
    expect(detail.data.realization).toBe(real);
    const events = await t.db.prepare('SELECT to_status FROM report_events WHERE report_id = ? ORDER BY id').bind(id).all<{ to_status: string }>();
    expect(events.results.map((e) => e.to_status)).toEqual(['draf', 'diajukan', 'diverifikasi']);
  });

  it('refuses progress or realisation below the last verified quarter and realisation above the ceiling', async () => {
    const a = await freshActivity();
    const opd = await t.login('opd');
    const over = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(Math.min(100, a.prevPct + 1), a.budget + 1) });
    expect(over.status).toBe(422);
    expect((await over.json()).errors.realization[0]).toMatch(/pagu/);
    if (a.prevPct > 0) {
      const down = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(a.prevPct - 1, a.prevReal) });
      expect(down.status).toBe(422);
      expect((await down.json()).errors.physical_pct).toBeDefined();
    }
    const bad = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: { ...body(150, 0), narrative: 'pendek' } });
    expect(bad.status).toBe(422);
    const errors = (await bad.json()).errors;
    expect(errors.physical_pct).toBeDefined();
    expect(errors.narrative).toBeDefined();
  });

  it('refuses a future quarter and indicator ids of another activity', async () => {
    const a = await freshActivity();
    const opd = await t.login('opd');
    if (a.quarter !== 'TW4') {
      const future = await t.request(`/reports/activity/${a.id}/TW4`, { method: 'PUT', cookie: opd, json: body(a.prevPct, a.prevReal) });
      expect(future.status).toBe(422);
    }
    const foreign = Number(await t.db.prepare('SELECT id FROM indicators WHERE activity_id <> ? LIMIT 1').bind(a.id).first('id'));
    const res = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(Math.min(100, a.prevPct + 1), a.prevReal, { [foreign]: 5 }) });
    expect(res.status).toBe(422);
  });

  it('keeps OPD staff to their own unit and managers out of report writing', async () => {
    const dinkesActivity = await t.db.prepare("SELECT a.id FROM activities a JOIN units u ON u.id = a.unit_id WHERE u.code = 'DINKES' LIMIT 1").first<number>('id');
    const opd = await t.login('opd');
    expect((await t.request(`/activities/${dinkesActivity}`, { cookie: opd })).status).toBe(404);
    expect((await t.request(`/reports/activity/${dinkesActivity}/TW1`, { method: 'PUT', cookie: opd, json: body(10, 0) })).status).toBe(404);
    const list = await (await t.request('/activities', { cookie: opd })).json();
    expect(list.data.every((x: { unit_code: string }) => x.unit_code === 'DPUPR')).toBe(true);
    const a = await freshActivity();
    const bappeda = await t.login('perencana');
    expect((await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: bappeda, json: body(a.prevPct, a.prevReal) })).status).toBe(403);
    const submitted = await t.findReport('diajukan', 'DINKES');
    expect((await t.request(`/reports/${submitted.id}`, { cookie: opd })).status).toBe(404);
  });

  it('verifies only submitted reports, requires a note to return, and blocks double verification', async () => {
    const r = await t.findReport('diajukan');
    const opd = await t.login('opd');
    const pimpinan = await t.login('pimpinan');
    const bappeda = await t.login('perencana');
    expect((await t.request(`/reports/${r.id}/verify`, { method: 'POST', cookie: opd })).status).toBe(403);
    expect((await t.request(`/reports/${r.id}/verify`, { method: 'POST', cookie: pimpinan })).status).toBe(403);
    expect((await t.request(`/reports/${r.id}/return`, { method: 'POST', cookie: bappeda, json: { note: 'kurang' } })).status).toBe(422);
    const results = await Promise.all([t.request(`/reports/${r.id}/verify`, { method: 'POST', cookie: bappeda }), t.request(`/reports/${r.id}/verify`, { method: 'POST', cookie: bappeda })]);
    expect(results.map((x) => x.status).sort()).toEqual([200, 409]);
    expect((await t.request(`/reports/${r.id}/return`, { method: 'POST', cookie: bappeda, json: { note: 'Sudah terverifikasi, tidak bisa dikembalikan.' } })).status).toBe(409);
  });

  it('returns a report with a note and lets the unit fix and resubmit it', async () => {
    const r = await t.findReport('diajukan', 'DPUPR');
    const bappeda = await t.login('perencana');
    expect((await t.request(`/reports/${r.id}/return`, { method: 'POST', cookie: bappeda, json: { note: 'Lampirkan foto lokasi dan berita acara opname.' } })).status).toBe(200);
    const opd = await t.login('opd');
    const detail = await (await t.request(`/reports/${r.id}`, { cookie: opd })).json();
    expect(detail.data).toMatchObject({ status: 'dikembalikan', return_note: 'Lampirkan foto lokasi dan berita acara opname.', can_edit: true });
    expect((await t.request(`/reports/${r.id}/submit`, { method: 'POST', cookie: opd })).status).toBe(200);
    expect(await t.db.prepare('SELECT return_note FROM reports WHERE id = ?').bind(r.id).first('return_note')).toBeNull();
  });

  it('accepts up to three evidence files while the report is editable', async () => {
    const a = await freshActivity();
    const opd = await t.login('opd');
    const draft = await t.request(`/reports/activity/${a.id}/${a.quarter}`, { method: 'PUT', cookie: opd, json: body(a.prevPct, a.prevReal) });
    const r = { id: (await draft.json()).data.id as number };
    for (let i = 0; i < 3; i++) expect((await t.request(`/reports/${r.id}/files`, { method: 'POST', cookie: opd, body: fileForm(pdfFile(`bukti-${i}.pdf`)) })).status).toBe(201);
    expect((await t.request(`/reports/${r.id}/files`, { method: 'POST', cookie: opd, body: fileForm(pdfFile()) })).status).toBe(422);
    const html = new File(['<html><script>alert(1)</script></html>'], 'foto.png', { type: 'image/png' });
    const fileId = Number(await t.db.prepare('SELECT id FROM report_files WHERE report_id = ? LIMIT 1').bind(r.id).first('id'));
    expect((await t.request(`/reports/files/${fileId}`, { method: 'DELETE', cookie: opd })).status).toBe(200);
    expect((await t.request(`/reports/${r.id}/files`, { method: 'POST', cookie: opd, body: fileForm(html) })).status).toBe(415);
    const dl = await t.request(`/reports/files/${Number(await t.db.prepare('SELECT id FROM report_files WHERE report_id = ? LIMIT 1').bind(r.id).first('id'))}`, { cookie: await t.login('pimpinan') });
    expect(dl.status).toBe(200);
    expect(dl.headers.get('content-disposition')).toMatch(/attachment/);
    expect((await t.request(`/reports/files/${fileId + 0}`, { cookie: await t.login('dinkes') })).status).toBe(404);
  });

  it('lists reports with counts, submitted first, scoped by unit', async () => {
    const bappeda = await t.login('perencana');
    const all = await (await t.request('/reports?status=diajukan', { cookie: bappeda })).json();
    expect(all.data.every((r: { status: string }) => r.status === 'diajukan')).toBe(true);
    expect(all.counts.diverifikasi).toBeGreaterThan(50);
    const dinkes = await (await t.request('/reports', { cookie: await t.login('dinkes') })).json();
    expect(dinkes.data.every((r: { unit_name: string }) => r.unit_name === 'Dinas Kesehatan')).toBe(true);
  });
});
