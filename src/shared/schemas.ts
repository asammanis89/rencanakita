import { z } from 'zod';
import { POLARITIES, QUARTERS, ROLES, SCENARIO_LIMIT } from './constants';

const trimmed = (min: number, max: number) =>
  z.string().trim().min(min, min > 1 ? `Minimal ${min} karakter.` : 'Wajib diisi.').max(max, `Maksimal ${max} karakter.`);
const optionalText = (max: number) =>
  z.string().trim().max(max, `Maksimal ${max} karakter.`).optional().nullable().transform((v) => (v ? v : null));
const bool = z
  .union([z.boolean(), z.literal('true'), z.literal('false'), z.literal('on'), z.literal('1'), z.literal('0'), z.literal('')])
  .optional()
  .transform((v) => v === true || v === 'true' || v === 'on' || v === '1');
const id = z.coerce.number({ message: 'Wajib dipilih.' }).int('Wajib dipilih.').positive('Wajib dipilih.');
const optionalId = z
  .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? Number(v) : null));
const email = z.string().trim().toLowerCase().email('Format email tidak valid.').max(150);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD.');
const calendarDate = isoDate.refine((v) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}, 'Tanggal tidak valid.');
const num = (label: string) => z.coerce.number({ message: `Isi ${label}.` }).refine(Number.isFinite, `Isi ${label}.`);

export const loginSchema = z.object({ email, password: z.string().min(1, 'Wajib diisi.').max(200) });

/* ------------------------------------------------------- programmes, activities, indicators */

export const programSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^P\.\d{2}$/, 'Kode program berformat P.01.'),
  name: trimmed(5, 150),
  description: trimmed(10, 600),
  unit_id: id,
});

export const activitySchema = z
  .object({
    program_id: id,
    code: z.string().trim().toUpperCase().regex(/^P\.\d{2}\.\d{2}$/, 'Kode kegiatan berformat P.01.02.'),
    name: trimmed(5, 160),
    unit_id: id,
    location: trimmed(3, 60),
    start_date: calendarDate,
    end_date: calendarDate,
    budget: z.coerce
      .number({ message: 'Isi pagu simulasi.' })
      .int('Pagu berupa bilangan bulat rupiah.')
      .min(1_000_000, 'Pagu minimal Rp1.000.000.')
      .max(100_000_000_000, 'Pagu maksimal Rp100 miliar per kegiatan.'),
  })
  .refine((v) => v.end_date >= v.start_date, { path: ['end_date'], message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.' })
  .refine((v) => v.start_date.slice(0, 4) === v.end_date.slice(0, 4), { path: ['end_date'], message: 'Kegiatan harus selesai di tahun yang sama.' });

export const indicatorSchema = z.object({
  name: trimmed(5, 160),
  unit_label: trimmed(1, 20),
  baseline: num('baseline').refine((v) => v >= 0, 'Tidak boleh negatif.'),
  target: num('target').refine((v) => v >= 0, 'Tidak boleh negatif.'),
  polarity: z.enum(POLARITIES, { message: 'Pilih arah capaian.' }),
});

const page = z.coerce.number().int().min(1).optional().default(1).catch(1);
const filterId = z.coerce.number().int().positive().optional().catch(undefined);

export const activityFilterSchema = z.object({
  q: z.string().trim().max(100).optional().default('').catch(''),
  program_id: filterId,
  unit_id: filterId,
  status: z.enum(['belum_mulai', 'berjalan', 'selesai', 'terlambat']).optional().catch(undefined),
});

/* ---------------------------------------------------------------------- reports */

export const quarterSchema = z.enum(QUARTERS, { message: 'Pilih triwulan.' });

export const reportSchema = z.object({
  physical_pct: z.coerce.number({ message: 'Isi progres fisik.' }).min(0, 'Minimal 0%.').max(100, 'Maksimal 100%.'),
  realization: z.coerce.number({ message: 'Isi realisasi.' }).int('Realisasi berupa bilangan bulat rupiah.').min(0, 'Tidak boleh negatif.'),
  narrative: trimmed(20, 2000),
  obstacles: optionalText(1000),
  values: z
    .record(z.string().regex(/^\d+$/), z.coerce.number({ message: 'Isi angka capaian.' }).min(0, 'Tidak boleh negatif.'))
    .optional()
    .default({}),
});
export const returnSchema = z.object({ note: trimmed(10, 500) });

export const reportFilterSchema = z.object({
  status: z.enum(['draf', 'diajukan', 'diverifikasi', 'dikembalikan']).optional().catch(undefined),
  quarter: quarterSchema.optional().catch(undefined),
  unit_id: filterId,
  page,
});

/* --------------------------------------------------------------------- scenarios */

export const scenarioSchema = z.object({
  name: trimmed(3, 80),
  description: optionalText(300),
  adjustments: z.record(
    z.string().regex(/^\d+$/, 'Program tidak dikenal.'),
    z.coerce.number().int('Persentase berupa bilangan bulat.').min(-SCENARIO_LIMIT, `Minimal −${SCENARIO_LIMIT}%.`).max(SCENARIO_LIMIT, `Maksimal +${SCENARIO_LIMIT}%.`),
  ),
});

/* ----------------------------------------------------------------- units, users */

export const unitSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,15}$/, 'Huruf besar/angka, 2–15 karakter.'),
  name: trimmed(5, 150),
});

const passwordRule = z.string().min(8, 'Minimal 8 karakter.').max(100).regex(/[A-Za-z]/, 'Harus mengandung huruf.').regex(/[0-9]/, 'Harus mengandung angka.');

export const userCreateSchema = z.object({
  name: trimmed(3, 100),
  email,
  role: z.enum(ROLES, { message: 'Pilih peran.' }),
  unit_id: optionalId,
  is_active: bool,
  password: passwordRule,
});
export const userUpdateSchema = userCreateSchema.extend({
  password: z.union([passwordRule, z.literal('')]).optional().transform((v) => (v ? v : null)),
});

export const changePasswordSchema = z
  .object({ current_password: z.string().min(1, 'Wajib diisi.'), password: passwordRule, password_confirmation: z.string() })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Konfirmasi tidak sama.' });
