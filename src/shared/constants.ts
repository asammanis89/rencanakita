/** Domain vocabulary shared by API and browser (RencanaKita — demo programme monitoring, synthetic data, simulated budget). */

export const ROLES = ['admin', 'perencana', 'opd', 'pimpinan'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrator',
  perencana: 'Perencana (Bappeda)',
  opd: 'Staf perangkat daerah',
  pimpinan: 'Pimpinan',
};
/** Who may create and edit programmes, activities, indicators and budget scenarios, and verify reports. */
export const MANAGERS: Role[] = ['admin', 'perencana'];

/** Fictional region. Not a real regency; the emblem in public/brand is an original drawing for this demo. */
export const REGION = {
  name: 'Kabupaten Contoh',
  government: 'Pemerintah Kabupaten Contoh',
  motto: 'Rencana Bersama, Hasil Nyata',
  kecamatan: [
    'Lembah Subur', 'Bukit Teduh', 'Sawah Indah', 'Muara Bening', 'Karang Sari', 'Gunung Asri',
    'Danau Biru', 'Hulu Makmur', 'Tanah Harapan', 'Pasir Mulia', 'Kota Contoh', 'Mandiri Sejahtera',
  ],
} as const;

export const QUARTERS = ['TW1', 'TW2', 'TW3', 'TW4'] as const;
export type Quarter = (typeof QUARTERS)[number];
export const QUARTER_LABELS: Record<Quarter, string> = {
  TW1: 'Triwulan I (Jan–Mar)',
  TW2: 'Triwulan II (Apr–Jun)',
  TW3: 'Triwulan III (Jul–Sep)',
  TW4: 'Triwulan IV (Okt–Des)',
};
/** Quarter of a `YYYY-MM-DD` date. */
export const quarterOf = (isoDate: string): Quarter => QUARTERS[Math.floor((Number(isoDate.slice(5, 7)) - 1) / 3)]!;
/** First day of a quarter. */
export const quarterStart = (year: number, q: Quarter) => `${year}-${String(QUARTERS.indexOf(q) * 3 + 1).padStart(2, '0')}-01`;

/**
 * Quarterly progress report:
 *   draf ──submit──▶ diajukan ──verify──▶ diverifikasi (locked)
 *                       └──return (note)──▶ dikembalikan ──submit──▶ diajukan
 */
export const REPORT_STATUSES = ['draf', 'diajukan', 'diverifikasi', 'dikembalikan'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  draf: 'Draf',
  diajukan: 'Diajukan',
  diverifikasi: 'Diverifikasi',
  dikembalikan: 'Dikembalikan',
};
export const EDITABLE_REPORT: ReportStatus[] = ['draf', 'dikembalikan'];

/** Activity status is computed from its dates and its latest verified physical progress — never stored. */
export const ACTIVITY_STATUSES = ['belum_mulai', 'berjalan', 'selesai', 'terlambat'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];
export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  belum_mulai: 'Belum mulai',
  berjalan: 'Berjalan',
  selesai: 'Selesai',
  terlambat: 'Terlambat',
};
export function activityStatus(start: string, end: string, progress: number, today: string): ActivityStatus {
  if (progress >= 100) return 'selesai';
  if (today < start) return 'belum_mulai';
  if (today > end) return 'terlambat';
  return 'berjalan';
}

export const POLARITIES = ['naik', 'turun'] as const;
export type Polarity = (typeof POLARITIES)[number];

/** Evidence files: PDF, JPEG or PNG ≤ 2 MB each, at most 3 per report, checked by magic bytes server-side. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_FILES_PER_REPORT = 3;
export const PAGE_SIZE = 15;
/** Budget scenarios move a programme's simulated ceiling by at most ±50 %. */
export const SCENARIO_LIMIT = 50;

/** `186400000000` → `Rp186,4 M` (miliar) / `Rp850 jt`. Labelled as simulated wherever shown. */
export function rupiahShort(value: number): string {
  const v = Number(value) || 0;
  if (Math.abs(v) >= 1e9) return `Rp${(v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (Math.abs(v) >= 1e6) return `Rp${(v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 0 })} jt`;
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}
export const rupiah = (value: number) => `Rp${Math.round(Number(value) || 0).toLocaleString('id-ID')}`;
