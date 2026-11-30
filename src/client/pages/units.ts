import { Modal } from 'bootstrap';
import { api } from '../lib/api';
import { $, clearFormErrors, confirmDialog, formData, html, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { errorBox } from '../lib/ui';

await mountApp('units', ['admin']);
interface Unit { id: number; code: string; name: string; activities: number; users: number }
let units: Unit[] = [];
let editing: Unit | null = null;
const modal = new Modal($('#unit-modal')!);
const form = $<HTMLFormElement>('#unit-form')!;

async function load() {
  try {
    units = (await api<{ data: Unit[] }>('/units')).data;
    setHtml(
      $('#rows'),
      html`${units.map((u) => html`<tr><td data-label="Kode"><span class="mono">${u.code}</span></td><td data-label="Nama" class="cell-strong">${u.name}</td>
        <td data-label="Kegiatan">${u.activities}</td><td data-label="Akun">${u.users}</td>
        <td class="text-end actions text-nowrap"><button class="btn btn-sm btn-light btn-icon" data-edit="${u.id}" aria-label="Ubah ${u.name}"><i class="bi bi-pencil" aria-hidden="true"></i></button>
          <button class="btn btn-sm btn-light btn-icon" data-del="${u.id}" aria-label="Hapus ${u.name}"><i class="bi bi-trash" aria-hidden="true"></i></button></td></tr>`)}`,
    );
  } catch (error) {
    setHtml($('#rows'), html`<tr><td colspan="5">${errorBox('Unit gagal dimuat.', error)}</td></tr>`);
  }
}

function open(u: Unit | null) {
  editing = u;
  form.reset();
  clearFormErrors(form);
  $('#unit-title')!.textContent = u ? `Ubah ${u.code}` : 'Tambah unit';
  if (u) {
    $<HTMLInputElement>('#u-code')!.value = u.code;
    $<HTMLInputElement>('#u-name')!.value = u.name;
  }
  modal.show();
}

$('#add')!.addEventListener('click', () => open(null));
$('#rows')!.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  const edit = t.closest<HTMLElement>('[data-edit]');
  if (edit) return open(units.find((u) => u.id === Number(edit.dataset.edit)) ?? null);
  const del = t.closest<HTMLButtonElement>('[data-del]');
  const u = units.find((x) => x.id === Number(del?.dataset.del));
  if (!del || !u || !(await confirmDialog({ title: 'Hapus unit', message: `Unit ${u.name} akan dihapus. Unit yang masih dipakai program, kegiatan, atau akun tidak bisa dihapus.` }))) return;
  await withLoading(del, async () => {
    try {
      toast((await api(`/units/${u.id}`, { method: 'DELETE' })).message);
      await load();
    } catch (error) {
      showError(error);
    }
  });
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  await withLoading($<HTMLButtonElement>('#unit-submit'), async () => {
    try {
      const res = await api(editing ? `/units/${editing.id}` : '/units', { method: editing ? 'PUT' : 'POST', body: formData(form) });
      modal.hide();
      toast(res.message);
      await load();
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});
await load();
