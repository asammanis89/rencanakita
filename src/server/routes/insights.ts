import { Hono } from 'hono';
import { MANAGERS, QUARTERS, REGION, type Quarter } from '../../shared/constants';
import { scenarioSchema } from '../../shared/schemas';
import { requireRole } from '../auth/session';
import type { AppEnv } from '../context';
import { nowSql, todaySql } from '../db/migrations';
import { HttpError, parseId, readJson, uniqueViolation, validate } from '../http';
import { logActivity } from '../services/activity';
import { currentYear, listActivities, unitScope, weightedProgress, type ActivityRow } from '../services/plan';

/** Read models: dashboard, Gantt timeline, recap (+ export rows), budget scenarios and the public summary. */
export const insightRoutes = new Hono<AppEnv>();
export const publicRoutes = new Hono<AppEnv>();

const sum = (rows: ActivityRow[], key: 'budget' | 'realization') => rows.reduce((s, r) => s + r[key], 0);

/** Budget-weighted verified progress at the end of each quarter (cumulative), for the quarter strip and chart. */
async function quarterSeries(db: AppEnv['Variables']['bindings']['db'], rows: ActivityRow[], scopeSql: string, scopeParams: unknown[]) {
  const { results } = await db
    .prepare(
      `SELECT r.activity_id, r.quarter, r.physical_pct, r.realization FROM reports r JOIN activities a ON a.id = r.activity_id
        WHERE r.status = 'diverifikasi' AND a.year = ? AND ${scopeSql}`,
    )
    .bind(currentYear(), ...scopeParams)
    .all<{ activity_id: number; quarter: Quarter; physical_pct: number; realization: number }>();
  const total = sum(rows, 'budget');
  return QUARTERS.map((q, qi) => {
    let weighted = 0;
    let realization = 0;
    let reported = 0;
    for (const a of rows) {
      // Cumulative: the latest verified value at or before this quarter.
      const own = results.filter((r) => Number(r.activity_id) === a.id && QUARTERS.indexOf(r.quarter) <= qi).sort((x, y) => x.quarter.localeCompare(y.quarter));
      const last = own[own.length - 1];
      if (last) {
        weighted += a.budget * Number(last.physical_pct);
        realization += Number(last.realization);
        if (last.quarter === q) reported++;
      }
    }
    return { quarter: q, progress: total ? Math.round((weighted / total) * 10) / 10 : 0, realization, reported };
  });
}

insightRoutes.get('/dashboard', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const rows = await listActivities(db, user, ['a.year = ?'], [currentYear()]);
  const scope = unitScope(user);
  const [pending, series] = await Promise.all([
    db
      .prepare(
        `SELECT r.id, r.quarter, r.physical_pct, r.submitted_at, a.id AS activity_id, a.code, a.name, u.name AS unit_name
           FROM reports r JOIN activities a ON a.id = r.activity_id JOIN units u ON u.id = a.unit_id
          WHERE r.status = 'diajukan' AND ${scope.sql} ORDER BY r.submitted_at ASC LIMIT 8`,
      )
      .bind(...scope.params)
      .all<Record<string, unknown>>(),
    quarterSeries(db, rows, scope.sql, scope.params),
  ]);
  const units = new Map<number, { unit: string; budget: number; realization: number; rows: ActivityRow[] }>();
  for (const r of rows) {
    const u = units.get(r.unit_id) ?? { unit: r.unit_name, budget: 0, realization: 0, rows: [] };
    u.budget += r.budget;
    u.realization += r.realization;
    u.rows.push(r);
    units.set(r.unit_id, u);
  }
  const programs = new Map<number, { code: string; name: string; rows: ActivityRow[] }>();
  for (const r of rows) {
    const p = programs.get(r.program_id) ?? { code: r.program_code, name: r.program_name, rows: [] };
    p.rows.push(r);
    programs.set(r.program_id, p);
  }
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  return c.json({
    year: currentYear(),
    today: todaySql(),
    totals: {
      programs: programs.size,
      activities: rows.length,
      budget: sum(rows, 'budget'),
      realization: sum(rows, 'realization'),
      progress: weightedProgress(rows),
      belum_mulai: count('belum_mulai'),
      berjalan: count('berjalan'),
      selesai: count('selesai'),
      terlambat: count('terlambat'),
      pending: Number((await db.prepare(`SELECT COUNT(*) AS n FROM reports r JOIN activities a ON a.id = r.activity_id WHERE r.status = 'diajukan' AND ${scope.sql}`).bind(...scope.params).first<number>('n')) ?? 0),
    },
    by_unit: [...units.values()].map((u) => ({ unit: u.unit, budget: u.budget, realization: u.realization, progress: weightedProgress(u.rows) })).sort((a, b) => b.budget - a.budget),
    by_program: [...programs.values()].map((p) => ({ code: p.code, name: p.name, progress: weightedProgress(p.rows), budget: sum(p.rows, 'budget') })),
    quarters: series,
    late: rows.filter((r) => r.status === 'terlambat'),
    pending: pending.results.map((p) => ({ ...p, id: Number(p.id), activity_id: Number(p.activity_id), physical_pct: Number(p.physical_pct) })),
  });
});

