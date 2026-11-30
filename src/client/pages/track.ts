import { STATUS_LABELS, type RequestStatus } from '../../shared/constants';
import { TRACKING_RE } from '../../shared/letter';
import { api, ApiError } from '../lib/api';
import { $, formatDateTime, html, raw, setHtml, showError, withLoading } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { downloadLetterPdf } from '../lib/letter';
import { codeText, statusChip } from '../lib/ui';

await mountPublic('track');

const form = $<HTMLFormElement>('#track-form')!;
const input = $<HTMLInputElement>('#kode')!;
const result = $('#track-result')!;

interface Tracked {
  tracking_code: string; letter_name: string; letter_code: string; applicant: string; status: RequestStatus; status_label: string; status_hint: string;
  public_note: string | null; submitted_at: string; finished_at: string | null; letter_number: string | null;
  timeline: { status: RequestStatus; label: string; at: string }[];
}

const STEPS: { label: string; statuses: RequestStatus[] }[] = [
  { label: 'Diajukan', statuses: ['diajukan', 'perlu_perbaikan'] },
  { label: 'Diperiksa', statuses: ['diperiksa'] },
  { label: 'Tanda tangan', statuses: ['menunggu_ttd'] },
  { label: 'Selesai', statuses: ['selesai'] },
];

function steps(status: RequestStatus) {
  const now = status === 'ditolak' ? -1 : STEPS.findIndex((s) => s.statuses.includes(status));
  return html`<div class="steps" aria-label="Tahap ${now + 1} dari 4">${STEPS.map(
    (s, i) => html`<div class="${i < now || status === 'selesai' ? 'done' : i === now ? 'now' : ''}">${s.label}</div>`,
  )}</div>`;
}

function render(d: Tracked) {
  setHtml(
    result,
    html`<div class="row g-3">
      <div class="col-lg-5"><div class="card card-edge h-100"><div class="card-body">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-3"><h2 class="h5 mb-0">Ringkasan</h2>${statusChip(d.status)}</div>
        <dl class="dl-grid">
          <div><dt>Kode lacak</dt><dd>${codeText(d.tracking_code)}</dd></div>
          <div><dt>Jenis surat</dt><dd>${d.letter_name}</dd></div>
          <div><dt>Pemohon (disamarkan)</dt><dd class="mono">${d.applicant}</dd></div>
          <div><dt>Diajukan</dt><dd>${formatDateTime(d.submitted_at)}</dd></div>
          ${d.letter_number ? html`<div class="wide"><dt>Nomor surat</dt><dd class="letter-no">${d.letter_number}</dd></div>` : raw('')}
        </dl>
        <div class="mt-3">${steps(d.status)}</div>
        <p class="mt-3 mb-0">${d.status_hint}</p>
        ${d.public_note ? html`<div class="req-note"><b>Catatan dari operator:</b> ${d.public_note}</div>` : raw('')}
        ${d.status === 'selesai'
          ? html`<button type="button" class="btn btn-primary w-100 mt-3" id="download"><i class="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>Unduh surat (PDF)</button>
            <p class="small text-muted mt-2 mb-0">Surat memuat kode QR. Siapa pun yang memindainya bisa memeriksa keaslian surat di halaman Verifikasi.</p>`
          : d.status === 'perlu_perbaikan'
            ? html`<p class="small text-muted mt-3 mb-0">Punya akun warga? <a href="/masuk.html">Masuk</a> untuk memperbaiki data. Tanpa akun, datang ke kantor desa dengan kode ini.</p>`
            : raw('')}
      </div></div></div>
      <div class="col-lg-7"><div class="card h-100"><div class="card-header"><i class="bi bi-clock-history" aria-hidden="true"></i>Riwayat proses</div><div class="card-body">
        <ol class="timeline">${d.timeline.map((e, i) => html`<li class="${i === d.timeline.length - 1 ? 'current' : ''}"><span class="dot" aria-hidden="true"></span>
          <div class="fw-semibold">${STATUS_LABELS[e.status] ?? e.label}</div><div class="when">${formatDateTime(e.at)}</div></li>`)}
          ${d.status !== 'selesai' && d.status !== 'ditolak'
            ? html`<li class="future"><span class="dot" aria-hidden="true"></span><div class="fw-semibold">Selesai</div><div class="when">Menunggu langkah berikutnya</div></li>`
            : raw('')}
        </ol>
      </div></div></div>
    </div>`,
  );
  $('#download')?.addEventListener('click', (event) =>
    withLoading(event.currentTarget as HTMLButtonElement, async () => {
      try {
        const { data } = await api(`/public/track/${encodeURIComponent(d.tracking_code)}/letter`);
        await downloadLetterPdf(data);
      } catch (error) {
        showError(error);
      }
    }),
  );
}

async function lookup(code: string) {
  const clean = code.trim().toUpperCase();
  input.value = clean;
  if (!TRACKING_RE.test(clean)) {
    input.classList.add('is-invalid');
    setHtml(result, html`<div class="inline-error" role="alert">Kode lacak berformat <span class="mono">DH-</span> diikuti 6 huruf/angka, misalnya <span class="mono">DH-7K3MQ9</span>.</div>`);
    input.focus();
    return;
  }
  input.classList.remove('is-invalid');
  history.replaceState(null, '', `/lacak.html?kode=${clean}`);
  await withLoading($<HTMLButtonElement>('#track-submit'), async () => {
    try {
      render((await api<{ data: Tracked }>(`/public/track/${encodeURIComponent(clean)}`)).data);
    } catch (error) {
      setHtml(result, html`<div class="inline-error" role="alert"><div class="fw-semibold">${error instanceof ApiError && error.status === 404 ? 'Kode tidak ditemukan' : 'Pencarian gagal'}</div>
        <div class="small">${error instanceof Error ? error.message : ''}</div></div>`);
    }
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void lookup(input.value);
});
const initial = new URLSearchParams(location.search).get('kode');
if (initial) void lookup(initial);
