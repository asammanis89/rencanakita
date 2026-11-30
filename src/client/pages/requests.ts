import { REQUEST_STATUSES, STATUS_LABELS, type RequestStatus } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, emptyState, formatDate, formatDateTime, html, loadingRows, options, pagination, raw, setHtml, showError } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { codeText, errorBox, statusChip, typePill, type LetterType, type Meta, type RequestDetail, type RequestRow } from '../lib/ui';

const { user } = await mountApp('requests');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const shortDate = (v: string) => `${Number(v.slice(8, 10))} ${MONTHS[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}`;
const citizen = user.role === 'warga';
const params = new URLSearchParams(location.search);
const filters = $<HTMLFormElement>('#filters')!;
const tabs = $('#status-tabs')!;
let status: RequestStatus | '' = (REQUEST_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as RequestStatus) : '';
let page = 1;
let rows: RequestRow[] = [];
let selectedId: number | null = null;

if (citizen) {
  $('#list-title')!.textContent = 'Permohonan saya';
  $('#list-sub')!.textContent = 'Semua surat yang Anda ajukan dengan akun ini, beserta statusnya.';
  $('#new-request')!.hidden = false;
  $('#citizen-view')!.hidden = false;
} else {
  $('#staff-view')!.hidden = false;
}
const q = params.get('q');
if (q) $<HTMLInputElement>('#f-q')!.value = q;

try {
  const types = (await api<{ data: LetterType[] }>('/public/letter-types')).data;
  setHtml($('#f-type'), options(types.map((t) => ({ value: t.id, label: `${t.code} · ${t.name}` })), '', 'Semua jenis'));
} catch (error) {
  showError(error);
}

async function loadCounts() {
  try {
    const { data } = await api<{ data: Record<RequestStatus, number> }>('/requests/counts');
    const total = Object.values(data).reduce((a, b) => a + b, 0);
    const items: [RequestStatus | '', string, number][] = [['', 'Semua', total], ...REQUEST_STATUSES.map((s) => [s, STATUS_LABELS[s], data[s] ?? 0] as [RequestStatus, string, number])];
    setHtml(tabs, html`${items.map(([value, label, n]) => html`<button type="button" data-status="${value}" aria-pressed="${String(value === status)}">${label}<span class="n">${n}</span></button>`)}`);
  } catch {
    /* tabs are a shortcut; the filters still work */
  }
}

tabs.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-status]');
  if (!button) return;
  status = button.dataset.status as RequestStatus | '';
  for (const b of $$('[data-status]', tabs)) b.setAttribute('aria-pressed', String(b === button));
  page = 1;
  void load();
});

async function preview(id: number) {
  const box = $('#preview')!;
  selectedId = id;
  for (const tr of $$('#rows tr')) tr.classList.toggle('is-selected', Number(tr.dataset.id) === id);
  setHtml(box, html`<div class="card-body"><div class="skeleton mb-2"></div><div class="skeleton mb-2"></div><div class="skeleton"></div></div>`);
  try {
    const { data: r } = await api<{ data: RequestDetail }>(`/requests/${id}`);
    if (selectedId !== id) return;
    const last = r.events[r.events.length - 1];
    setHtml(
      box,
      html`<div class="card-header"><span class="code-box">${r.tracking_code}</span>${statusChip(r.status)}</div>
      <div class="card-body">
        <h2 class="h5">${r.letter_name}</h2>
        <p class="small text-muted">Diajukan ${formatDateTime(r.submitted_at)}${r.user_id ? ' · akun warga' : ' · tamu'}</p>
        <dl class="dl-grid mb-3">
          <div><dt>Pemohon</dt><dd>${r.applicant_name}</dd></div><div><dt>NIK demo</dt><dd class="mono">${r.applicant_nik}</dd></div>
          <div class="wide"><dt>Alamat</dt><dd>${r.address}, RT ${r.rt}/RW ${r.rw}</dd></div>
          <div class="wide"><dt>Keperluan</dt><dd>${r.purpose}</dd></div>
          ${r.letter ? html`<div class="wide"><dt>Nomor surat</dt><dd class="letter-no">${r.letter.number}</dd></div>` : raw('')}
        </dl>
        ${last ? html`<div class="small"><span class="label-caps">Terakhir</span><div>${STATUS_LABELS[last.to_status]} · ${last.actor_name ?? 'Sistem'} · ${formatDateTime(last.created_at)}</div>
          ${last.note ? html`<div class="req-note">${last.note}</div>` : raw('')}</div>` : raw('')}
        <div class="d-flex flex-wrap gap-2 mt-3"><a class="btn btn-primary" href="/app/request.html?id=${r.id}"><i class="bi bi-box-arrow-up-right me-1" aria-hidden="true"></i>${r.actions.length ? 'Buka dan proses' : 'Buka detail'}</a></div>
      </div>`,
    );
  } catch (error) {
    setHtml(box, html`<div class="card-body">${errorBox('Ringkasan gagal dimuat.', error, 'retry-preview')}</div>`);
    $('#retry-preview')?.addEventListener('click', () => void preview(id));
  }
}

