import { QUARTERS, REGION, type Quarter, type ReportStatus } from '../../shared/constants';
import { hashPassword, sha256Hex } from '../auth/password';
import { minimalPdf, toBase64 } from '../services/files';
import { nowSql, todaySql } from './migrations';
import type { Db } from './types';

/**
 * Synthetic data for the fictional "Kabupaten Contoh". Programmes, activities, people and every rupiah are invented
 * (simulated budget, not APBD). Deterministic (fixed random seed); dates are in the current year and reports are generated
 * up to today's quarter, so the demo always shows verified, submitted, returned and late work.
 */
export const DEMO_PASSWORD = 'Demo12345';
export const DEMO_ACCOUNTS = [
  { name: 'Admin Demo', email: 'admin@rencanakita-demo.test', role: 'admin', unit: null },
  { name: 'Perencana Bappeda Demo', email: 'perencana@rencanakita-demo.test', role: 'perencana', unit: 'BAPPEDA' },
  { name: 'Staf Dinas PU Demo', email: 'opd@rencanakita-demo.test', role: 'opd', unit: 'DPUPR' },
  { name: 'Staf Dinas Kesehatan Demo', email: 'opd.dinkes@rencanakita-demo.test', role: 'opd', unit: 'DINKES' },
  { name: 'Pimpinan Daerah Demo', email: 'pimpinan@rencanakita-demo.test', role: 'pimpinan', unit: null },
] as const;

