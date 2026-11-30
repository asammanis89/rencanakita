import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js';
import { MAX_UPLOAD_BYTES, STATUS_LABELS, type RequestStatus } from '../../shared/constants';
import type { ExtraField } from '../../shared/letter';
import { ApiError } from './api';
import { formatBytes, html, raw } from './dom';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
Chart.defaults.font.family = "'Public Sans', system-ui, sans-serif";
Chart.defaults.font.size = 12;

// ---------- Shapes (see docs/API_DOCUMENTATION.md) ----------

export interface LetterType { id: number; code: string; name: string; description: string; requirements: string; fields: ExtraField[] }
export interface RequestRow {
  id: number; tracking_code: string; letter_type_id: number; letter_code: string; letter_name: string; user_id: number | null; status: RequestStatus;
  applicant_name: string; applicant_nik: string; birth_place: string; birth_date: string; gender: string; occupation: string; address: string;
  rt: string; rw: string; phone: string | null; purpose: string; public_note: string | null; submitted_at: string; finished_at: string | null;
  updated_at: string; has_attachment: number; letter_number: string | null; details?: Record<string, string | number>;
}
export interface RequestEvent { id: number; actor_name: string | null; from_status: RequestStatus | null; to_status: RequestStatus; note: string | null; created_at: string }
export interface RequestDetail extends RequestRow {
  status_label: string;
  events: RequestEvent[];
  attachment: { original_name: string; mime_type: string; size_bytes: number } | null;
  letter: { number: string; letter_date: string; verify_code: string; signer_name: string; signed_at: string } | null;
  body_template: string;
  actions: { name: string; label: string; note_required: boolean }[];
  can_edit: boolean;
  details: Record<string, string | number>;
}
export interface Meta { total: number; page: number; per_page: number; last_page: number }

// ---------- Formatting ----------

export const number = (n: unknown) => (n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('id-ID'));

/** "2 jam lalu", "3 hari lalu" from a UTC `YYYY-MM-DD HH:MM:SS`. */
export function ago(value: string | null | undefined): string {
  if (!value) return '—';
  const ms = Date.now() - Date.parse(`${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(ms)) return '—';
  const h = ms / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(ms / 60_000))} menit lalu`;
  if (h < 24) return `${Math.round(h)} jam lalu`;
  return `${Math.round(h / 24)} hari lalu`;
}

const STATUS_ICONS: Record<RequestStatus, string> = {
  diajukan: 'send',
  diperiksa: 'search',
  perlu_perbaikan: 'pencil-square',
  menunggu_ttd: 'pen',
  selesai: 'check2-circle',
  ditolak: 'x-circle',
};

/** Status chip: icon + text; colour is a second signal only (maroon = needs the citizen / done, sage = waiting for the head). */
export const statusChip = (s: RequestStatus) =>
  html`<span class="pill st-${s}"><i class="bi bi-${STATUS_ICONS[s] ?? 'circle'}" aria-hidden="true"></i>${STATUS_LABELS[s] ?? s}</span>`;

export const typePill = (code: string, name = '') => html`<span class="pill pill-type" title="${name}">${code}</span>`;
export const codeText = (code: string) => html`<span class="code">${code}</span>`;

export function statCard(icon: string, value: unknown, label: string, opts: { href?: string; hint?: string; variant?: 'accent' | 'solid'; col?: string; raw?: boolean } = {}) {
  const inner = html`<div class="stat-top"><span>${label}</span><i class="bi bi-${icon}" aria-hidden="true"></i></div>
    <div class="stat-value">${opts.raw ? String(value) : number(value)}</div>${opts.hint ? html`<div class="stat-hint">${opts.hint}</div>` : raw('')}`;
  const cls = `stat-card ${opts.variant ?? ''}`;
  return html`<div class="${opts.col ?? 'col-6 col-lg'}">${opts.href ? html`<a class="${cls}" href="${opts.href}">${inner}</a>` : html`<div class="${cls}">${inner}</div>`}</div>`;
}

// ---------- Charts: maroon (series 1) and sage (series 2) only, theme-aware ----------

const cssVar = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const palette = () => ({
  text: cssVar('--chart-text', '#5e5b57'),
  grid: cssVar('--chart-grid', '#e4e2de'),
  s1: cssVar('--chart-1', '#6e2233'),
  s2: cssVar('--chart-2', '#8fa98b'),
});

function syncChartTheme() {
  const p = palette();
  Chart.defaults.color = p.text;
  Chart.defaults.borderColor = p.grid;
  for (const chart of Object.values(Chart.instances)) {
    chart.data.datasets.forEach((ds, i) => {
      const series = (ds as { _series?: number })._series ?? i;
      Object.assign(ds, { backgroundColor: series === 0 ? p.s1 : p.s2, borderColor: series === 0 ? p.s1 : p.s2 });
    });
    const scales = chart.options.scales as Record<string, { ticks?: { color?: string }; grid?: { color?: string } }> | undefined;
    for (const s of Object.values(scales ?? {})) {
      if (s.ticks) s.ticks.color = p.text;
      if (s.grid) s.grid.color = p.grid;
    }
    chart.update('none');
  }
}
syncChartTheme();
document.addEventListener('themechange', () => requestAnimationFrame(syncChartTheme));

export interface Series { label: string; data: number[]; series?: 0 | 1 }

export async function barChart(canvas: HTMLCanvasElement, labels: string[], series: Series[], opts: { horizontal?: boolean; legend?: boolean } = {}) {
  await document.fonts.ready;
  Chart.getChart(canvas)?.destroy();
  const p = palette();
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: series.map((s, i) => {
        const idx = s.series ?? i;
        return { label: s.label, data: s.data, _series: idx, backgroundColor: idx === 0 ? p.s1 : p.s2, borderColor: idx === 0 ? p.s1 : p.s2, borderRadius: 4, maxBarThickness: 30 } as never;
      }),
    },
    options: {
      indexAxis: opts.horizontal ? 'y' : 'x',
      maintainAspectRatio: false,
      animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : undefined,
      plugins: { legend: { display: opts.legend ?? series.length > 1, position: 'bottom', labels: { boxWidth: 12, color: p.text } } },
      scales: {
        x: { ticks: { color: p.text, precision: 0 }, grid: { color: p.grid, display: Boolean(opts.horizontal) } },
        y: { beginAtZero: true, ticks: { color: p.text, precision: 0 }, grid: { color: p.grid, display: !opts.horizontal } },
      },
    },
  });
}

