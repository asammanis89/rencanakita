import type { Db, Dialect } from './types';

/**
 * Versioned schema migrations.
 *
 * Spacefast only migrates schemas for its "Zero" runtime, so a Functions worker owns its tables.
 * Each migration is written once and rendered for MySQL (production on Spacefast) or SQLite
 * (local development + tests) through the small column-type helper below.
 */
interface ColumnTypes {
  pk: string;
  fk: string;
  str: (length: number) => string;
  text: string;
  longText: string;
  date: string;
  dateTime: string;
  int: string;
  bigint: string;
  num: string;
  bool: string;
  tableSuffix: string;
}

function columnTypes(dialect: Dialect): ColumnTypes {
  if (dialect === 'mysql') {
    return {
      pk: 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY',
      fk: 'INT UNSIGNED',
      str: (length) => `VARCHAR(${length})`,
      text: 'TEXT',
      longText: 'LONGTEXT',
      date: 'DATE',
      dateTime: 'DATETIME',
      int: 'INT',
      bigint: 'BIGINT',
      num: 'DOUBLE',
      bool: 'TINYINT(1)',
      tableSuffix: ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
    };
  }
  return {
    pk: 'INTEGER PRIMARY KEY AUTOINCREMENT',
    fk: 'INTEGER',
    str: () => 'TEXT',
    text: 'TEXT',
    longText: 'TEXT',
    date: 'TEXT',
    dateTime: 'TEXT',
    int: 'INTEGER',
    bigint: 'INTEGER',
    num: 'REAL',
    bool: 'INTEGER',
    tableSuffix: '',
  };
}

export interface Migration {
  version: string;
  statements: (t: ColumnTypes) => string[];
}