export function isProtectedDemoAccount(demoMode: boolean, email: string | null | undefined): boolean {
  return demoMode && DEMO_ACCOUNTS.some((a) => a.email === email);
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED_UNITS: [code: string, name: string][] = [
  ['BAPPEDA', 'Badan Perencanaan Pembangunan Daerah'],
  ['DISDIK', 'Dinas Pendidikan'],
  ['DINKES', 'Dinas Kesehatan'],
  ['DPUPR', 'Dinas Pekerjaan Umum dan Penataan Ruang'],
  ['DINSOS', 'Dinas Sosial'],
  ['DISPERTA', 'Dinas Pertanian dan Ketahanan Pangan'],
];

type Ind = [name: string, unit: string, baseline: number, target: number];
/** [code, name, unit, description, activities: [name, budget in millions, start month, end month, indicators]] */
const PROGRAMS: [string, string, string, string, [string, number, number, number, Ind[]][]][] = [
  ['P.01', 'Peningkatan Konektivitas Jalan dan Jembatan', 'DPUPR', 'Memperbaiki jalan poros antarkecamatan dan jembatan agar distribusi hasil tani dan akses layanan lebih lancar.', [
    ['Peningkatan Jalan Poros Lembah Subur–Bukit Teduh', 21800, 2, 10, [['Panjang jalan diperkeras', 'km', 0, 12.5]]],
    ['Rehabilitasi Jembatan Muara Bening', 9600, 3, 9, [['Jembatan direhabilitasi', 'unit', 0, 1]]],
    ['Pemeliharaan Berkala Jalan Kabupaten', 6400, 1, 12, [['Ruas jalan dipelihara', 'ruas', 0, 18]]],
    ['Penanganan Longsor Ruas Gunung Asri', 4300, 6, 11, [['Titik longsor ditangani', 'titik', 0, 6]]],
  ]],
  ['P.02', 'Irigasi dan Ketahanan Pangan', 'DISPERTA', 'Memperbaiki saluran irigasi sekunder dan tersier serta cadangan pangan desa.', [
    ['Rehabilitasi Saluran Irigasi Sekunder Sawah Indah', 11200, 2, 9, [['Saluran irigasi direhabilitasi', 'km', 0, 8.4], ['Luas sawah terairi', 'ha', 620, 900]]],
    ['Pembangunan Embung Desa Tanah Harapan', 5400, 4, 10, [['Embung terbangun', 'unit', 0, 2]]],
    ['Cadangan Pangan Lumbung Desa', 2300, 1, 12, [['Lumbung desa aktif', 'lumbung', 14, 24]]],
    ['Pompa Air Tenaga Surya untuk Kelompok Tani', 3100, 7, 12, [['Pompa terpasang', 'unit', 0, 15]]],
  ]],
  ['P.03', 'Penurunan Stunting dan Layanan Kesehatan Dasar', 'DINKES', 'Memperkuat posyandu, gizi balita, dan puskesmas pembantu di kecamatan prioritas.', [
    ['Pemberian Makanan Tambahan Balita Berisiko', 3800, 1, 12, [['Balita berisiko mendapat PMT', 'balita', 0, 1240], ['Prevalensi stunting', '%', 21.4, 17], ]],
    ['Rehabilitasi Puskesmas Pembantu Karang Sari', 4250, 3, 10, [['Pustu direhabilitasi', 'unit', 0, 2]]],
    ['Penguatan Kader Posyandu', 1600, 2, 8, [['Kader terlatih', 'orang', 0, 360]]],
    ['Alat Antropometri Terstandar untuk Posyandu', 1900, 5, 9, [['Posyandu menerima alat', 'posyandu', 0, 140]]],
  ]],
  ['P.04', 'Revitalisasi Sekolah dan Beasiswa', 'DISDIK', 'Memperbaiki ruang kelas rusak dan menyalurkan beasiswa bagi siswa dari keluarga berpenghasilan rendah.', [
    ['Rehabilitasi Ruang Kelas SD', 14200, 2, 11, [['Ruang kelas direhabilitasi', 'ruang', 0, 48]]],
    ['Beasiswa Siswa Berprestasi Keluarga Prasejahtera', 6300, 1, 12, [['Penerima beasiswa', 'siswa', 0, 450]]],
    ['Laboratorium Komputer SMP Satu Atap', 5100, 6, 12, [['Laboratorium siap pakai', 'lab', 0, 6]]],
    ['Pelatihan Guru Literasi dan Numerasi', 1700, 3, 8, [['Guru terlatih', 'guru', 0, 520]]],
  ]],
  ['P.05', 'Perlindungan Sosial dan Pemberdayaan', 'DINSOS', 'Bantuan usaha dan pelatihan vokasi untuk keluarga rentan serta pemutakhiran data sosial.', [
    ['Bantuan Modal Usaha Kelompok Perempuan', 4100, 3, 10, [['Kelompok usaha menerima bantuan', 'kelompok', 0, 85]]],
    ['Pelatihan Vokasi Pemuda Putus Sekolah', 2600, 4, 9, [['Peserta lulus pelatihan', 'orang', 0, 240]]],
    ['Pemutakhiran Data Keluarga Rentan', 1300, 1, 6, [['Desa selesai pemutakhiran', 'desa', 0, 64]]],
    ['Rehabilitasi Rumah Tidak Layak Huni', 7600, 5, 12, [['Rumah direhabilitasi', 'rumah', 0, 190]]],
  ]],
  ['P.06', 'Satu Data dan Perencanaan Spasial', 'BAPPEDA', 'Menyatukan data perencanaan, peta tematik, dan forum musyawarah perencanaan yang terbuka.', [
    ['Portal Data Perencanaan Terpadu', 2900, 2, 11, [['Dataset terbit', 'dataset', 40, 120]]],
    ['Peta Tematik 12 Kecamatan', 2100, 3, 9, [['Peta tematik selesai', 'peta', 0, 36]]],
    ['Musyawarah Perencanaan Partisipatif', 900, 1, 4, [['Usulan warga terdokumentasi', 'usulan', 0, 1500]]],
    ['Evaluasi Paruh Tahun Rencana Kerja', 700, 6, 8, [['Laporan evaluasi', 'dokumen', 0, 1]]],
  ]],
  ['P.07', 'Air Bersih dan Sanitasi Permukiman', 'DPUPR', 'Memperluas sambungan air bersih perdesaan dan sanitasi komunal.', [
    ['Jaringan Air Bersih Perdesaan Hulu Makmur', 9800, 3, 12, [['Sambungan rumah', 'SR', 0, 1800]]],
    ['Sanitasi Komunal Permukiman Padat', 5600, 4, 10, [['Unit sanitasi komunal', 'unit', 0, 22]]],
    ['Penampungan Air Hujan Sekolah', 1800, 5, 9, [['Sekolah terlayani', 'sekolah', 0, 40]]],
    ['Normalisasi Drainase Kota Contoh', 6900, 2, 9, [['Panjang drainase dinormalisasi', 'km', 0, 9.6]]],
  ]],
  ['P.08', 'Pengembangan Usaha Tani dan Hortikultura', 'DISPERTA', 'Meningkatkan produktivitas hortikultura dan akses pasar kelompok tani.', [
    ['Kebun Bibit Hortikultura Desa', 2400, 2, 10, [['Bibit tersalurkan', 'ribu batang', 0, 120]]],
    ['Sekolah Lapang Pertanian Ramah Lingkungan', 1500, 3, 9, [['Petani mengikuti sekolah lapang', 'petani', 0, 600]]],
    ['Pasar Tani Mingguan', 1100, 12, 12, [['Pasar tani berjalan', 'lokasi', 0, 4]]],
    ['Alat Pascapanen Kelompok Tani', 3600, 4, 11, [['Kelompok menerima alat', 'kelompok', 0, 48]]],
  ]],
];

/** Activities that are behind schedule in the seed (by code), so the dashboard always shows late work. */
const LATE = new Set(['P.01.02', 'P.02.02', 'P.03.02', 'P.07.04']);

async function bulkInsert(db: Db, table: string, columns: string[], rows: unknown[][]) {
  const size = Math.max(1, Math.floor(256 / columns.length));
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    await db
      .prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ')}`)
      .bind(...chunk.flat())
      .run();
  }
}

