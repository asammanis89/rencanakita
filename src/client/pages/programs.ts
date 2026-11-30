import { Modal } from 'bootstrap';
import { ACTIVITY_STATUSES, ACTIVITY_STATUS_LABELS, REGION, type ActivityStatus } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, clearFormErrors, formatDate, formData, html, options, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { MANAGERS, mountApp } from '../lib/layout';
import { flipUpdate } from '../lib/motion';
import { activityChip, codeChip, errorBox, meter, pct, rupiahShort, simNote, type Activity, type Program } from '../lib/ui';

const { user } = await mountApp('programs');
const manager = MANAGERS.includes(user.role);
const params = new URLSearchParams(location.search);
const filters = $<HTMLFormElement>('#filters')!;
const list = $('#program-list')!;
let status: ActivityStatus | '' = (ACTIVITY_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as ActivityStatus) : '';
let programs: Program[] = [];
let activities: Activity[] = [];
let units: { id: number; code: string; name: string }[] = [];

async function loadMeta() {
  [programs, units] = await Promise.all([
    api<{ data: Program[] }>('/programs').then((r) => r.data),
    api<{ data: { id: number; code: string; name: string }[] }>('/units').then((r) => r.data),
  ]);
  setHtml($('#f-unit'), options(units.map((u) => ({ value: u.id, label: u.name })), '', 'Semua perangkat daerah'));
  setHtml($('#f-program'), options(programs.map((p) => ({ value: p.id, label: `${p.code} ${p.name}` })), params.get('program_id') ?? '', 'Semua program'));
}

function renderTabs() {
  const counts = Object.fromEntries(ACTIVITY_STATUSES.map((s) => [s, activities.filter((a) => a.status === s).length]));
  setHtml(
    $('#status-tabs'),
    html`<button type="button" data-status="" aria-pressed="${String(status === '')}">Semua<span class="n">${activities.length}</span></button>${ACTIVITY_STATUSES.map(
      (s) => html`<button type="button" data-status="${s}" aria-pressed="${String(status === s)}">${ACTIVITY_STATUS_LABELS[s]}<span class="n">${counts[s]}</span></button>`,
    )}`,
  );
}

function render(animate: boolean) {
  const rows = status ? activities.filter((a) => a.status === status) : activities;
  const groups = programs.map((p) => ({ p, rows: rows.filter((a) => a.program_id === p.id) })).filter((g) => g.rows.length);
  const update = () =>
    setHtml(
      list,
      groups.length
        ? html`${groups.map(
            ({ p, rows: g }) => html`<section class="panel mb-3" data-flip-id="g${p.id}" aria-labelledby="p${p.id}">
              <div class="panel-body">
                <div class="d-flex flex-wrap justify-content-between gap-2 align-items-start mb-2">
                  <div><div class="d-flex gap-2 align-items-center">${codeChip(p.code)}<span class="small text-muted">${p.unit_name}</span></div>
                    <h2 class="h5 mt-1 mb-1" id="p${p.id}">${p.name}</h2><p class="small text-muted mb-0" style="max-width:80ch">${p.description}</p></div>
                  <div class="text-end" style="min-width:200px"><div class="small">Pagu ${rupiahShort(p.budget)} ${simNote()}</div><div class="fw-bold">${pct(p.progress)} fisik</div>${meter(p.progress, { label: p.name })}</div>
                </div>
                <div class="table-responsive"><table class="table table-hover table-stack mb-0"><thead><tr><th>Kode</th><th>Kegiatan</th><th>Kecamatan</th><th>Jadwal</th><th>Pagu (simulasi)</th><th>Progres</th><th>Status</th></tr></thead><tbody>
                  ${g.map((a) => html`<tr><td data-label="Kode"><span class="mono small">${a.code}</span></td>
                    <td data-label="Kegiatan"><a class="cell-strong" href="/app/kegiatan.html?id=${a.id}">${a.name}</a><div class="small text-muted">${a.unit_name}</div></td>
                    <td data-label="Kecamatan">${a.location}</td><td data-label="Jadwal" class="small text-nowrap">${formatDate(a.start_date)} – ${formatDate(a.end_date)}</td>
                    <td data-label="Pagu">${rupiahShort(a.budget)}</td><td data-label="Progres" style="min-width:130px"><b>${pct(a.progress)}</b>${meter(a.progress, { gold: a.status === 'terlambat', label: a.name })}</td>
                    <td data-label="Status">${activityChip(a.status)}</td></tr>`)}
                </tbody></table></div>
              </div></section>`,
          )}`
        : html`<div class="panel"><div class="panel-body"><div class="empty-state"><i class="bi bi-search" aria-hidden="true"></i><div class="fw-bold text-body">Tidak ada kegiatan yang cocok.</div><div class="small">Ubah filter atau pilih status lain.</div></div></div></div>`,
    );
  if (animate) flipUpdate(list, update);
  else update();
}

