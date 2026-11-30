import { Hono, type Context } from 'hono';
import { EDITABLE_REPORT, MANAGERS, MAX_FILES_PER_REPORT, PAGE_SIZE, quarterStart, type Quarter, type ReportStatus } from '../../shared/constants';
import { quarterSchema, reportFilterSchema, reportSchema, returnSchema } from '../../shared/schemas';
import { requireRole } from '../auth/session';
import type { AppEnv } from '../context';
import { nowSql, todaySql } from '../db/migrations';
import { atomic } from '../db/transaction';
import { HttpError, parseId, readJson, validate } from '../http';
import { logActivity } from '../services/activity';
import { fromBase64, readMultipart, readUploadedFile } from '../services/files';
import { randomToken, transitionReport, unitScope, visibleActivity } from '../services/plan';

/**
 * Quarterly progress reports. OPD staff fill and submit reports for their unit's activities; managers verify or return them.
 * Only verified reports feed progress figures. A verified report is locked.
 */
export const reportRoutes = new Hono<AppEnv>();
const managers = requireRole(...MANAGERS);

interface ReportRow {
  id: number; activity_id: number; year: number; quarter: Quarter; physical_pct: number; realization: number; narrative: string;
  obstacles: string | null; status: ReportStatus; return_note: string | null; unit_id: number; budget: number; code: string; name: string;
}

/** Report + its activity, limited to what the caller may see (404 otherwise). */
async function visibleReport(c: Context<AppEnv>, id: number): Promise<ReportRow> {
  const scope = unitScope(c.get('user'));
  const row = await c
    .get('bindings')
    .db.prepare(
      `SELECT r.id, r.activity_id, r.year, r.quarter, r.physical_pct, r.realization, r.narrative, r.obstacles, r.status, r.return_note,
              a.unit_id, a.budget, a.code, a.name
         FROM reports r JOIN activities a ON a.id = r.activity_id WHERE r.id = ? AND ${scope.sql}`,
    )
    .bind(id, ...scope.params)
    .first<Record<string, unknown>>();
  if (!row) throw new HttpError(404, 'Laporan tidak ditemukan.');
  return { ...(row as unknown as ReportRow), id: Number(row.id), activity_id: Number(row.activity_id), physical_pct: Number(row.physical_pct), realization: Number(row.realization), unit_id: Number(row.unit_id), budget: Number(row.budget) };
}

function assertReporter(c: Context<AppEnv>, unitId: number) {
  const user = c.get('user');
  if (user.role !== 'opd' || user.unit_id !== unitId) throw new HttpError(403, 'Laporan hanya diisi oleh staf perangkat daerah penanggung jawab kegiatan.');
}

