import { Modal } from 'bootstrap';
import { api } from '../lib/api';
import { $, clearFormErrors, fillForm, formData, html, raw, setHtml, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { errorBox, number, typePill, type LetterType } from '../lib/ui';

await mountApp('letter-types', ['admin']);

interface AdminType extends LetterType { body_template: string; is_active: number; requests: number; placeholders: string[] }

const box = $('#types')!;
const form = $<HTMLFormElement>('#type-form')!;
const modal = new Modal($('#type-modal')!);
let items: AdminType[] = [];
let editing: AdminType | null = null;

async function load() {
  try {
    items = (await api<{ data: AdminType[] }>('/letter-types')).data;
    setHtml(
      box,
      html`${items.map(
        (t) => html`<div class="col-md-6 col-xl-4"><article class="card h-100 ${t.is_active ? 'card-edge' : ''}"><div class="card-body d-flex flex-column gap-2">
          <div class="d-flex justify-content-between align-items-center gap-2">${typePill(t.code)}
            ${t.is_active ? html`<span class="pill st-selesai"><i class="bi bi-check2" aria-hidden="true"></i>Dibuka</span>` : html`<span class="pill"><i class="bi bi-pause-circle" aria-hidden="true"></i>Ditutup</span>`}</div>
          <h2 class="h5 mb-0">${t.name}</h2>
          <p class="small text-muted mb-0">${t.description}</p>
          <p class="small mb-0"><b>Syarat:</b> ${t.requirements}</p>
          <p class="small mb-0"><b>Isian khusus:</b> ${t.fields.length ? t.fields.map((f) => f.label).join(', ') : 'tidak ada'}</p>
          <div class="d-flex justify-content-between align-items-center mt-auto pt-2"><span class="small text-muted">${number(t.requests)} permohonan</span>
            <button type="button" class="btn btn-light btn-sm" data-edit="${t.id}"><i class="bi bi-pencil me-1" aria-hidden="true"></i>Ubah</button></div>
        </div></article></div>`,
      )}`,
    );
  } catch (error) {
    setHtml(box, html`<div class="col-12">${errorBox('Jenis surat gagal dimuat.', error)}</div>`);
    $('#retry')?.addEventListener('click', () => void load());
  }
}

box.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-edit]');
  if (!button) return;
  editing = items.find((t) => t.id === Number(button.dataset.edit)) ?? null;
  if (!editing) return;
  clearFormErrors(form);
  $('#type-title')!.textContent = `Ubah ${editing.code} · ${editing.name}`;
  fillForm(form, editing as unknown as Record<string, unknown>);
  setHtml($('#t-body-help'), html`Penanda yang bisa dipakai: ${editing.placeholders.map((p, i) => html`${i ? raw(', ') : raw('')}<code>{${p}}</code>`)}. Kalimat pembuka, data diri, dan penutup surat ditambahkan otomatis.`);
  modal.show();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!editing) return;
  await withLoading($<HTMLButtonElement>('#type-submit'), async () => {
    try {
      const res = await api(`/letter-types/${editing!.id}`, { method: 'PUT', body: formData(form) });
      modal.hide();
      toast(res.message);
      await load();
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});

await load();