insightRoutes.get('/timeline', async (c) => {
  const unitId = Number(c.req.query('unit_id')) || null;
  const rows = await listActivities(c.get('bindings').db, c.get('user'), ['a.year = ?', ...(unitId ? ['a.unit_id = ?'] : [])], [currentYear(), ...(unitId ? [unitId] : [])]);
  return c.json({ year: currentYear(), today: todaySql(), data: rows });
});

/** Recap grouped by programme, unit or kecamatan; `all=1` adds the per-activity rows used by the Excel export. */
insightRoutes.get('/recap', async (c) => {
  const group = ['program', 'unit', 'location'].includes(c.req.query('group') ?? '') ? (c.req.query('group') as 'program' | 'unit' | 'location') : 'program';
  const rows = await listActivities(c.get('bindings').db, c.get('user'), ['a.year = ?'], [currentYear()]);
  const groups = new Map<string, ActivityRow[]>();
  for (const r of rows) {
    const key = group === 'program' ? `${r.program_code} ${r.program_name}` : group === 'unit' ? r.unit_name : r.location;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const data = [...groups.entries()]
    .map(([label, g]) => ({
      label,
      activities: g.length,
      budget: sum(g, 'budget'),
      realization: sum(g, 'realization'),
      progress: weightedProgress(g),
      late: g.filter((r) => r.status === 'terlambat').length,
      done: g.filter((r) => r.status === 'selesai').length,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  if (c.req.query('all') === '1') await logActivity(c, { action: 'exported', description: `Mengekspor rekap per ${group} (${rows.length} kegiatan)`, subjectType: 'recap' });
  return c.json({ group, year: currentYear(), data, rows: c.req.query('all') === '1' ? rows : undefined });
});

/* ----------------------------------------------------------------- scenarios */

insightRoutes.get('/scenarios', async (c) => {
  const { results } = await c
    .get('bindings')
    .db.prepare('SELECT s.id, s.name, s.description, s.adjustments, s.updated_at, u.name AS author FROM scenarios s LEFT JOIN users u ON u.id = s.created_by ORDER BY s.name')
    .all<Record<string, unknown>>();
  return c.json({ data: results.map((s) => ({ ...s, id: Number(s.id), adjustments: JSON.parse(String(s.adjustments || '{}')) })) });
});

async function checkPrograms(c: Parameters<typeof logActivity>[0], adjustments: Record<string, number>) {
  const ids = new Set(
    (await c.get('bindings').db.prepare('SELECT id FROM programs WHERE year = ?').bind(currentYear()).all<{ id: number }>()).results.map((r) => String(r.id)),
  );
  const unknown = Object.keys(adjustments).filter((k) => !ids.has(k));
  if (unknown.length) throw new HttpError(422, 'Ada program yang tidak dikenal di skenario.', { adjustments: ['Program tidak dikenal.'] });
}

const SCENARIO_UNIQUE = { uq_scenarios_name: ['name', 'Nama skenario sudah dipakai.'] as [string, string], 'scenarios.name': ['name', 'Nama skenario sudah dipakai.'] as [string, string] };

insightRoutes.post('/scenarios', requireRole(...MANAGERS), async (c) => {
  const input = validate(scenarioSchema, await readJson(c));
  await checkPrograms(c, input.adjustments);
  const now = nowSql();
  try {
    const r = await c
      .get('bindings')
      .db.prepare('INSERT INTO scenarios (name, description, adjustments, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(input.name, input.description, JSON.stringify(input.adjustments), c.get('user').id, now, now)
      .run();
    await logActivity(c, { action: 'created', description: `Menyimpan skenario anggaran "${input.name}"`, subjectType: 'scenario', subjectId: Number(r.meta.last_row_id) });
    return c.json({ message: 'Skenario disimpan. Pagu kegiatan tidak berubah.', data: { id: Number(r.meta.last_row_id) } }, 201);
  } catch (error) {
    throw uniqueViolation(error, SCENARIO_UNIQUE) ?? error;
  }
});

insightRoutes.put('/scenarios/:id', requireRole(...MANAGERS), async (c) => {
  const id = parseId(c.req.param('id'));
  const input = validate(scenarioSchema, await readJson(c));
  await checkPrograms(c, input.adjustments);
  const { db } = c.get('bindings');
  if (!(await db.prepare('SELECT id FROM scenarios WHERE id = ?').bind(id).first())) throw new HttpError(404, 'Skenario tidak ditemukan.');
  try {
    await db.prepare('UPDATE scenarios SET name = ?, description = ?, adjustments = ?, updated_at = ? WHERE id = ?').bind(input.name, input.description, JSON.stringify(input.adjustments), nowSql(), id).run();
  } catch (error) {
    throw uniqueViolation(error, SCENARIO_UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah skenario anggaran "${input.name}"`, subjectType: 'scenario', subjectId: id });
  return c.json({ message: 'Skenario diperbarui.' });
});

insightRoutes.delete('/scenarios/:id', requireRole(...MANAGERS), async (c) => {
  const id = parseId(c.req.param('id'));
  await c.get('bindings').db.prepare('DELETE FROM scenarios WHERE id = ?').bind(id).run();
  await logActivity(c, { action: 'deleted', description: `Menghapus skenario anggaran #${id}`, subjectType: 'scenario', subjectId: id });
  return c.json({ message: 'Skenario dihapus.' });
});

/* --------------------------------------------------------------- public story */

/** Aggregates only: no names, no reports, no files. Used by the public scroll-story home page. */
publicRoutes.get('/summary', async (c) => {
  const { db } = c.get('bindings');
  const system = { id: 0, name: 'publik', email: '', role: 'pimpinan' as const, unit_id: null, unit_name: null };
  const rows = await listActivities(db, system, ['a.year = ?'], [currentYear()]);
  const programs = new Map<number, { code: string; name: string; unit: string; rows: ActivityRow[] }>();
  for (const r of rows) {
    const p = programs.get(r.program_id) ?? { code: r.program_code, name: r.program_name, unit: '', rows: [] };
    p.rows.push(r);
    programs.set(r.program_id, p);
  }
  const { results: owners } = await db.prepare('SELECT p.id, u.name AS unit FROM programs p JOIN units u ON u.id = p.unit_id WHERE p.year = ?').bind(currentYear()).all<{ id: number; unit: string }>();
  for (const o of owners) {
    const p = programs.get(Number(o.id));
    if (p) p.unit = o.unit;
  }
  const kecamatan = REGION.kecamatan.map((name) => {
    const g = rows.filter((r) => r.location === name);
    return { name, activities: g.length, budget: sum(g, 'budget'), progress: weightedProgress(g) };
  });
  return c.json({
    data: {
      year: currentYear(),
      programs: programs.size,
      activities: rows.length,
      units: new Set(rows.map((r) => r.unit_id)).size,
      budget: sum(rows, 'budget'),
      realization: sum(rows, 'realization'),
      progress: weightedProgress(rows),
      status: { belum_mulai: rows.filter((r) => r.status === 'belum_mulai').length, berjalan: rows.filter((r) => r.status === 'berjalan').length, selesai: rows.filter((r) => r.status === 'selesai').length, terlambat: rows.filter((r) => r.status === 'terlambat').length },
      quarters: await quarterSeries(db, rows, '1 = 1', []),
      program_list: [...programs.entries()].map(([id, p]) => ({ id, code: p.code, name: p.name, unit: p.unit, activities: p.rows.length, budget: sum(p.rows, 'budget'), progress: weightedProgress(p.rows) })),
      kecamatan,
    },
  });
});