reportRoutes.get('/', async (c) => {
  const { db } = c.get('bindings');
  const f = reportFilterSchema.parse(c.req.query());
  const scope = unitScope(c.get('user'));
  const where = [scope.sql];
  const params = [...scope.params];
  if (f.status) {
    where.push('r.status = ?');
    params.push(f.status);
  }
  if (f.quarter) {
    where.push('r.quarter = ?');
    params.push(f.quarter);
  }
  if (f.unit_id) {
    where.push('a.unit_id = ?');
    params.push(f.unit_id);
  }
  const from = 'FROM reports r JOIN activities a ON a.id = r.activity_id JOIN units u ON u.id = a.unit_id JOIN programs p ON p.id = a.program_id';
  const whereSql = where.join(' AND ');
  const total = Number((await db.prepare(`SELECT COUNT(*) AS n ${from} WHERE ${whereSql}`).bind(...params).first<number>('n')) ?? 0);
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(f.page, lastPage);
  const { results } = await db
    .prepare(
      `SELECT r.id, r.quarter, r.year, r.physical_pct, r.realization, r.status, r.submitted_at, r.verified_at, r.updated_at,
              a.id AS activity_id, a.code AS activity_code, a.name AS activity_name, a.budget, u.name AS unit_name, p.code AS program_code,
              (SELECT COUNT(*) FROM report_files rf WHERE rf.report_id = r.id) AS files
         ${from} WHERE ${whereSql}
        ORDER BY CASE r.status WHEN 'diajukan' THEN 0 WHEN 'dikembalikan' THEN 1 WHEN 'draf' THEN 2 ELSE 3 END, r.submitted_at DESC, r.id DESC
        LIMIT ? OFFSET ?`,
    )
    .bind(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all<Record<string, unknown>>();
  const counts = await db
    .prepare(`SELECT r.status, COUNT(*) AS n FROM reports r JOIN activities a ON a.id = r.activity_id WHERE ${scope.sql} GROUP BY r.status`)
    .bind(...scope.params)
    .all<{ status: string; n: number }>();
  return c.json({
    data: results.map((r) => ({ ...r, id: Number(r.id), activity_id: Number(r.activity_id), physical_pct: Number(r.physical_pct), realization: Number(r.realization), budget: Number(r.budget), files: Number(r.files) })),
    meta: { total, page, per_page: PAGE_SIZE, last_page: lastPage },
    counts: Object.fromEntries(counts.results.map((x) => [x.status, Number(x.n)])),
  });
});

reportRoutes.get('/:id', async (c) => {
  const { db } = c.get('bindings');
  const report = await visibleReport(c, parseId(c.req.param('id')));
  const [values, files, events] = await Promise.all([
    db
      .prepare('SELECT i.id AS indicator_id, i.name, i.unit_label, i.target, i.polarity, rv.value FROM indicators i LEFT JOIN report_values rv ON rv.indicator_id = i.id AND rv.report_id = ? WHERE i.activity_id = ? ORDER BY i.id')
      .bind(report.id, report.activity_id)
      .all<Record<string, unknown>>(),
    db.prepare('SELECT id, original_name, mime_type, size_bytes, created_at FROM report_files WHERE report_id = ? ORDER BY id').bind(report.id).all<Record<string, unknown>>(),
    db.prepare('SELECT actor_name, from_status, to_status, note, created_at FROM report_events WHERE report_id = ? ORDER BY created_at, id').bind(report.id).all(),
  ]);
  const user = c.get('user');
  return c.json({
    data: {
      ...report,
      values: values.results.map((v) => ({ ...v, indicator_id: Number(v.indicator_id), target: Number(v.target), value: v.value == null ? null : Number(v.value) })),
      files: files.results.map((f) => ({ ...f, id: Number(f.id), size_bytes: Number(f.size_bytes) })),
      events: events.results,
      can_edit: user.role === 'opd' && user.unit_id === report.unit_id && EDITABLE_REPORT.includes(report.status),
      can_verify: MANAGERS.includes(user.role) && report.status === 'diajukan',
    },
  });
});

/**
 * PUT /reports/activity/:activityId/:quarter — create or update the draft for one quarter.
 * Progress and realisation are cumulative and may not drop below the last verified quarter; realisation may not exceed the ceiling.
 */
reportRoutes.put('/activity/:activityId/:quarter', async (c) => {
  const { db } = c.get('bindings');
  const activity = await visibleActivity(c, parseId(c.req.param('activityId')));
  assertReporter(c, activity.unit_id);
  const quarter = validate(quarterSchema, c.req.param('quarter'));
  if (quarterStart(activity.year, quarter) > todaySql()) throw new HttpError(422, 'Triwulan ini belum dimulai.', { quarter: ['Triwulan ini belum dimulai.'] });
  const input = validate(reportSchema, await readJson(c));

  const errors: Record<string, string[]> = {};
  if (input.realization > activity.budget) errors.realization = [`Realisasi tidak boleh melebihi pagu (Rp${activity.budget.toLocaleString('id-ID')}).`];
  const previous = await db
    .prepare(`SELECT MAX(physical_pct) AS p, MAX(realization) AS r FROM reports WHERE activity_id = ? AND status = 'diverifikasi' AND quarter < ?`)
    .bind(activity.id, quarter)
    .first<{ p: number | null; r: number | null }>();
  if (previous?.p != null && input.physical_pct < Number(previous.p)) errors.physical_pct = [`Progres kumulatif tidak boleh turun dari ${Number(previous.p)}% (triwulan sebelumnya).`];
  if (previous?.r != null && input.realization < Number(previous.r)) errors.realization = [`Realisasi kumulatif tidak boleh turun dari Rp${Number(previous.r).toLocaleString('id-ID')}.`];
  const indicators = (await db.prepare('SELECT id FROM indicators WHERE activity_id = ?').bind(activity.id).all<{ id: number }>()).results.map((r) => Number(r.id));
  for (const key of Object.keys(input.values)) if (!indicators.includes(Number(key))) errors[`values.${key}`] = ['Indikator bukan milik kegiatan ini.'];
  if (Object.keys(errors).length) throw new HttpError(422, 'Data laporan belum valid.', errors);

  const existing = await db.prepare('SELECT id, status FROM reports WHERE activity_id = ? AND quarter = ?').bind(activity.id, quarter).first<{ id: number; status: ReportStatus }>();
  if (existing && !EDITABLE_REPORT.includes(existing.status)) throw new HttpError(409, 'Laporan sudah diajukan atau diverifikasi dan tidak bisa diubah.');
  const now = nowSql();
  const user = c.get('user');
  let reportId = existing ? Number(existing.id) : 0;
  if (existing) {
    await db
      .prepare(`UPDATE reports SET physical_pct = ?, realization = ?, narrative = ?, obstacles = ?, updated_at = ? WHERE id = ? AND status IN ('draf', 'dikembalikan')`)
      .bind(input.physical_pct, input.realization, input.narrative, input.obstacles, now, reportId)
      .run();
  } else {
    try {
      const r = await db
        .prepare(
          `INSERT INTO reports (activity_id, year, quarter, physical_pct, realization, narrative, obstacles, status, return_note, transition_token, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'draf', NULL, ?, ?, ?, ?)`,
        )
        .bind(activity.id, activity.year, quarter, input.physical_pct, input.realization, input.narrative, input.obstacles, randomToken(), user.id, now, now)
        .run();
      reportId = Number(r.meta.last_row_id) || Number(await db.prepare('SELECT id FROM reports WHERE activity_id = ? AND quarter = ?').bind(activity.id, quarter).first<number>('id'));
      await db
        .prepare(`INSERT INTO report_events (report_id, user_id, actor_name, from_status, to_status, note, created_at) VALUES (?, ?, ?, NULL, 'draf', NULL, ?)`)
        .bind(reportId, user.id, user.name, now)
        .run();
    } catch (error) {
      if (/uq_reports_period|reports\.activity_id/.test(String((error as Error)?.message ?? error))) throw new HttpError(409, 'Laporan triwulan ini baru saja dibuat. Muat ulang halaman.');
      throw error;
    }
  }
  const valueStatements = Object.entries(input.values).flatMap(([indicatorId, value]) => [
    db.prepare('DELETE FROM report_values WHERE report_id = ? AND indicator_id = ?').bind(reportId, Number(indicatorId)),
    db.prepare('INSERT INTO report_values (report_id, indicator_id, value) VALUES (?, ?, ?)').bind(reportId, Number(indicatorId), value),
  ]);
  if (valueStatements.length) await atomic(db, valueStatements);
  await logActivity(c, { action: existing ? 'updated' : 'created', description: `Menyimpan laporan ${quarter} kegiatan ${activity.code}`, subjectType: 'report', subjectId: reportId });
  return c.json({ message: 'Laporan disimpan sebagai draf.', data: { id: reportId } }, existing ? 200 : 201);
});

reportRoutes.post('/:id/submit', async (c) => {
  const report = await visibleReport(c, parseId(c.req.param('id')));
  assertReporter(c, report.unit_id);
  if (!EDITABLE_REPORT.includes(report.status)) throw new HttpError(409, 'Laporan ini sudah diajukan atau diverifikasi.');
  await transitionReport(c, report.id, EDITABLE_REPORT, 'diajukan', null, { submitted: true });
  await logActivity(c, { action: 'submitted', description: `Mengajukan laporan ${report.quarter} kegiatan ${report.code}`, subjectType: 'report', subjectId: report.id });
  return c.json({ message: 'Laporan diajukan ke Bappeda untuk diverifikasi.' });
});

reportRoutes.post('/:id/verify', managers, async (c) => {
  const report = await visibleReport(c, parseId(c.req.param('id')));
  if (report.status !== 'diajukan') throw new HttpError(409, 'Hanya laporan berstatus "Diajukan" yang bisa diverifikasi.');
  await transitionReport(c, report.id, ['diajukan'], 'diverifikasi', null, { verified: true });
  await logActivity(c, { action: 'verified', description: `Memverifikasi laporan ${report.quarter} kegiatan ${report.code}`, subjectType: 'report', subjectId: report.id });
  return c.json({ message: 'Laporan diverifikasi. Progres kegiatan diperbarui.' });
});

reportRoutes.post('/:id/return', managers, async (c) => {
  const report = await visibleReport(c, parseId(c.req.param('id')));
  const { note } = validate(returnSchema, await readJson(c));
  if (report.status !== 'diajukan') throw new HttpError(409, 'Hanya laporan berstatus "Diajukan" yang bisa dikembalikan.');
  await transitionReport(c, report.id, ['diajukan'], 'dikembalikan', note);
  await logActivity(c, { action: 'returned', description: `Mengembalikan laporan ${report.quarter} kegiatan ${report.code}`, subjectType: 'report', subjectId: report.id, properties: { note } });
  return c.json({ message: 'Laporan dikembalikan dengan catatan.' });
});

/* ------------------------------------------------------------------ evidence */

reportRoutes.post('/:id/files', async (c) => {
  const { db } = c.get('bindings');
  const report = await visibleReport(c, parseId(c.req.param('id')));
  assertReporter(c, report.unit_id);
  if (!EDITABLE_REPORT.includes(report.status)) throw new HttpError(409, 'Bukti hanya bisa ditambah saat laporan masih draf atau dikembalikan.');
  const count = Number((await db.prepare('SELECT COUNT(*) AS n FROM report_files WHERE report_id = ?').bind(report.id).first<number>('n')) ?? 0);
  if (count >= MAX_FILES_PER_REPORT) throw new HttpError(422, `Maksimal ${MAX_FILES_PER_REPORT} berkas bukti per laporan.`, { file: [`Maksimal ${MAX_FILES_PER_REPORT} berkas bukti per laporan.`] });
  const body = await readMultipart(c);
  const file = await readUploadedFile(body.file);
  const r = await db
    .prepare('INSERT INTO report_files (report_id, original_name, mime_type, size_bytes, sha256, content_base64, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(report.id, file.originalName, file.mime, file.size, file.sha256, file.base64, c.get('user').id, nowSql())
    .run();
  await logActivity(c, { action: 'uploaded', description: `Mengunggah bukti ${file.originalName} untuk laporan ${report.quarter} ${report.code}`, subjectType: 'report', subjectId: report.id });
  return c.json({ message: 'Bukti diunggah.', data: { id: Number(r.meta.last_row_id) } }, 201);
});

async function visibleFile(c: Context<AppEnv>, fileId: number) {
  const row = await c.get('bindings').db.prepare('SELECT id, report_id, original_name, mime_type FROM report_files WHERE id = ?').bind(fileId).first<{ id: number; report_id: number; original_name: string; mime_type: string }>();
  if (!row) throw new HttpError(404, 'Berkas tidak ditemukan.');
  const report = await visibleReport(c, Number(row.report_id)); // same visibility as the report
  return { ...row, report };
}

reportRoutes.get('/files/:fileId', async (c) => {
  const file = await visibleFile(c, parseId(c.req.param('fileId')));
  const content = await c.get('bindings').db.prepare('SELECT content_base64 FROM report_files WHERE id = ?').bind(file.id).first<string>('content_base64');
  await logActivity(c, { action: 'downloaded', description: `Mengunduh bukti ${file.original_name}`, subjectType: 'report', subjectId: file.report.id });
  return new Response(fromBase64(String(content)), {
    headers: {
      'Content-Type': file.mime_type,
      'Content-Disposition': `attachment; filename="${file.original_name.replace(/["\\]/g, '_')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
});

reportRoutes.delete('/files/:fileId', async (c) => {
  const file = await visibleFile(c, parseId(c.req.param('fileId')));
  assertReporter(c, file.report.unit_id);
  if (!EDITABLE_REPORT.includes(file.report.status)) throw new HttpError(409, 'Bukti laporan yang sudah diajukan tidak bisa dihapus.');
  await c.get('bindings').db.prepare('DELETE FROM report_files WHERE id = ?').bind(file.id).run();
  await logActivity(c, { action: 'deleted', description: `Menghapus bukti ${file.original_name}`, subjectType: 'report', subjectId: file.report.id });
  return c.json({ message: 'Bukti dihapus.' });
});