const WIPE_ORDER = ['activity_logs', 'sessions', 'rate_limits', 'scenarios', 'report_events', 'report_files', 'report_values', 'reports', 'indicators', 'activities', 'programs', 'users', 'units'];
export async function wipe(db: Db) {
  for (const table of WIPE_ORDER) await db.prepare(`DELETE FROM ${table}`).run();
}

const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
const quarterEnd = (year: number, qi: number) => lastDay(year, qi * 3 + 3);
const days = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;
const PLAN_ACTIVITY_COUNT = PROGRAMS.reduce((s, p) => s + p[4].length, 0);
export const SEED_ACTIVITY_COUNT = PLAN_ACTIVITY_COUNT;

export async function seed(db: Db, now = new Date()) {
  const rng = mulberry32(20261130);
  const year = now.getUTCFullYear();
  const today = todaySql(0, now);
  const stamp = nowSql(now);
  const currentQi = Math.floor(now.getUTCMonth() / 3);

  await bulkInsert(db, 'units', ['code', 'name', 'created_at', 'updated_at'], SEED_UNITS.map(([c, n]) => [c, n, stamp, stamp]));
  const unitId = new Map((await db.prepare('SELECT id, code FROM units').all<{ id: number; code: string }>()).results.map((u) => [u.code, Number(u.id)]));

  const hash = await hashPassword(DEMO_PASSWORD);
  await bulkInsert(db, 'users', ['name', 'email', 'password_hash', 'role', 'unit_id', 'is_active', 'created_at', 'updated_at'],
    DEMO_ACCOUNTS.map((a) => [a.name, a.email, hash, a.role, a.unit ? unitId.get(a.unit)! : null, 1, stamp, stamp]));
  const users = new Map((await db.prepare('SELECT id, email, name, unit_id FROM users').all<{ id: number; email: string; name: string; unit_id: number | null }>()).results.map((u) => [u.email, u]));
  const perencana = users.get('perencana@rencanakita-demo.test')!;
  const reporterFor = (unit: number) => [...users.values()].find((u) => u.unit_id === unit && u.email.startsWith('opd')) ?? null;

  await bulkInsert(db, 'programs', ['year', 'code', 'name', 'description', 'unit_id', 'created_at', 'updated_at'],
    PROGRAMS.map(([code, name, unit, desc]) => [year, code, name, desc, unitId.get(unit)!, stamp, stamp]));
  const programId = new Map((await db.prepare('SELECT id, code FROM programs').all<{ id: number; code: string }>()).results.map((p) => [p.code, Number(p.id)]));

  const activityRows: unknown[][] = [];
  const plans: { code: string; unit: number; start: string; end: string; budget: number; indicators: Ind[] }[] = [];
  let k = 0;
  for (const [pcode, , unit, , acts] of PROGRAMS) {
    acts.forEach(([name, millions, sm, em, inds], i) => {
      const code = `${pcode}.${String(i + 1).padStart(2, '0')}`;
      const start = `${year}-${String(sm).padStart(2, '0')}-${String(1 + Math.floor(rng() * 10)).padStart(2, '0')}`;
      const end = lastDay(year, em);
      const location = REGION.kecamatan[(k * 5 + i) % REGION.kecamatan.length]!;
      const budget = millions * 1_000_000;
      activityRows.push([programId.get(pcode)!, year, code, name, unitId.get(unit)!, location, start, end, budget, stamp, stamp]);
      plans.push({ code, unit: unitId.get(unit)!, start, end, budget, indicators: inds });
      k++;
    });
  }
  await bulkInsert(db, 'activities', ['program_id', 'year', 'code', 'name', 'unit_id', 'location', 'start_date', 'end_date', 'budget', 'created_at', 'updated_at'], activityRows);
  const activityId = new Map((await db.prepare('SELECT id, code FROM activities').all<{ id: number; code: string }>()).results.map((a) => [a.code, Number(a.id)]));

  const indicatorRows: unknown[][] = [];
  for (const p of plans) for (const [name, unit, base, target] of p.indicators) indicatorRows.push([activityId.get(p.code)!, name, unit, base, target, target >= base ? 'naik' : 'turun', stamp, stamp]);
  await bulkInsert(db, 'indicators', ['activity_id', 'name', 'unit_label', 'baseline', 'target', 'polarity', 'created_at', 'updated_at'], indicatorRows);
  const indicators = (await db.prepare('SELECT id, activity_id, baseline, target FROM indicators').all<{ id: number; activity_id: number; baseline: number; target: number }>()).results;

  // Quarterly reports up to the current quarter. Past quarters are verified; the current quarter mixes every status.
  const currentMix: (ReportStatus | null)[] = ['diajukan', 'diajukan', 'diverifikasi', 'draf', 'diajukan', 'dikembalikan', 'diajukan', null, 'diverifikasi', 'diajukan', 'draf', 'dikembalikan', 'diajukan'];
  let mixIndex = 0;
  const reports: { activity: number; quarter: Quarter; pct: number; real: number; status: ReportStatus; at: Date; unit: number }[] = [];
  for (const p of plans) {
    const late = LATE.has(p.code);
    let pct = 0;
    let real = 0;
    for (let qi = 0; qi <= currentQi; qi++) {
      const qEnd = quarterEnd(year, qi);
      const qStart = `${year}-${String(qi * 3 + 1).padStart(2, '0')}-01`;
      if (p.start > qEnd || p.start > today) continue; // not started yet
      if (p.end < qStart) continue; // finished before this quarter: nothing more to report
      // The current quarter is reported "as of today", not as of its last day.
      const asOf = qi === currentQi && today < qEnd ? today : qEnd;
      const planned = Math.min(1, Math.max(0, days(p.start, asOf) / Math.max(1, days(p.start, p.end))));
      const factor = late ? 0.55 + rng() * 0.1 : 0.9 + rng() * 0.15;
      pct = Math.max(pct, Math.min(100, Math.round(planned * factor * 1000) / 10));
      if (!late && p.end <= asOf && planned >= 1) pct = 100;
      real = Math.max(real, Math.min(p.budget, Math.round((p.budget * pct * (0.82 + rng() * 0.15)) / 100 / 1000) * 1000));
      const isCurrent = qi === currentQi;
      let status: ReportStatus = 'diverifikasi';
      if (isCurrent) {
        const pick = currentMix[mixIndex++ % currentMix.length];
        if (!pick) continue;
        status = pick;
      }
      const at = new Date(Math.min(now.getTime() - 3_600_000 * (2 + rng() * 60), Date.parse(`${qEnd}T09:00:00Z`) + 86_400_000 * (3 + rng() * 6)));
      reports.push({ activity: activityId.get(p.code)!, quarter: QUARTERS[qi]!, pct, real, status, at, unit: p.unit });
    }
  }
  const reportRows = reports.map((r) => {
    const reporter = reporterFor(r.unit);
    const verified = r.status === 'diverifikasi';
    return [
      r.activity, year, r.quarter, r.pct, r.real,
      `Pekerjaan berjalan sesuai rencana kerja ${r.quarter}. Progres fisik kumulatif ${r.pct}% berdasarkan opname lapangan bersama pengawas.`,
      r.pct < 60 ? 'Cuaca dan pengiriman material sempat menghambat pekerjaan lapangan.' : null,
      r.status, r.status === 'dikembalikan' ? 'Foto bukti belum menunjukkan lokasi pekerjaan. Mohon lengkapi dan sesuaikan angka realisasi.' : null,
      Math.floor(rng() * 1e12).toString(36).padEnd(8, '0'), reporter?.id ?? null,
      r.status === 'draf' ? null : nowSql(r.at), verified ? perencana.id : null, verified ? nowSql(new Date(r.at.getTime() + 86_400_000)) : null, nowSql(r.at), nowSql(r.at),
    ];
  });
  await bulkInsert(db, 'reports', ['activity_id', 'year', 'quarter', 'physical_pct', 'realization', 'narrative', 'obstacles', 'status', 'return_note', 'transition_token', 'created_by', 'submitted_at', 'verified_by', 'verified_at', 'created_at', 'updated_at'], reportRows);
  const saved = (await db.prepare('SELECT id, activity_id, quarter, physical_pct, status, created_by, submitted_at, verified_at, created_at FROM reports').all<Record<string, unknown>>()).results;

  const valueRows: unknown[][] = [];
  const eventRows: unknown[][] = [];
  for (const r of saved) {
    for (const ind of indicators.filter((i) => Number(i.activity_id) === Number(r.activity_id))) {
      const base = Number(ind.baseline);
      const target = Number(ind.target);
      valueRows.push([r.id, ind.id, Math.round((base + ((target - base) * Number(r.physical_pct)) / 100) * 10) / 10]);
    }
    const reporter = [...users.values()].find((u) => u.id === r.created_by);
    eventRows.push([r.id, r.created_by, reporter?.name ?? null, null, 'draf', null, r.created_at]);
    if (r.status !== 'draf') eventRows.push([r.id, r.created_by, reporter?.name ?? null, 'draf', 'diajukan', null, r.submitted_at]);
    if (r.status === 'diverifikasi') eventRows.push([r.id, perencana.id, perencana.name, 'diajukan', 'diverifikasi', null, r.verified_at]);
    if (r.status === 'dikembalikan') eventRows.push([r.id, perencana.id, perencana.name, 'diajukan', 'dikembalikan', 'Foto bukti belum menunjukkan lokasi pekerjaan. Mohon lengkapi dan sesuaikan angka realisasi.', r.submitted_at]);
  }
  await bulkInsert(db, 'report_values', ['report_id', 'indicator_id', 'value'], valueRows);
  await bulkInsert(db, 'report_events', ['report_id', 'user_id', 'actor_name', 'from_status', 'to_status', 'note', 'created_at'], eventRows);

  // Small generated PDFs as evidence for every third report.
  let files = 0;
  for (const r of saved.filter((_, i) => i % 3 === 0)) {
    const pdf = minimalPdf(`Berita acara opname ${r.quarter} (contoh sintetis)`, ['Dokumen dibuat otomatis untuk demo portofolio RencanaKita.', `Progres fisik kumulatif ${r.physical_pct}%.`, 'Bukan dokumen resmi.']);
    await db
      .prepare('INSERT INTO report_files (report_id, original_name, mime_type, size_bytes, sha256, content_base64, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(r.id, `berita-acara-${String(r.quarter).toLowerCase()}.pdf`, 'application/pdf', pdf.length, await sha256Hex(pdf), toBase64(pdf), r.created_by, r.created_at)
      .run();
    files++;
  }

  const program = (code: string) => String(programId.get(code));
  await bulkInsert(db, 'scenarios', ['name', 'description', 'adjustments', 'created_by', 'created_at', 'updated_at'], [
    ['Prioritas infrastruktur', 'Menambah pagu jalan dan air bersih, mengurangi kegiatan pendukung.', JSON.stringify({ [program('P.01')]: 15, [program('P.07')]: 10, [program('P.06')]: -20, [program('P.05')]: -5 }), perencana.id, stamp, stamp],
    ['Efisiensi 10 persen', 'Pemotongan merata 10% untuk semua program.', JSON.stringify(Object.fromEntries([...programId.values()].map((id) => [String(id), -10]))), perencana.id, stamp, stamp],
  ]);

  return { units: SEED_UNITS.length, users: DEMO_ACCOUNTS.length, programs: PROGRAMS.length, activities: plans.length, indicators: indicatorRows.length, reports: reportRows.length, files, scenarios: 2, today };
}