export const migrations: Migration[] = [
  {
    version: '2026_11_30_000001_create_units_users_sessions',
    statements: (t) => [
      `CREATE TABLE units (
        id ${t.pk},
        code ${t.str(15)} NOT NULL,
        name ${t.str(150)} NOT NULL,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_units_code UNIQUE (code),
        CONSTRAINT uq_units_name UNIQUE (name)
      )${t.tableSuffix}`,
      `CREATE TABLE users (
        id ${t.pk},
        name ${t.str(100)} NOT NULL,
        email ${t.str(150)} NOT NULL,
        password_hash ${t.str(255)} NOT NULL,
        role ${t.str(20)} NOT NULL,
        unit_id ${t.fk},
        is_active ${t.bool} NOT NULL DEFAULT 1,
        last_login_at ${t.dateTime},
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_users_email UNIQUE (email),
        CONSTRAINT fk_users_unit FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE RESTRICT
      )${t.tableSuffix}`,
      `CREATE INDEX idx_users_role ON users (role)`,
      `CREATE INDEX idx_users_unit ON users (unit_id)`,
      `CREATE TABLE sessions (
        id ${t.str(64)} NOT NULL PRIMARY KEY,
        user_id ${t.fk} NOT NULL,
        expires_at ${t.dateTime} NOT NULL,
        ip_address ${t.str(45)},
        user_agent ${t.str(255)},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )${t.tableSuffix}`,
      `CREATE INDEX idx_sessions_user ON sessions (user_id)`,
      `CREATE TABLE rate_limits (
        id ${t.pk},
        throttle_key ${t.str(191)} NOT NULL,
        attempted_at ${t.dateTime} NOT NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_rate_limits_key ON rate_limits (throttle_key, attempted_at)`,
    ],
  },
  {
    version: '2026_11_30_000002_create_programs_activities_indicators',
    statements: (t) => [
      `CREATE TABLE programs (
        id ${t.pk},
        year ${t.int} NOT NULL,
        code ${t.str(10)} NOT NULL,
        name ${t.str(150)} NOT NULL,
        description ${t.str(600)} NOT NULL,
        unit_id ${t.fk} NOT NULL,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_programs_code UNIQUE (year, code),
        CONSTRAINT fk_programs_unit FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE RESTRICT
      )${t.tableSuffix}`,
      `CREATE INDEX idx_programs_unit ON programs (unit_id)`,
      // budget = simulated ceiling in whole rupiah (never real APBD figures).
      `CREATE TABLE activities (
        id ${t.pk},
        program_id ${t.fk} NOT NULL,
        year ${t.int} NOT NULL,
        code ${t.str(12)} NOT NULL,
        name ${t.str(160)} NOT NULL,
        unit_id ${t.fk} NOT NULL,
        location ${t.str(60)} NOT NULL,
        start_date ${t.date} NOT NULL,
        end_date ${t.date} NOT NULL,
        budget ${t.bigint} NOT NULL,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_activities_code UNIQUE (year, code),
        CONSTRAINT fk_activities_program FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE RESTRICT,
        CONSTRAINT fk_activities_unit FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE RESTRICT
      )${t.tableSuffix}`,
      `CREATE INDEX idx_activities_program ON activities (program_id)`,
      `CREATE INDEX idx_activities_unit ON activities (unit_id)`,
      `CREATE INDEX idx_activities_dates ON activities (start_date, end_date)`,
      `CREATE TABLE indicators (
        id ${t.pk},
        activity_id ${t.fk} NOT NULL,
        name ${t.str(160)} NOT NULL,
        unit_label ${t.str(20)} NOT NULL,
        baseline ${t.num} NOT NULL,
        target ${t.num} NOT NULL,
        polarity ${t.str(5)} NOT NULL,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_indicators_activity FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      )${t.tableSuffix}`,
      `CREATE INDEX idx_indicators_activity ON indicators (activity_id)`,
    ],
  },
  {
    version: '2026_11_30_000003_create_reports',
    statements: (t) => [
      // One report per activity and quarter. transition_token: see services/reports.ts (status changes are race-safe).
      `CREATE TABLE reports (
        id ${t.pk},
        activity_id ${t.fk} NOT NULL,
        year ${t.int} NOT NULL,
        quarter ${t.str(3)} NOT NULL,
        physical_pct ${t.num} NOT NULL,
        realization ${t.bigint} NOT NULL,
        narrative ${t.text} NOT NULL,
        obstacles ${t.text},
        status ${t.str(15)} NOT NULL,
        return_note ${t.str(500)},
        transition_token ${t.str(32)} NOT NULL,
        created_by ${t.fk},
        submitted_at ${t.dateTime},
        verified_by ${t.fk},
        verified_at ${t.dateTime},
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_reports_period UNIQUE (activity_id, year, quarter),
        CONSTRAINT fk_reports_activity FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE RESTRICT,
        CONSTRAINT fk_reports_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_reports_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_reports_status ON reports (status, submitted_at)`,
      `CREATE INDEX idx_reports_quarter ON reports (year, quarter)`,
      `CREATE TABLE report_values (
        report_id ${t.fk} NOT NULL,
        indicator_id ${t.fk} NOT NULL,
        value ${t.num} NOT NULL,
        PRIMARY KEY (report_id, indicator_id),
        CONSTRAINT fk_report_values_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        CONSTRAINT fk_report_values_indicator FOREIGN KEY (indicator_id) REFERENCES indicators(id) ON DELETE CASCADE
      )${t.tableSuffix}`,
      `CREATE TABLE report_files (
        id ${t.pk},
        report_id ${t.fk} NOT NULL,
        original_name ${t.str(255)} NOT NULL,
        mime_type ${t.str(50)} NOT NULL,
        size_bytes ${t.int} NOT NULL,
        sha256 ${t.str(64)} NOT NULL,
        content_base64 ${t.longText} NOT NULL,
        uploaded_by ${t.fk},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_report_files_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        CONSTRAINT fk_report_files_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_report_files_report ON report_files (report_id)`,
      `CREATE TABLE report_events (
        id ${t.pk},
        report_id ${t.fk} NOT NULL,
        user_id ${t.fk},
        actor_name ${t.str(100)},
        from_status ${t.str(15)},
        to_status ${t.str(15)} NOT NULL,
        note ${t.str(500)},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_report_events_report FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        CONSTRAINT fk_report_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_report_events_report ON report_events (report_id, created_at)`,
    ],
  },
  {
    version: '2026_11_30_000004_create_scenarios_activity_logs',
    statements: (t) => [
      `CREATE TABLE scenarios (
        id ${t.pk},
        name ${t.str(80)} NOT NULL,
        description ${t.str(300)},
        adjustments ${t.text} NOT NULL,
        created_by ${t.fk},
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_scenarios_name UNIQUE (name),
        CONSTRAINT fk_scenarios_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE TABLE activity_logs (
        id ${t.pk},
        user_id ${t.fk},
        user_name ${t.str(150)},
        action ${t.str(30)} NOT NULL,
        subject_type ${t.str(50)},
        subject_id ${t.fk},
        description ${t.str(255)} NOT NULL,
        properties ${t.text},
        ip_address ${t.str(45)},
        user_agent ${t.str(255)},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_activity_created ON activity_logs (created_at)`,
      `CREATE INDEX idx_activity_subject ON activity_logs (subject_type, subject_id)`,
      `CREATE INDEX idx_activity_user ON activity_logs (user_id)`,
    ],
  },
];

const MIGRATIONS_TABLE = 'schema_migrations';

/** Applies every migration that has not run yet. Returns the versions applied in this call. */
export async function migrate(db: Db, dialect: Dialect): Promise<string[]> {
  const t = columnTypes(dialect);
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (version ${t.str(191)} NOT NULL PRIMARY KEY, applied_at ${t.dateTime} NOT NULL)${t.tableSuffix}`,
    )
    .run();
  const { results } = await db.prepare(`SELECT version FROM ${MIGRATIONS_TABLE}`).all<{ version: string }>();
  const applied = new Set(results.map((row) => row.version));
  const done: string[] = [];
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    for (const sql of migration.statements(t)) {
      await db.prepare(sql).run();
    }
    await db
      .prepare(`INSERT INTO ${MIGRATIONS_TABLE} (version, applied_at) VALUES (?, ?)`)
      .bind(migration.version, nowSql())
      .run();
    done.push(migration.version);
  }
  return done;
}

/** Current UTC time as `YYYY-MM-DD HH:MM:SS`, accepted by both MySQL DATETIME and SQLite TEXT. */
export function nowSql(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/** UTC date as `YYYY-MM-DD`, optionally shifted by whole days. */
export function todaySql(offsetDays = 0, date = new Date()): string {
  return new Date(date.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}
