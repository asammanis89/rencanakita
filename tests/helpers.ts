import { createApp } from '../src/server/app';
import { migrate } from '../src/server/db/migrations';
import { DEMO_PASSWORD, seed } from '../src/server/db/seed';
import { createMysqlDb } from '../src/server/db/mysql-adapter';
import { createSqliteDb } from '../src/server/db/sqlite-adapter';
import type { Db, Dialect } from '../src/server/db/types';
import { minimalPdf } from '../src/server/services/files';

/**
 * TEST_MYSQL_URL=mysql://user:pass@127.0.0.1:3307/rencanakita_test runs the whole suite against MySQL/MariaDB
 * (same engine family as Spacefast's database). Without it, an in-memory SQLite database is used.
 */
const MYSQL_URL = process.env.TEST_MYSQL_URL;
let mysqlDb: ReturnType<typeof createMysqlDb> | null = null;

async function freshDatabase(): Promise<{ db: Db; dialect: Dialect }> {
  if (!MYSQL_URL) return { db: createSqliteDb(':memory:'), dialect: 'sqlite' };
  mysqlDb ??= createMysqlDb(MYSQL_URL);
  const conn = await mysqlDb.pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    const [tables] = await conn.query('SHOW TABLES');
    for (const row of tables as Record<string, string>[]) await conn.query(`DROP TABLE \`${Object.values(row)[0]}\``);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    conn.release();
  }
  return { db: mysqlDb, dialect: 'mysql' };
}

export async function closeTestDatabase() {
  await mysqlDb?.end();
  mysqlDb = null;
}

export const ACCOUNTS = {
  admin: 'admin@rencanakita-demo.test',
  perencana: 'perencana@rencanakita-demo.test',
  opd: 'opd@rencanakita-demo.test',
  dinkes: 'opd.dinkes@rencanakita-demo.test',
  pimpinan: 'pimpinan@rencanakita-demo.test',
} as const;

export const SETUP_TOKEN = 'test-setup-token-0123456789abcdef';

/** Fresh database + app per test (file). */
export async function createTestApp(options: { demoMode?: boolean } = {}) {
  const { db, dialect } = await freshDatabase();
  await migrate(db, dialect);
  await seed(db);
  const app = createApp(() => ({ db, dialect, setupToken: SETUP_TOKEN, demoMode: options.demoMode ?? false, secureCookies: false }));

  const request = (path: string, init: RequestInit & { cookie?: string; json?: unknown } = {}) => {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set('cookie', init.cookie);
    if (init.json !== undefined) headers.set('content-type', 'application/json');
    const method = (init.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && !headers.has('x-requested-with')) headers.set('x-requested-with', 'fetch');
    return app.request(`http://localhost/api${path}`, {
      ...init,
      method,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    });
  };

  const login = async (role: keyof typeof ACCOUNTS, password = DEMO_PASSWORD) => {
    const res = await request('/auth/login', { method: 'POST', json: { email: ACCOUNTS[role], password } });
    if (res.status !== 200) throw new Error(`login ${role} failed: ${res.status} ${await res.text()}`);
    return res.headers.get('set-cookie')!.split(';')[0]!;
  };

  const unitId = async (code: string) => Number(await db.prepare('SELECT id FROM units WHERE code = ?').bind(code).first<number>('id'));
  const activity = async (code: string) => {
    const row = await db.prepare('SELECT id, unit_id, budget FROM activities WHERE code = ?').bind(code).first<{ id: number; unit_id: number; budget: number }>();
    if (!row) throw new Error(`no activity ${code}`);
    return { id: Number(row.id), unit_id: Number(row.unit_id), budget: Number(row.budget) };
  };
  /** First seeded report with a status, optionally for activities of one unit code. */
  const findReport = async (status: string, unit?: string) => {
    const row = await db
      .prepare(`SELECT r.id, r.activity_id, r.quarter FROM reports r JOIN activities a ON a.id = r.activity_id JOIN units u ON u.id = a.unit_id
                 WHERE r.status = ? ${unit ? 'AND u.code = ?' : ''} ORDER BY r.id LIMIT 1`)
      .bind(...(unit ? [status, unit] : [status]))
      .first<{ id: number; activity_id: number; quarter: string }>();
    if (!row) throw new Error(`no report ${status} ${unit ?? ''}`);
    return { id: Number(row.id), activity_id: Number(row.activity_id), quarter: row.quarter };
  };

  return { app, db, dialect, request, login, unitId, activity, findReport };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export function pdfFile(name = 'bukti.pdf', title = 'Dokumen Uji') {
  return new File([minimalPdf(title, ['Berkas uji otomatis.'])], name, { type: 'application/pdf' });
}

export function fileForm(file: File) {
  const form = new FormData();
  form.set('file', file);
  return form;
}
