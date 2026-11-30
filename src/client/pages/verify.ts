import { VERIFY_RE, longDate } from '../../shared/letter';
import { api, ApiError } from '../lib/api';
import { $, formatDateTime, html, setHtml, withLoading } from '../lib/dom';
import { mountPublic } from '../lib/layout';

await mountPublic('verify');

const form = $<HTMLFormElement>('#verify-form')!;
const input = $<HTMLInputElement>('#kode')!;
const result = $('#verify-result')!;

async function check(code: string) {
  const clean = code.trim().toUpperCase();
  input.value = clean;
  if (!VERIFY_RE.test(clean)) {
    input.classList.add('is-invalid');
    setHtml(result, html`<div class="inline-error" role="alert">Kode verifikasi terdiri dari 12 huruf/angka, tertulis di bagian bawah surat.</div>`);
    input.focus();
    return;
  }
  input.classList.remove('is-invalid');
  history.replaceState(null, '', `/verifikasi.html?kode=${clean}`);
  await withLoading($<HTMLButtonElement>('#verify-submit'), async () => {
    try {
      const { data } = await api(`/public/verify/${encodeURIComponent(clean)}`);
      setHtml(
        result,
        html`<div class="card card-edge"><div class="card-body">
          <div class="d-flex flex-wrap align-items-center gap-2 mb-3"><span class="pill st-selesai"><i class="bi bi-patch-check-fill" aria-hidden="true"></i>Terdaftar di DesaHub</span>
            <span class="small text-muted">Surat ini benar diterbitkan oleh aplikasi demo DesaHub.</span></div>
          <dl class="dl-grid">
            <div class="wide"><dt>Nomor surat</dt><dd class="letter-no">${data.number}</dd></div>
            <div><dt>Jenis surat</dt><dd>${data.letter_name}</dd></div>
            <div><dt>Tanggal surat</dt><dd>${longDate(data.letter_date)}</dd></div>
            <div><dt>Pemohon (disamarkan)</dt><dd class="mono">${data.applicant}</dd></div>
            <div><dt>Penandatangan</dt><dd>${data.signer_name}, ${data.signer_title}</dd></div>
            <div class="wide"><dt>Ditandatangani</dt><dd>${formatDateTime(data.signed_at)} (simulasi tanda tangan elektronik)</dd></div>
          </dl>
          <p class="small text-muted mt-3 mb-0">Cocokkan nomor dan tanggal di atas dengan surat yang Anda pegang. ${data.village} adalah desa fiktif; surat demo ini tidak berlaku untuk keperluan resmi.</p>
        </div></div>`,
      );
    } catch (error) {
      setHtml(result, html`<div class="inline-error" role="alert"><div class="fw-semibold">${error instanceof ApiError && error.status === 404 ? 'Surat tidak terdaftar' : 'Pemeriksaan gagal'}</div>
        <div class="small">${error instanceof Error ? error.message : ''} Periksa lagi kodenya, atau hubungi kantor desa.</div></div>`);
    }
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void check(input.value);
});
const initial = new URLSearchParams(location.search).get('kode');
if (initial) void check(initial);
