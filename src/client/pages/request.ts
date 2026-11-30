import { Modal } from 'bootstrap';
import { GENDER_LABELS, STATUS_LABELS } from '../../shared/constants';
import { LETTER_FIELDS, letterBody, longDate } from '../../shared/letter';
import { api } from '../lib/api';
import { $, confirmDialog, formatBytes, formatDateTime, html, raw, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { flashNext, mountApp, pageId } from '../lib/layout';
import { downloadLetterPdf, letterSheet, qrDataUrl } from '../lib/letter';
import { precheck, renderRequestForm, requestPayload } from '../lib/request-form';
import { downloadFile, errorBox, statusChip, typePill, type RequestDetail } from '../lib/ui';

const { user } = await mountApp('requests');
const id = pageId();
const body = $('#detail-body')!;
const actions = $('#actions')!;
const noteModalEl = $('#note-modal')!;
const noteModal = new Modal(noteModalEl);
const noteForm = $<HTMLFormElement>('#note-form')!;
let current: RequestDetail | null = null;
let pendingAction: { name: string; label: string; note_required: boolean } | null = null;

if (user.role === 'warga') $('#crumb-list')!.textContent = 'Permohonan saya';

const NOTE_HELP: Record<string, string> = {
  revision: 'Jelaskan data apa yang perlu diperbaiki. Catatan ini dibaca pemohon di halaman lacak.',
  reject: 'Tulis alasan penolakan dengan jelas. Catatan ini dibaca pemohon.',
  return: 'Catatan internal untuk operator: apa yang perlu dicek ulang. Pemohon tidak melihat catatan ini.',
  prepare: 'Catatan opsional untuk kepala desa.',
};
const ACTION_ICONS: Record<string, string> = { review: 'search', revision: 'pencil-square', reject: 'x-circle', prepare: 'send-check', sign: 'pen', return: 'arrow-return-left' };
const PRIMARY = new Set(['review', 'prepare', 'sign']);

function renderActions(r: RequestDetail) {
  const buttons = r.actions.map(
    (a) => html`<button type="button" class="btn ${PRIMARY.has(a.name) ? 'btn-primary' : 'btn-light'}" data-action="${a.name}"><i class="bi bi-${ACTION_ICONS[a.name] ?? 'arrow-right'} me-1" aria-hidden="true"></i>${a.label}</button>`,
  );
  setHtml(
    actions,
    html`${r.status === 'selesai' ? html`<button type="button" class="btn ${r.actions.length ? 'btn-light' : 'btn-primary'}" id="pdf-top"><i class="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>Unduh PDF</button>` : raw('')}${buttons}`,
  );
}

async function letterCard(r: RequestDetail) {
  if (r.status === 'selesai') {
    const { data } = await api(`/requests/${r.id}/letter`);
    return { view: data, qr: await qrDataUrl(data.verify_code) };
  }
  const view = { letter_code: r.letter_code, letter_name: r.letter_name, body: letterBody(r.letter_code, r.body_template, r) };
  return { view, qr: null };
}

function details(r: RequestDetail) {
  const fields = LETTER_FIELDS[r.letter_code] ?? [];
  if (!fields.length) return html`<p class="text-muted small mb-0">Jenis surat ini tidak memerlukan isian khusus.</p>`;
  return html`<dl class="dl-grid">${fields.map((f) => {
    const v = r.details[f.key];
    const shown = v === undefined || v === '' ? '—' : f.kind === 'date' ? longDate(String(v)) : f.key === 'penghasilan' ? `Rp${Number(v).toLocaleString('id-ID')}` : String(v);
    return html`<div><dt>${f.label}</dt><dd>${shown}</dd></div>`;
  })}</dl>`;
}

async function render(r: RequestDetail) {
  current = r;
  document.title = `${r.tracking_code} · DesaHub`;
  $('#req-title')!.textContent = r.letter_name;
  $('#crumb')!.textContent = r.tracking_code;
  setHtml($('#req-sub'), html`<span class="code-box">${r.tracking_code}</span> ${statusChip(r.status)} <span class="ms-1">Diajukan ${formatDateTime(r.submitted_at)}${r.user_id ? '' : ' oleh tamu'}</span>`);
  renderActions(r);
  const editable = r.can_edit;
  setHtml(
    body,
    html`${r.public_note && r.status !== 'selesai' ? html`<div class="req-note mb-3" role="note"><b>${r.status === 'ditolak' ? 'Alasan penolakan' : 'Catatan untuk pemohon'}:</b> ${r.public_note}</div>` : raw('')}
    ${editable ? html`<form class="card card-edge mb-3" id="edit-form" novalidate><div class="card-header"><i class="bi bi-pencil-square" aria-hidden="true"></i>Perbaiki data lalu kirim ulang</div><div class="card-body" id="edit-fields"></div></form>` : raw('')}
    <div class="row g-3">
      <div class="col-xl-7 d-flex flex-column gap-3">
        <div class="card"><div class="card-header"><span class="section-no">1</span>Data pemohon</div><div class="card-body"><dl class="dl-grid">
          <div><dt>Nama</dt><dd>${r.applicant_name}</dd></div><div><dt>NIK demo</dt><dd class="mono">${r.applicant_nik}</dd></div>
          <div><dt>Tempat, tanggal lahir</dt><dd>${r.birth_place}, ${longDate(r.birth_date)}</dd></div><div><dt>Jenis kelamin</dt><dd>${GENDER_LABELS[r.gender as 'L' | 'P'] ?? r.gender}</dd></div>
          <div><dt>Pekerjaan</dt><dd>${r.occupation}</dd></div><div><dt>Nomor HP</dt><dd>${r.phone ?? '—'}</dd></div>
          <div class="wide"><dt>Alamat</dt><dd>${r.address}, RT ${r.rt}/RW ${r.rw}</dd></div>
          <div class="wide"><dt>Keperluan</dt><dd>${r.purpose}</dd></div>
        </dl></div></div>
        <div class="card"><div class="card-header"><span class="section-no">2</span>Isian khusus ${typePill(r.letter_code)}</div><div class="card-body">${details(r)}</div></div>
        <div class="card"><div class="card-header"><span class="section-no">3</span>Lampiran</div><div class="card-body">
          ${r.attachment
            ? html`<div class="d-flex flex-wrap align-items-center gap-3"><i class="bi bi-file-earmark-${r.attachment.mime_type === 'application/pdf' ? 'pdf' : 'image'} fs-3" aria-hidden="true"></i>
              <div class="flex-grow-1"><div class="fw-semibold">${r.attachment.original_name}</div><div class="small text-muted">${formatBytes(r.attachment.size_bytes)}</div></div>
              <button type="button" class="btn btn-light btn-sm" id="attachment"><i class="bi bi-download me-1" aria-hidden="true"></i>Unduh</button></div>`
            : html`<p class="text-muted small mb-0">Tidak ada lampiran.</p>`}</div></div>
        <div class="card"><div class="card-header"><span class="section-no">4</span>Riwayat proses</div><div class="card-body">
          <ol class="timeline">${r.events.map((e, i) => html`<li class="${i === r.events.length - 1 ? 'current' : ''}"><span class="dot" aria-hidden="true"></span>
            <div class="fw-semibold">${STATUS_LABELS[e.to_status]}</div><div class="when">${e.actor_name ?? 'Sistem'} · ${formatDateTime(e.created_at)}</div>
            ${e.note ? html`<div class="note">${e.note}</div>` : raw('')}</li>`)}</ol></div></div>
      </div>
      <div class="col-xl-5"><div class="card" style="position:sticky;top:5.5rem"><div class="card-header"><i class="bi bi-file-earmark-text" aria-hidden="true"></i>${r.status === 'selesai' ? 'Surat yang terbit' : 'Pratinjau surat'}
          ${r.letter ? html`<span class="letter-no ms-auto">${r.letter.number}</span>` : raw('')}</div>
        <div class="card-body"><div class="letter-wrap" id="letter-box"><div class="skeleton"></div></div>
          ${r.status === 'selesai' ? html`<button type="button" class="btn btn-primary w-100 mt-3" id="pdf"><i class="bi bi-file-earmark-pdf me-1" aria-hidden="true"></i>Unduh surat (PDF)</button>` : raw('')}</div></div></div>
    </div>`,
  );

  if (editable) {
    const type = { id: r.letter_type_id, code: r.letter_code, name: r.letter_name, description: '', requirements: '', fields: LETTER_FIELDS[r.letter_code] ?? [] };
    renderRequestForm($('#edit-fields')!, type, r, 'Kirim perbaikan', false);
    const form = $<HTMLFormElement>('#edit-form')!;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      await withLoading($<HTMLButtonElement>('#request-submit'), async () => {
        try {
          precheck(form);
          const res = await api(`/requests/${r.id}`, { method: 'PUT', body: requestPayload(form) });
          toast(res.message);
          await load();
        } catch (error) {
          showFormErrors(form, error);
        }
      });
    });
  }

  $('#attachment')?.addEventListener('click', (event) =>
    withLoading(event.currentTarget as HTMLButtonElement, () => downloadFile(`/api/requests/${r.id}/attachment`, r.attachment!.original_name).catch(showError)),
  );
  try {
    const { view, qr } = await letterCard(r);
    setHtml($('#letter-box'), letterSheet(view, qr));
    for (const sel of ['#pdf', '#pdf-top']) {
      $(sel)?.addEventListener('click', (event) => withLoading(event.currentTarget as HTMLButtonElement, () => downloadLetterPdf(view).catch(showError)));
    }
  } catch (error) {
    setHtml($('#letter-box'), errorBox('Pratinjau surat gagal dimuat.', error, 'retry-letter'));
    $('#retry-letter')?.addEventListener('click', () => void render(r));
  }
}

