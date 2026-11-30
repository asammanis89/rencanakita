import { Hono } from 'hono';
import { MANAGERS, QUARTERS } from '../../shared/constants';
import { activityFilterSchema, activitySchema, indicatorSchema, programSchema, unitSchema } from '../../shared/schemas';
import { requireRole } from '../auth/session';
import type { AppEnv } from '../context';
import { nowSql } from '../db/migrations';
import { HttpError, isForeignKeyViolation, likeTerm, parseId, readJson, uniqueViolation, validate } from '../http';
import { diff, logActivity } from '../services/activity';
import { currentYear, isManager, listActivities, visibleActivity, weightedProgress } from '../services/plan';

/** Units, programmes, activities and indicators. Everyone signed in can read (OPD only their unit's activities); managers write. */
export const masterRoutes = new Hono<AppEnv>();
const managers = requireRole(...MANAGERS);
const UNIQUE = {
  uq_units_code: ['code', 'Kode unit sudah dipakai.'] as [string, string],
  'units.code': ['code', 'Kode unit sudah dipakai.'] as [string, string],
  uq_units_name: ['name', 'Nama unit sudah dipakai.'] as [string, string],
  'units.name': ['name', 'Nama unit sudah dipakai.'] as [string, string],
  uq_programs_code: ['code', 'Kode program sudah dipakai tahun ini.'] as [string, string],
  'programs.year': ['code', 'Kode program sudah dipakai tahun ini.'] as [string, string],
  uq_activities_code: ['code', 'Kode kegiatan sudah dipakai tahun ini.'] as [string, string],
  'activities.year': ['code', 'Kode kegiatan sudah dipakai tahun ini.'] as [string, string],
};

async function assertExists(c: Parameters<typeof logActivity>[0], table: 'units' | 'programs', id: number, field: string, message: string) {
  if (!(await c.get('bindings').db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first())) throw new HttpError(422, message, { [field]: [message] });
}

/* ------------------------------------------------------------------ units */

masterRoutes.get('/units', async (c) => {
  const { results } = await c
    .get('bindings')
    .db.prepare(
      `SELECT un.id, un.code, un.name,
              (SELECT COUNT(*) FROM activities a WHERE a.unit_id = un.id) AS activities,
              (SELECT COUNT(*) FROM users us WHERE us.unit_id = un.id) AS users
         FROM units un ORDER BY un.name`,
    )
    .all<Record<string, unknown>>();
  return c.json({ data: results.map((u) => ({ ...u, id: Number(u.id), activities: Number(u.activities), users: Number(u.users) })) });
});