function renderStaff(meta: Meta) {
  const body = $('#rows')!;
  setHtml(
    body,
    html`${rows.map(
      (r) => html`<tr class="row-link" data-id="${r.id}" tabindex="0" aria-label="Permohonan ${r.tracking_code} oleh ${r.applicant_name}">
        <td data-label="Kode lacak">${codeText(r.tracking_code)}</td>
        <td data-label="Pemohon"><span class="cell-strong">${r.applicant_name}</span><div class="small text-muted mono text-nowrap">${r.applicant_nik}</div></td>
        <td data-label="Jenis">${typePill(r.letter_code, r.letter_name)}</td>
        <td data-label="Diajukan" class="small text-nowrap">${shortDate(r.submitted_at)}</td>
        <td data-label="Status">${statusChip(r.status)}${r.letter_number ? html`<div class="letter-no small text-muted mt-1">${r.letter_number}</div>` : raw('')}</td></tr>`,
    )}`,
  );
  setHtml($('#empty'), rows.length ? html`` : emptyState('inbox', 'Tidak ada permohonan yang cocok.', 'Ubah filter atau pilih tab status lain.'));
  $('#pager')!.replaceChildren(...(meta.last_page > 1 ? [pagination(meta, (p) => ((page = p), void load()))] : []));
  const wide = matchMedia('(min-width: 1200px)').matches;
  const keep = rows.find((r) => r.id === selectedId);
  if (wide && (keep || rows[0])) void preview((keep ?? rows[0]!).id);
  else if (!rows.length) setHtml($('#preview'), html`<div class="card-body">${emptyState('hand-index', 'Pilih permohonan di daftar.')}</div>`);
}

function renderCitizen(meta: Meta) {
  const done = (s: RequestStatus) => s === 'selesai' || s === 'ditolak';
  setHtml(
    $('#cards'),
    rows.length
      ? html`${rows.map(
          (r) => html`<div class="col-md-6 col-xl-4"><article class="req-card h-100 ${done(r.status) ? 'done' : ''}">
            <div class="d-flex justify-content-between gap-2"><span class="kind">${r.letter_code}</span>${statusChip(r.status)}</div>
            <h3>${r.letter_name}</h3>
            <div class="small text-muted d-flex flex-wrap gap-3"><span><i class="bi bi-hash" aria-hidden="true"></i>${codeText(r.tracking_code)}</span><span><i class="bi bi-calendar3 me-1" aria-hidden="true"></i>${formatDate(r.submitted_at)}</span></div>
            ${r.public_note && r.status !== 'selesai' ? html`<div class="req-note"><b>Catatan operator:</b> ${r.public_note}</div>` : raw('')}
            ${r.letter_number ? html`<div class="small mt-2">Nomor surat: <span class="letter-no">${r.letter_number}</span></div>` : raw('')}
            <a class="btn ${r.status === 'perlu_perbaikan' ? 'btn-primary' : 'btn-light'} w-100 mt-3" href="/app/request.html?id=${r.id}">
              ${r.status === 'perlu_perbaikan' ? 'Perbaiki data' : r.status === 'selesai' ? 'Lihat dan unduh surat' : 'Lihat rincian'}</a>
          </article></div>`,
        )}`
      : html`<div class="col-12"><div class="card"><div class="card-body">${emptyState('inbox', 'Belum ada permohonan.', 'Ajukan surat pertama Anda dari beranda.')}</div></div></div>`,
  );
  $('#citizen-pager')!.replaceChildren(...(meta.last_page > 1 ? [pagination(meta, (p) => ((page = p), void load()))] : []));
}

async function load() {
  if (citizen) setHtml($('#cards'), html`<div class="col-12">${loadingRows(1, 1)}</div>`);
  else setHtml($('#rows'), loadingRows(5, 6));
  try {
    const query = { ...(Object.fromEntries(new FormData(filters).entries()) as Record<string, string>), status, page };
    const res = await api<{ data: RequestRow[]; meta: Meta }>('/requests', { query });
    rows = res.data;
    if (citizen) renderCitizen(res.meta);
    else renderStaff(res.meta);
  } catch (error) {
    const box = citizen ? $('#cards')! : $('#empty')!;
    if (!citizen) setHtml($('#rows'), html``);
    setHtml(box, errorBox('Daftar permohonan gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

// Row click: preview on wide screens, open the detail page otherwise.
$('#rows')?.addEventListener('click', (event) => {
  const tr = (event.target as HTMLElement).closest<HTMLTableRowElement>('tr[data-id]');
  if (!tr) return;
  const id = Number(tr.dataset.id);
  if (matchMedia('(min-width: 1200px)').matches && selectedId !== id) void preview(id);
  else location.href = `/app/request.html?id=${id}`;
});
$('#rows')?.addEventListener('keydown', (event) => {
  const tr = (event.target as HTMLElement).closest<HTMLTableRowElement>('tr[data-id]');
  if (tr && event.key === 'Enter') location.href = `/app/request.html?id=${tr.dataset.id}`;
  if (tr && event.key === ' ') {
    event.preventDefault();
    void preview(Number(tr.dataset.id));
  }
});

let timer: number | undefined;
filters.addEventListener('input', () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => ((page = 1), void load()), 300);
});
filters.addEventListener('submit', (event) => event.preventDefault());

await Promise.all([loadCounts(), load()]);
