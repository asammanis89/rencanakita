import { api } from '../lib/api';
import { $, $$, html, setHtml, showFormErrors, toast, withLoading } from '../lib/dom';
import { homeFor, mountPublic } from '../lib/layout';
import { precheck, renderRequestForm, requestPayload } from '../lib/request-form';
import { errorBox, number, type LetterType } from '../lib/ui';

const { user } = await mountPublic('home');

const typesBox = $('#types')!;
const fieldsBox = $('#request-fields')!;
const form = $<HTMLFormElement>('#request-form')!;
const success = $('#success')!;
let types: LetterType[] = [];
let selected: LetterType | null = null;

// Staff accounts cannot submit (the API refuses them too); citizens see that the request goes to their account.
if (user && user.role !== 'warga') {
  setHtml($('#signed-in-note'), html`<div class="alert alert-note small"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Anda masuk sebagai petugas (${user.name}). Petugas tidak bisa mengajukan surat. <a href="${homeFor(user.role)}">Buka ruang kerja</a>.</div>`);
} else if (user) {
  setHtml($('#signed-in-note'), html`<div class="alert alert-note small"><i class="bi bi-person-check me-1" aria-hidden="true"></i>Masuk sebagai ${user.name}. Permohonan akan muncul di <a href="/app/requests.html">Permohonan saya</a>.</div>`);
}

async function loadStats() {
  try {
    const { data } = await api('/public/stats');
    setHtml($('#public-stats'), html`<div><b>${number(data.selesai_bulan_ini)}</b><span>surat selesai</span></div>
      <div><b>${number(data.rata_jam)}</b><span>rata-rata jam proses</span></div>
      <div><b>${number(data.sedang_diproses)}</b><span>sedang diproses</span></div>`);
  } catch {
    /* figures are decorative; the placeholders stay */
  }
}

function select(type: LetterType, focus = false) {
  selected = type;
  for (const card of $$<HTMLButtonElement>('.type-card', typesBox)) card.setAttribute('aria-pressed', String(Number(card.dataset.id) === type.id));
  setHtml($('#req-text'), html`<div class="fw-semibold">${type.name}</div><div class="small">${type.requirements}</div>`);
  // Keep what was already typed when switching type (only the extra fields change).
  const keep = form.querySelector('#applicant_name') ? Object.fromEntries([...new FormData(form).entries()].filter(([, v]) => typeof v === 'string')) : {};
  renderRequestForm(fieldsBox, type, keep as never, 'Kirim permohonan', true);
  form.hidden = false;
  success.hidden = true;
  if (focus) $<HTMLInputElement>('#applicant_name')?.focus();
}

async function loadTypes() {
  try {
    types = (await api<{ data: LetterType[] }>('/public/letter-types')).data;
    if (!types.length) {
      setHtml(typesBox, html`<div class="state-box">Belum ada jenis surat yang dibuka untuk diajukan.</div>`);
      form.hidden = true;
      return;
    }
    setHtml(
      typesBox,
      html`${types.map(
        (t) => html`<button type="button" class="type-card" data-id="${t.id}" aria-pressed="false">
          <span class="picked">Dipilih</span><span class="pill pill-type align-self-start">${t.code}</span>
          <span class="name">${t.name}</span><span class="use">${t.description}</span>
          <span class="req-list"><b>Syarat:</b> ${t.requirements}</span></button>`,
      )}`,
    );
    for (const card of $$<HTMLButtonElement>('.type-card', typesBox)) {
      card.addEventListener('click', () => select(types.find((t) => t.id === Number(card.dataset.id))!, true));
    }
    const wanted = new URLSearchParams(location.search).get('jenis')?.toUpperCase();
    select(types.find((t) => t.code === wanted) ?? types.find((t) => t.code === 'SKU') ?? types[0]!);
  } catch (error) {
    setHtml(typesBox, errorBox('Jenis surat gagal dimuat.', error, 'retry-types'));
    $('#retry-types')?.addEventListener('click', () => void loadTypes());
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selected) return;
  await withLoading($<HTMLButtonElement>('#request-submit'), async () => {
    try {
      precheck(form);
      const { data } = await api<{ data: { id: number; tracking_code: string } }>('/public/requests', { method: 'POST', body: requestPayload(form) });
      form.hidden = true;
      success.hidden = false;
      setHtml(
        success,
        html`<div class="success-panel" role="status">
          <i class="bi bi-check2-circle fs-1" aria-hidden="true"></i>
          <h3 class="h4 mt-2">Permohonan terkirim</h3>
          <p class="mb-2">Simpan kode lacak ini. Anda memerlukannya untuk melihat status dan mengunduh surat.</p>
          <div class="code-big" id="new-code">${data.tracking_code}</div>
          <div class="d-flex flex-wrap justify-content-center gap-2 mt-3">
            <button type="button" class="btn btn-light" id="copy-code"><i class="bi bi-clipboard me-1" aria-hidden="true"></i>Salin kode</button>
            <a class="btn btn-primary" href="/lacak.html?kode=${data.tracking_code}"><i class="bi bi-search me-1" aria-hidden="true"></i>Lacak sekarang</a>
            ${user?.role === 'warga' ? html`<a class="btn btn-light" href="/app/requests.html">Permohonan saya</a>` : html`<button type="button" class="btn btn-light" id="again">Ajukan surat lain</button>`}
          </div></div>`,
      );
      success.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      $('#copy-code')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(data.tracking_code);
          toast('Kode lacak disalin.');
        } catch {
          toast('Salin manual: pilih kode di atas.', 'info');
        }
      });
      $('#again')?.addEventListener('click', () => {
        form.reset();
        select(selected!, true);
      });
      toast('Permohonan berhasil dikirim.');
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});

void loadStats();
await loadTypes();
if (location.hash === '#ajukan') $('#ajukan')?.scrollIntoView();
