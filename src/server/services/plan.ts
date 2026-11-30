import type { Context } from 'hono';
import { activityStatus, MANAGERS, type ActivityStatus, type ReportStatus } from '../../shared/constants';
import type { AppEnv, SessionUser } from '../context';
import { nowSql, todaySql } from '../db/migrations';
import { atomic } from '../db/transaction';
import type { Db } from '../db/types';
import { HttpError } from '../http';

export const isManager = (user: SessionUser) => MANAGERS.includes(user.role);
export const currentYear = () => new Date().getUTCFullYear();

/** Staff of a work unit (`opd`) only see that unit's activities and reports; everyone else sees all. */
export function unitScope(user: SessionUser, column = 'a.unit_id') {
  if (user.role === 'opd') return { sql: `${column} = ?`, params: [user.unit_id ?? -1] as unknown[] };
  return { sql: '1 = 1', params: [] as unknown[] };
}

/**
 * Activities with their latest VERIFIED report (highest quarter with status `diverifikasi`).
 * Progress and realisation shown everywhere come from verified reports only.
 */
export const ACTIVITY_SELECT = `SELECT a.id, a.code, a.name, a.year, a.program_id, p.code AS program_code, p.name AS program_name,
    a.unit_id, u.code AS unit_code, u.name AS unit_name, a.location, a.start_date, a.end_date, a.budget,
    COALESCE(v.physical_pct, 0) AS progress, COALESCE(v.realization, 0) AS realization, v.quarter AS verified_quarter
  FROM activities a
  JOIN programs p ON p.id = a.program_id
  JOIN units u ON u.id = a.unit_id
  LEFT JOIN reports v ON v.activity_id = a.id AND v.status = 'diverifikasi'
    AND v.quarter = (SELECT MAX(r2.quarter) FROM reports r2 WHERE r2.activity_id = a.id AND r2.status = 'diverifikasi')`;

export interface ActivityRow {
  id: number; code: string; name: string; year: number; program_id: number; program_code: string; program_name: string;
  unit_id: number; unit_code: string; unit_name: string; location: string; start_date: string; end_date: string;
  budget: number; progress: number; realization: number; verified_quarter: string | null; status: ActivityStatus;
}

export function toActivity(row: Record<string, unknown>, today = todaySql()): ActivityRow {
  const progress = Number(row.progress ?? 0);
  return {
    ...(row as unknown as ActivityRow),
    id: Number(row.id),
    year: Number(row.year),
    program_id: Number(row.program_id),
    unit_id: Number(row.unit_id),
    budget: Number(row.budget),
    progress,
    realization: Number(row.realization ?? 0),
    status: activityStatus(String(row.start_date), String(row.end_date), progress, today),
  };
}

export async function listActivities(db: Db, user: SessionUser, where: string[] = [], params: unknown[] = []): Promise<ActivityRow[]> {
  const scope = unitScope(user);
  const clauses = [scope.sql, ...where];
  const { results } = await db
    .prepare(`${ACTIVITY_SELECT} WHERE ${clauses.join(' AND ')} ORDER BY a.code`)
    .bind(...scope.params, ...params)
    .all<Record<string, unknown>>();
  const today = todaySql();
  return results.map((r) => toActivity(r, today));
}

/** One activity the caller may see; 404 otherwise (existence is not revealed to other units). */
export async function visibleActivity(c: Context<AppEnv>, id: number): Promise<ActivityRow> {
  const [row] = await listActivities(c.get('bindings').db, c.get('user'), ['a.id = ?'], [id]);
  if (!row) throw new HttpError(404, 'Kegiatan tidak ditemukan.');
  return row;
}

/** Budget-weighted average progress (a Rp 50 bn road counts more than a Rp 500 m training). */
export function weightedProgress(rows: { budget: number; progress: number }[]): number {
  const total = rows.reduce((s, r) => s + r.budget, 0);
  if (!total) return 0;
  return Math.round((rows.reduce((s, r) => s + r.budget * r.progress, 0) / total) * 10) / 10;
}

export function randomToken(length = 24): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => chars[b % chars.length]).join('');
}

/**
 * Report status change in one batch: the UPDATE only matches the allowed from-states and writes a fresh token; the event
 * insert selects that token back. Reading the token afterwards tells whether THIS request won (else 409).
 */
export async function transitionReport(
  c: Context<AppEnv>,
  reportId: number,
  from: ReportStatus[],
  to: ReportStatus,
  note: string | null,
  extra: { verified?: boolean; submitted?: boolean } = {},
) {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const token = randomToken();
  const now = nowSql();
  const current = await db.prepare('SELECT status FROM reports WHERE id = ?').bind(reportId).first<string>('status');
  const placeholders = from.map(() => '?').join(', ');
  await atomic(db, [
    db
      .prepare(
        `UPDATE reports SET status = ?, transition_token = ?, updated_at = ?,
           return_note = ?, submitted_at = COALESCE(?, submitted_at), verified_by = ?, verified_at = ?
         WHERE id = ? AND status IN (${placeholders})`,
      )
      .bind(
        to, token, now,
        to === 'dikembalikan' ? note : null,
        extra.submitted ? now : null,
        extra.verified ? user.id : null,
        extra.verified ? now : null,
        reportId, ...from,
      ),
    db
      .prepare(
        `INSERT INTO report_events (report_id, user_id, actor_name, from_status, to_status, note, created_at)
         SELECT id, ?, ?, ?, ?, ?, ? FROM reports WHERE id = ? AND transition_token = ?`,
      )
      .bind(user.id, user.name, current, to, note, now, reportId, token),
  ]);
  const after = await db.prepare('SELECT transition_token FROM reports WHERE id = ?').bind(reportId).first<string>('transition_token');
  if (after !== token) throw new HttpError(409, 'Status laporan sudah berubah. Muat ulang halaman.');
}