/** Hidden table that mirrors a chart for screen readers. */
export function chartTable(caption: string, labels: string[], series: Series[]) {
  return html`<table class="visually-hidden"><caption>${caption}</caption>
    <thead><tr><th scope="col">Kategori</th>${series.map((s) => html`<th scope="col">${s.label}</th>`)}</tr></thead>
    <tbody>${labels.map((l, i) => html`<tr><th scope="row">${l}</th>${series.map((s) => html`<td>${number(s.data[i] ?? 0)}</td>`)}</tr>`)}</tbody></table>`;
}

// ---------- Inline error with retry ----------

export function errorBox(title: string, error: unknown, retryId = 'retry') {
  return html`<div class="inline-error" role="alert"><div class="d-flex flex-wrap align-items-center gap-3">
    <i class="bi bi-exclamation-triangle fs-4" aria-hidden="true"></i>
    <div class="flex-grow-1"><div class="fw-semibold">${title}</div><div class="small text-muted">${error instanceof Error ? error.message : 'Terjadi kesalahan.'}</div></div>
    <button type="button" class="btn btn-light btn-sm" id="${retryId}"><i class="bi bi-arrow-clockwise me-1" aria-hidden="true"></i>Coba lagi</button></div></div>`;
}

/** Downloads a stored file through fetch so errors (403/404) become a toast instead of a JSON page. */
export async function downloadFile(url: string, fallbackName: string) {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'same-origin' });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  if (!response.ok) {
    let message = `Gagal mengunduh berkas (${response.status}).`;
    try {
      message = (await response.json()).message ?? message;
    } catch {
      /* not JSON */
    }
    throw new Error(message);
  }
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
  const name = match ? decodeURIComponent(match[1] ?? match[2] ?? fallbackName) : fallbackName;
  saveBlob(await response.blob(), name);
}

export function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

// ---------- Client-side checks (the server re-checks everything) ----------

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];
/** Optional attachment: PDF, JPG or PNG up to 2 MB. Returns a message or null. */
export function checkFile(file: File | undefined | null): string | null {
  if (!file) return null;
  if (!ALLOWED.includes(file.type)) return 'Format berkas harus PDF, JPG, atau PNG.';
  if (file.size === 0) return 'Berkas kosong.';
  if (file.size > MAX_UPLOAD_BYTES) return `Ukuran berkas maksimal ${formatBytes(MAX_UPLOAD_BYTES)} (berkas ini ${formatBytes(file.size)}).`;
  return null;
}

/** A field error in the same shape as a server 422, so showFormErrors() can place it next to the input. */
export const invalid = (field: string, message: string) => new ApiError(422, message, { [field]: [message] });
