import type { Chart as ChartJs } from 'chart.js';
import {
  ACTIVITY_STATUS_LABELS,
  MAX_UPLOAD_BYTES,
  REPORT_STATUS_LABELS,
  rupiah,
  rupiahShort,
  type ActivityStatus,
  type ReportStatus,
} from '../../shared/constants';
import { ApiError } from './api';
import { formatBytes, html, raw } from './dom';

// chart.js (~60 KB gzip) is loaded only by pages that draw a chart, not by every page that uses this module.
let Chart: typeof ChartJs | null = null;
async function chartLib() {
  if (!Chart) {
    const m = await import('chart.js');
    m.Chart.register(m.BarController, m.BarElement, m.CategoryScale, m.LinearScale, m.Tooltip, m.Legend);
    m.Chart.defaults.font.family = "'Figtree', system-ui, sans-serif";
    m.Chart.defaults.font.size = 12;
    Chart = m.Chart;
    syncChartTheme();
  }
  return Chart;
}

// ---------- Shapes (see docs/API_DOCUMENTATION.md) ----------

export interface Activity {
  id: number; code: string; name: string; year: number; program_id: number; program_code: string; program_name: string;
  unit_id: number; unit_code: string; unit_name: string; location: string; start_date: string; end_date: string;
  budget: number; progress: number; realization: number; verified_quarter: string | null; status: ActivityStatus;
}
export interface Program { id: number; code: string; name: string; description: string; unit_id: number; unit_name: string; activities: number; budget: number; realization: number; progress: number; late: number }
export interface Meta { total: number; page: number; per_page: number; last_page: number }

// ---------- Formatting ----------

export const number = (n: unknown, digits = 0) =>
  n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: digits });
export const pct = (n: unknown) => `${number(n, 1)}%`;
export { rupiah, rupiahShort };

const ACTIVITY_ICONS: Record<ActivityStatus, string> = { belum_mulai: 'hourglass', berjalan: 'play-circle', selesai: 'check2-circle', terlambat: 'exclamation-triangle' };
export const activityChip = (s: ActivityStatus) =>
  html`<span class="chip as-${s}"><i class="bi bi-${ACTIVITY_ICONS[s]}" aria-hidden="true"></i>${ACTIVITY_STATUS_LABELS[s]}</span>`;
const REPORT_ICONS: Record<ReportStatus, string> = { draf: 'pencil', diajukan: 'send', diverifikasi: 'patch-check', dikembalikan: 'arrow-return-left' };
export const reportChip = (s: ReportStatus) =>
  html`<span class="chip rs-${s}"><i class="bi bi-${REPORT_ICONS[s]}" aria-hidden="true"></i>${REPORT_STATUS_LABELS[s]}</span>`;
export const codeChip = (code: string) => html`<span class="chip chip-code">${code}</span>`;
export const simNote = () => html`<span class="sim-note" title="Angka anggaran simulasi, bukan APBD"><i class="bi bi-calculator" aria-hidden="true"></i>simulasi</span>`;
export const meter = (value: number, opts: { gold?: boolean; target?: number; label?: string } = {}) =>
  html`<div class="meter ${opts.gold ? 'gold' : ''}" role="img" aria-label="${opts.label ?? 'Progres'} ${number(value, 1)} persen" style="--v:${Math.min(100, Math.max(0, value))}%${opts.target !== undefined ? `;--t:${Math.min(100, opts.target)}%` : ''}"><span></span>${opts.target !== undefined ? html`<i class="target" aria-hidden="true"></i>` : raw('')}</div>`;

export function stat(icon: string, value: string, label: string, opts: { hint?: string; href?: string; accent?: boolean; col?: string } = {}) {
  const inner = html`<span class="ico"><i class="bi bi-${icon}" aria-hidden="true"></i></span><span><span class="val">${value}</span><span class="lbl d-block">${label}</span>${opts.hint ? html`<span class="hint d-block">${opts.hint}</span>` : raw('')}</span>`;
  const cls = `stat ${opts.accent ? 'accent' : ''}`;
  return html`<div class="${opts.col ?? 'col-6 col-xl'}">${opts.href ? html`<a class="${cls}" href="${opts.href}">${inner}</a>` : html`<div class="${cls}">${inner}</div>`}</div>`;
}

// ---------- Charts: teal (series 1) and gold (series 2) only, theme-aware ----------

const cssVar = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const palette = () => ({
  text: cssVar('--chart-text', '#55625f'),
  grid: cssVar('--chart-grid', '#e1e5e0'),
  s1: cssVar('--chart-1', '#0f5c57'),
  s2: cssVar('--chart-2', '#d9a441'),
});

function syncChartTheme() {
  const C = Chart;
  if (!C) return;
  const p = palette();
  C.defaults.color = p.text;
  C.defaults.borderColor = p.grid;
  for (const chart of Object.values(C.instances)) {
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

export async function barChart(canvas: HTMLCanvasElement, labels: string[], series: Series[], opts: { horizontal?: boolean; legend?: boolean; money?: boolean } = {}) {
  await document.fonts.ready;
  const C = await chartLib();
  C.getChart(canvas)?.destroy();
  const p = palette();
  return new C(canvas, {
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
      plugins: {
        legend: { display: opts.legend ?? series.length > 1, position: 'bottom', labels: { boxWidth: 12, color: p.text } },
        tooltip: opts.money ? { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${rupiah(Number(ctx.raw))} (simulasi)` } } : {},
      },
      scales: {
        x: { beginAtZero: true, ticks: { color: p.text, precision: 0, ...(opts.money && opts.horizontal ? { callback: (v: string | number) => rupiahShort(Number(v)) } : {}) }, grid: { color: p.grid, display: Boolean(opts.horizontal) } },
        y: { beginAtZero: true, ticks: { color: p.text, precision: 0, ...(opts.money && !opts.horizontal ? { callback: (v: string | number) => rupiahShort(Number(v)) } : {}) }, grid: { color: p.grid, display: !opts.horizontal } },
      },
    },
  });
}

/** Hidden table that mirrors a chart for screen readers. */
export function chartTable(caption: string, labels: string[], series: Series[]) {
  // Wrapped in a div: a table cannot shrink to the 1 px of .visually-hidden and would widen the page.
  return html`<div class="visually-hidden"><table><caption>${caption}</caption>
    <thead><tr><th scope="col">Kategori</th>${series.map((s) => html`<th scope="col">${s.label}</th>`)}</tr></thead>
    <tbody>${labels.map((l, i) => html`<tr><th scope="row">${l}</th>${series.map((s) => html`<td>${number(s.data[i] ?? 0)}</td>`)}</tr>`)}</tbody></table></div>`;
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
/** Evidence file: PDF, JPG or PNG up to 2 MB. Returns a message or null. */
export function checkFile(file: File | undefined | null): string | null {
  if (!file) return null;
  if (!ALLOWED.includes(file.type)) return 'Format berkas harus PDF, JPG, atau PNG.';
  if (file.size === 0) return 'Berkas kosong.';
  if (file.size > MAX_UPLOAD_BYTES) return `Ukuran berkas maksimal ${formatBytes(MAX_UPLOAD_BYTES)} (berkas ini ${formatBytes(file.size)}).`;
  return null;
}

/** A field error in the same shape as a server 422, so showFormErrors() can place it next to the input. */
export const invalid = (field: string, message: string) => new ApiError(422, message, { [field]: [message] });