async function load(animate = false) {
  try {
    const q = Object.fromEntries(new FormData(filters).entries()) as Record<string, string>;
    activities = (await api<{ data: Activity[] }>('/activities', { query: q })).data;
    renderTabs();
    render(animate);
  } catch (error) {
    setHtml(list, errorBox('Daftar kegiatan gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

$('#status-tabs')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-status]');
  if (!b) return;
  status = b.dataset.status as ActivityStatus | '';
  for (const x of $$('#status-tabs button')) x.setAttribute('aria-pressed', String(x === b));
  history.replaceState(null, '', status ? `?status=${status}` : location.pathname);
  render(true);
});
let timer: number | undefined;
filters.addEventListener('input', () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => void load(true), 300);
});
filters.addEventListener('submit', (e) => e.preventDefault());

// ---------------------------------------------------------------- managers: add programme / activity
if (manager) {
  const programModal = new Modal($('#program-modal')!);
  const activityModal = new Modal($('#activity-modal')!);
  const pForm = $<HTMLFormElement>('#program-form')!;
  const aForm = $<HTMLFormElement>('#activity-form')!;
  $('#add-program')!.hidden = false;
  $('#add-activity')!.hidden = false;
  $('#add-program')!.addEventListener('click', () => {
    pForm.reset();
    clearFormErrors(pForm);
    setHtml($('#p-unit'), options(units.map((u) => ({ value: u.id, label: u.name })), '', 'Pilih perangkat daerah'));
    $<HTMLInputElement>('#p-code')!.value = `P.${String(programs.length + 1).padStart(2, '0')}`;
    programModal.show();
  });
  $('#add-activity')!.addEventListener('click', () => {
    aForm.reset();
    clearFormErrors(aForm);
    setHtml($('#a-program'), options(programs.map((p) => ({ value: p.id, label: `${p.code} ${p.name}` })), '', 'Pilih program'));
    setHtml($('#a-unit'), options(units.map((u) => ({ value: u.id, label: u.code })), '', 'Pilih'));
    setHtml($('#a-location'), options(REGION.kecamatan.map((k) => ({ value: k, label: k })), '', 'Pilih kecamatan'));
    const y = new Date().getFullYear();
    $<HTMLInputElement>('#a-start')!.min = $<HTMLInputElement>('#a-end')!.min = `${y}-01-01`;
    $<HTMLInputElement>('#a-start')!.max = $<HTMLInputElement>('#a-end')!.max = `${y}-12-31`;
    activityModal.show();
  });
  $<HTMLSelectElement>('#a-program')!.addEventListener('change', (e) => {
    const p = programs.find((x) => x.id === Number((e.target as HTMLSelectElement).value));
    if (!p) return;
    $<HTMLSelectElement>('#a-unit')!.value = String(p.unit_id);
    const used = activities.filter((a) => a.program_id === p.id).length;
    $<HTMLInputElement>('#a-code')!.value = `${p.code}.${String(used + 1).padStart(2, '0')}`;
  });
  pForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await withLoading($<HTMLButtonElement>('#program-submit'), async () => {
      try {
        const res = await api('/programs', { method: 'POST', body: formData(pForm) });
        programModal.hide();
        toast(res.message);
        await loadMeta();
        await load(true);
      } catch (error) {
        showFormErrors(pForm, error);
      }
    });
  });
  aForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await withLoading($<HTMLButtonElement>('#activity-submit'), async () => {
      try {
        const res = await api<{ message: string; data: { id: number } }>('/activities', { method: 'POST', body: formData(aForm) });
        activityModal.hide();
        toast(res.message);
        location.href = `/app/kegiatan.html?id=${res.data.id}`;
      } catch (error) {
        showFormErrors(aForm, error);
      }
    });
  });
}

try {
  await loadMeta();
} catch (error) {
  showError(error);
}
await load();