masterRoutes.post('/units', requireRole('admin'), async (c) => {
  const input = validate(unitSchema, await readJson(c));
  const now = nowSql();
  try {
    const r = await c.get('bindings').db.prepare('INSERT INTO units (code, name, created_at, updated_at) VALUES (?, ?, ?, ?)').bind(input.code, input.name, now, now).run();
    await logActivity(c, { action: 'created', description: `Menambah unit ${input.code}`, subjectType: 'unit', subjectId: Number(r.meta.last_row_id) });
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
  return c.json({ message: 'Unit ditambahkan.' }, 201);
});

masterRoutes.put('/units/:id', requireRole('admin'), async (c) => {
  const id = parseId(c.req.param('id'));
  const input = validate(unitSchema, await readJson(c));
  try {
    const r = await c.get('bindings').db.prepare('UPDATE units SET code = ?, name = ?, updated_at = ? WHERE id = ?').bind(input.code, input.name, nowSql(), id).run();
    if (!Number(r.meta.changes ?? 1)) throw new HttpError(404, 'Unit tidak ditemukan.');
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah unit ${input.code}`, subjectType: 'unit', subjectId: id });
  return c.json({ message: 'Unit diperbarui.' });
});

masterRoutes.delete('/units/:id', requireRole('admin'), async (c) => {
  const id = parseId(c.req.param('id'));
  try {
    await c.get('bindings').db.prepare('DELETE FROM units WHERE id = ?').bind(id).run();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw new HttpError(409, 'Unit masih dipakai program, kegiatan, atau akun.');
    throw error;
  }
  await logActivity(c, { action: 'deleted', description: `Menghapus unit #${id}`, subjectType: 'unit', subjectId: id });
  return c.json({ message: 'Unit dihapus.' });
});

/* -------------------------------------------------------------- programmes */

masterRoutes.get('/programs', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const year = currentYear();
  const { results } = await db
    .prepare(`SELECT p.id, p.code, p.name, p.description, p.year, p.unit_id, u.name AS unit_name FROM programs p JOIN units u ON u.id = p.unit_id WHERE p.year = ? ORDER BY p.code`)
    .bind(year)
    .all<Record<string, unknown>>();
  const activities = await listActivities(db, user, ['a.year = ?'], [year]);
  const data = results
    .map((p) => {
      const rows = activities.filter((a) => a.program_id === Number(p.id));
      return {
        ...p,
        id: Number(p.id),
        unit_id: Number(p.unit_id),
        activities: rows.length,
        budget: rows.reduce((s, a) => s + a.budget, 0),
        realization: rows.reduce((s, a) => s + a.realization, 0),
        progress: weightedProgress(rows),
        late: rows.filter((a) => a.status === 'terlambat').length,
      };
    })
    // OPD staff only see programmes that contain at least one activity of their unit.
    .filter((p) => user.role !== 'opd' || p.activities > 0);
  return c.json({ data, year });
});

masterRoutes.post('/programs', managers, async (c) => {
  const input = validate(programSchema, await readJson(c));
  await assertExists(c, 'units', input.unit_id, 'unit_id', 'Unit tidak ditemukan.');
  const now = nowSql();
  try {
    const r = await c
      .get('bindings')
      .db.prepare('INSERT INTO programs (year, code, name, description, unit_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(currentYear(), input.code, input.name, input.description, input.unit_id, now, now)
      .run();
    await logActivity(c, { action: 'created', description: `Menambah program ${input.code}`, subjectType: 'program', subjectId: Number(r.meta.last_row_id) });
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
  return c.json({ message: 'Program ditambahkan.' }, 201);
});

masterRoutes.put('/programs/:id', managers, async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  const before = await db.prepare('SELECT code, name, description, unit_id FROM programs WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!before) throw new HttpError(404, 'Program tidak ditemukan.');
  const input = validate(programSchema, await readJson(c));
  await assertExists(c, 'units', input.unit_id, 'unit_id', 'Unit tidak ditemukan.');
  try {
    await db.prepare('UPDATE programs SET code = ?, name = ?, description = ?, unit_id = ?, updated_at = ? WHERE id = ?').bind(input.code, input.name, input.description, input.unit_id, nowSql(), id).run();
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah program ${input.code}`, subjectType: 'program', subjectId: id, properties: { changes: diff(before, input) } });
  return c.json({ message: 'Program diperbarui.' });
});

masterRoutes.delete('/programs/:id', managers, async (c) => {
  const id = parseId(c.req.param('id'));
  try {
    await c.get('bindings').db.prepare('DELETE FROM programs WHERE id = ?').bind(id).run();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw new HttpError(409, 'Program masih punya kegiatan. Hapus atau pindahkan kegiatannya dulu.');
    throw error;
  }
  await logActivity(c, { action: 'deleted', description: `Menghapus program #${id}`, subjectType: 'program', subjectId: id });
  return c.json({ message: 'Program dihapus.' });
});

/* -------------------------------------------------------------- activities */

masterRoutes.get('/activities', async (c) => {
  const f = activityFilterSchema.parse(c.req.query());
  const where = ['a.year = ?'];
  const params: unknown[] = [currentYear()];
  if (f.q) {
    where.push("(a.name LIKE ? ESCAPE '!' OR a.code LIKE ? ESCAPE '!' OR a.location LIKE ? ESCAPE '!')");
    params.push(likeTerm(f.q), likeTerm(f.q), likeTerm(f.q));
  }
  if (f.program_id) {
    where.push('a.program_id = ?');
    params.push(f.program_id);
  }
  if (f.unit_id) {
    where.push('a.unit_id = ?');
    params.push(f.unit_id);
  }
  let rows = await listActivities(c.get('bindings').db, c.get('user'), where, params);
  if (f.status) rows = rows.filter((r) => r.status === f.status);
  return c.json({ data: rows });
});

masterRoutes.get('/activities/:id', async (c) => {
  const { db } = c.get('bindings');
  const activity = await visibleActivity(c, parseId(c.req.param('id')));
  const [indicators, reports, values] = await Promise.all([
    db.prepare('SELECT id, name, unit_label, baseline, target, polarity FROM indicators WHERE activity_id = ? ORDER BY id').bind(activity.id).all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT r.id, r.quarter, r.physical_pct, r.realization, r.status, r.return_note, r.submitted_at, r.verified_at, r.updated_at,
                (SELECT COUNT(*) FROM report_files f WHERE f.report_id = r.id) AS files
           FROM reports r WHERE r.activity_id = ? ORDER BY r.quarter`,
      )
      .bind(activity.id)
      .all<Record<string, unknown>>(),
    db
      .prepare(`SELECT rv.indicator_id, r.quarter, rv.value FROM report_values rv JOIN reports r ON r.id = rv.report_id WHERE r.activity_id = ? AND r.status = 'diverifikasi'`)
      .bind(activity.id)
      .all<{ indicator_id: number; quarter: string; value: number }>(),
  ]);
  const user = c.get('user');
  return c.json({
    data: {
      ...activity,
      indicators: indicators.results.map((i) => {
        const verified = values.results.filter((v) => Number(v.indicator_id) === Number(i.id)).sort((a, b) => a.quarter.localeCompare(b.quarter));
        return { ...i, id: Number(i.id), baseline: Number(i.baseline), target: Number(i.target), latest: verified.length ? Number(verified[verified.length - 1]!.value) : null };
      }),
      reports: QUARTERS.map((q) => {
        const r = reports.results.find((x) => x.quarter === q);
        return r ? { ...r, id: Number(r.id), physical_pct: Number(r.physical_pct), realization: Number(r.realization), files: Number(r.files) } : { quarter: q, status: null };
      }),
      can_report: user.role === 'opd' && user.unit_id === activity.unit_id,
      can_manage: isManager(user),
    },
  });
});

masterRoutes.post('/activities', managers, async (c) => {
  const input = validate(activitySchema, await readJson(c));
  await assertExists(c, 'programs', input.program_id, 'program_id', 'Program tidak ditemukan.');
  await assertExists(c, 'units', input.unit_id, 'unit_id', 'Unit tidak ditemukan.');
  if (Number(input.start_date.slice(0, 4)) !== currentYear()) throw new HttpError(422, 'Kegiatan harus di tahun berjalan.', { start_date: ['Kegiatan harus di tahun berjalan.'] });
  const now = nowSql();
  try {
    const r = await c
      .get('bindings')
      .db.prepare(
        'INSERT INTO activities (program_id, year, code, name, unit_id, location, start_date, end_date, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(input.program_id, currentYear(), input.code, input.name, input.unit_id, input.location, input.start_date, input.end_date, input.budget, now, now)
      .run();
    await logActivity(c, { action: 'created', description: `Menambah kegiatan ${input.code}`, subjectType: 'activity', subjectId: Number(r.meta.last_row_id) });
    return c.json({ message: 'Kegiatan ditambahkan.', data: { id: Number(r.meta.last_row_id) } }, 201);
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
});

masterRoutes.put('/activities/:id', managers, async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  const before = await db.prepare('SELECT program_id, code, name, unit_id, location, start_date, end_date, budget FROM activities WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!before) throw new HttpError(404, 'Kegiatan tidak ditemukan.');
  const input = validate(activitySchema, await readJson(c));
  await assertExists(c, 'programs', input.program_id, 'program_id', 'Program tidak ditemukan.');
  await assertExists(c, 'units', input.unit_id, 'unit_id', 'Unit tidak ditemukan.');
  // The ceiling may not drop below what has already been reported as spent.
  const spent = Number((await db.prepare('SELECT MAX(realization) AS n FROM reports WHERE activity_id = ?').bind(id).first<number>('n')) ?? 0);
  if (input.budget < spent) throw new HttpError(422, 'Pagu tidak boleh lebih kecil dari realisasi yang sudah dilaporkan.', { budget: [`Realisasi tertinggi yang sudah dilaporkan: Rp${spent.toLocaleString('id-ID')}.`] });
  try {
    await db
      .prepare('UPDATE activities SET program_id = ?, code = ?, name = ?, unit_id = ?, location = ?, start_date = ?, end_date = ?, budget = ?, updated_at = ? WHERE id = ?')
      .bind(input.program_id, input.code, input.name, input.unit_id, input.location, input.start_date, input.end_date, input.budget, nowSql(), id)
      .run();
  } catch (error) {
    throw uniqueViolation(error, UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah kegiatan ${input.code}`, subjectType: 'activity', subjectId: id, properties: { changes: diff(before, input) } });
  return c.json({ message: 'Kegiatan diperbarui.' });
});

masterRoutes.delete('/activities/:id', managers, async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  try {
    await db.prepare('DELETE FROM activities WHERE id = ?').bind(id).run();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw new HttpError(409, 'Kegiatan sudah punya laporan triwulan dan tidak bisa dihapus.');
    throw error;
  }
  await logActivity(c, { action: 'deleted', description: `Menghapus kegiatan #${id}`, subjectType: 'activity', subjectId: id });
  return c.json({ message: 'Kegiatan dihapus.' });
});

/* -------------------------------------------------------------- indicators */

masterRoutes.post('/activities/:id/indicators', managers, async (c) => {
  const id = parseId(c.req.param('id'));
  const input = validate(indicatorSchema, await readJson(c));
  const { db } = c.get('bindings');
  if (!(await db.prepare('SELECT id FROM activities WHERE id = ?').bind(id).first())) throw new HttpError(404, 'Kegiatan tidak ditemukan.');
  const now = nowSql();
  await db
    .prepare('INSERT INTO indicators (activity_id, name, unit_label, baseline, target, polarity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, input.name, input.unit_label, input.baseline, input.target, input.polarity, now, now)
    .run();
  await logActivity(c, { action: 'created', description: `Menambah indikator pada kegiatan #${id}`, subjectType: 'activity', subjectId: id });
  return c.json({ message: 'Indikator ditambahkan.' }, 201);
});

masterRoutes.put('/indicators/:id', managers, async (c) => {
  const id = parseId(c.req.param('id'));
  const input = validate(indicatorSchema, await readJson(c));
  const r = await c
    .get('bindings')
    .db.prepare('UPDATE indicators SET name = ?, unit_label = ?, baseline = ?, target = ?, polarity = ?, updated_at = ? WHERE id = ?')
    .bind(input.name, input.unit_label, input.baseline, input.target, input.polarity, nowSql(), id)
    .run();
  if (r.meta.changes === 0) throw new HttpError(404, 'Indikator tidak ditemukan.');
  await logActivity(c, { action: 'updated', description: `Mengubah indikator #${id}`, subjectType: 'indicator', subjectId: id });
  return c.json({ message: 'Indikator diperbarui.' });
});

masterRoutes.delete('/indicators/:id', managers, async (c) => {
  const id = parseId(c.req.param('id'));
  await c.get('bindings').db.prepare('DELETE FROM indicators WHERE id = ?').bind(id).run();
  await logActivity(c, { action: 'deleted', description: `Menghapus indikator #${id}`, subjectType: 'indicator', subjectId: id });
  return c.json({ message: 'Indikator dihapus.' });
});