async function run(action: string, note: string | null) {
  const res = await api(`/requests/${current!.id}/${action}`, { method: 'POST', body: note ? { note } : {} });
  toast(res.message);
  await load();
}

actions.addEventListener('click', async (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
  if (!button || !current) return;
  const action = current.actions.find((a) => a.name === button.dataset.action);
  if (!action) return;
  if (action.name === 'sign') {
    const ok = await confirmDialog({
      title: 'Tandatangani surat',
      message: `Nomor surat akan terbit dan tercatat di buku agenda. Setelah ditandatangani, isi surat tidak bisa diubah. Lanjutkan untuk ${current.tracking_code}?`,
      confirmText: 'Tandatangani',
      danger: false,
    });
    if (ok) await withLoading(button, () => run('sign', null).catch(showError));
    return;
  }
  if (action.name === 'review') {
    await withLoading(button, () => run('review', null).catch(showError));
    return;
  }
  pendingAction = action;
  $('#note-title')!.textContent = action.label;
  $('#note-help')!.textContent = NOTE_HELP[action.name] ?? '';
  $('#note-required')!.hidden = !action.note_required;
  $<HTMLTextAreaElement>('#note')!.value = '';
  noteModal.show();
});
noteModalEl.addEventListener('shown.bs.modal', () => $<HTMLTextAreaElement>('#note')!.focus());

noteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!pendingAction) return;
  const note = $<HTMLTextAreaElement>('#note')!.value.trim();
  await withLoading($<HTMLButtonElement>('#note-submit'), async () => {
    try {
      const res = await api(`/requests/${current!.id}/${pendingAction!.name}`, { method: 'POST', body: note ? { note } : {} });
      noteModal.hide();
      toast(res.message);
      await load();
    } catch (error) {
      showFormErrors(noteForm, error);
    }
  });
});

async function load() {
  if (!id) {
    setHtml(body, errorBox('Alamat halaman tidak lengkap.', new Error('Buka permohonan dari daftar.')));
    return;
  }
  try {
    await render((await api<{ data: RequestDetail }>(`/requests/${id}`)).data);
  } catch (error) {
    if ((error as { status?: number }).status === 404) {
      flashNext('Permohonan tidak ditemukan atau bukan milik Anda.');
      location.replace('/app/requests.html');
      return;
    }
    setHtml(body, errorBox('Permohonan gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

await load();
