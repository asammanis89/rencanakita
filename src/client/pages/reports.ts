import { QUARTERS, QUARTER_LABELS, REPORT_STATUSES, REPORT_STATUS_LABELS, type ReportStatus } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, emptyState, formatDate, html, loadingRows, options, pagination, setHtml, showError } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { errorBox, meter, pct, reportChip, rupiahShort, type Meta } from '../lib/ui';

const { user } = await mountApp('reports');
const params = new URLSearchParams(location.search);
const filters = $<HTMLFormElement>('#filters')!;
let status: ReportStatus | '' = (REPORT_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as ReportStatus) : user.role === 'opd' ? '' : 'diajukan';
let page = 1;

if (user.role === 'opd') {
  $('#reports-title')!.textContent = 'Laporan unit saya';
  $('#reports-sub')!.textContent = `${user.unit_name}: isi laporan dari halaman detail kegiatan, lalu ajukan ke Bappeda.`;
} else if (user.role === 'pimpinan') {
  $('#reports-sub')!.textContent = 'Status laporan triwulan semua perangkat daerah (baca saja).';
} else {
  $('#reports-sub')!.textContent = 'Antrean verifikasi: buka laporan untuk memverifikasi atau mengembalikannya dengan catatan.';
}

setHtml($('#f-quarter'), options(QUARTERS.map((q) => ({ value: q, label: QUARTER_LABELS[q] })), '', 'Semua triwulan'));
try {
  const units = (await api<{ data: { id: number; name: string }[] }>('/units')).data;
  setHtml($('#f-unit'), options(units.map((u) => ({ value: u.id, label: u.name })), '', 'Semua perangkat daerah'));
  if (user.role === 'opd') ($('#f-unit')!.closest('div') as HTMLElement).hidden = true;
} catch (error) {
  showError(error);
}

function tabs(counts: Record<string, number>) {
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  setHtml(
    $('#status-tabs'),
    html`<button type="button" data-status="" aria-pressed="${String(status === '')}">Semua<span class="n">${total}</span></button>${REPORT_STATUSES.map(
      (s) => html`<button type="button" data-status="${s}" aria-pressed="${String(status === s)}">${REPORT_STATUS_LABELS[s]}<span class="n">${counts[s] ?? 0}</span></button>`,
    )}`,
  );
}

async function load() {
  setHtml($('#rows'), loadingRows(7, 5));
  try {
    const q = Object.fromEntries(new FormData(filters).entries()) as Record<string, string>;
    const res = await api<{ data: Record<string, any>[]; meta: Meta; counts: Record<string, number> }>('/reports', { query: { ...q, status, page } });
    tabs(res.counts);
    setHtml(
      $('#rows'),
      html`${res.data.map(
        (r) => html`<tr><td data-label="Kegiatan"><a class="cell-strong" href="/app/kegiatan.html?id=${r.activity_id}&tw=${r.quarter}">${r.activity_name}</a><div class="small text-muted mono">${r.activity_code}</div></td>
          <td data-label="Perangkat daerah" class="small">${r.unit_name}</td><td data-label="Triwulan">${r.quarter}</td>
          <td data-label="Progres fisik" style="min-width:120px"><b>${pct(r.physical_pct)}</b>${meter(r.physical_pct, { label: r.activity_name })}</td>
          <td data-label="Realisasi">${rupiahShort(r.realization)}<div class="small text-muted">dari ${rupiahShort(r.budget)}</div></td>
          <td data-label="Status">${reportChip(r.status)}<div class="small text-muted">${r.submitted_at ? `diajukan ${formatDate(r.submitted_at)}` : 'belum diajukan'}</div></td>
          <td class="text-end actions"><a class="btn btn-sm ${r.status === 'diajukan' && user.role !== 'opd' && user.role !== 'pimpinan' ? 'btn-primary' : 'btn-light'}" href="/app/kegiatan.html?id=${r.activity_id}&tw=${r.quarter}">${r.status === 'diajukan' && (user.role === 'admin' || user.role === 'perencana') ? 'Periksa' : 'Buka'}</a></td></tr>`,
      )}`,
    );
    setHtml($('#empty'), res.data.length ? html`` : emptyState('inbox', 'Tidak ada laporan untuk filter ini.'));
    $('#pager')!.replaceChildren(...(res.meta.last_page > 1 ? [pagination(res.meta, (p) => ((page = p), void load()))] : []));
  } catch (error) {
    setHtml($('#rows'), html``);
    setHtml($('#empty'), errorBox('Laporan gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

$('#status-tabs')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-status]');
  if (!b) return;
  status = b.dataset.status as ReportStatus | '';
  for (const x of $$('#status-tabs button')) x.setAttribute('aria-pressed', String(x === b));
  page = 1;
  void load();
});
filters.addEventListener('change', () => ((page = 1), void load()));
await load();
