import { Modal } from 'bootstrap';
import { SCENARIO_LIMIT } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, clearFormErrors, confirmDialog, html, options, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { MANAGERS, mountApp } from '../lib/layout';
import { animate } from '../lib/motion';
import { codeChip, errorBox, meter, rupiah, rupiahShort, simNote, type Program } from '../lib/ui';

const { user } = await mountApp('simulator');
const manager = MANAGERS.includes(user.role);
interface Scenario { id: number; name: string; description: string | null; adjustments: Record<string, number>; author: string | null }
let programs: Program[] = [];
let scenarios: Scenario[] = [];
let adjust: Record<string, number> = {};
const select = $<HTMLSelectElement>('#scenario')!;
const modal = new Modal($('#scenario-modal')!);

function summary() {
  const base = programs.reduce((s, p) => s + p.budget, 0);
  const next = programs.reduce((s, p) => s + p.budget * (1 + (adjust[p.id] ?? 0) / 100), 0);
  const diff = next - base;
  const units = new Map<string, { base: number; next: number }>();
  for (const p of programs) {
    const u = units.get(p.unit_name) ?? { base: 0, next: 0 };
    u.base += p.budget;
    u.next += p.budget * (1 + (adjust[p.id] ?? 0) / 100);
    units.set(p.unit_name, u);
  }
  const max = Math.max(...[...units.values()].map((u) => Math.max(u.base, u.next)), 1);
  setHtml(
    $('#sim-summary'),
    html`<div class="d-flex justify-content-between align-items-center"><h2 class="h5 mb-0">Dampak skenario</h2>${simNote()}</div>
      <dl class="dl-grid my-3"><div><dt>Pagu dasar</dt><dd>${rupiahShort(base)}</dd></div><div><dt>Pagu skenario</dt><dd id="sim-next">${rupiahShort(next)}</dd></div>
        <div style="grid-column:1/-1"><dt>Selisih</dt><dd>${diff === 0 ? 'Tidak berubah' : `${diff > 0 ? '+' : '−'}${rupiah(Math.abs(Math.round(diff)))} (${((diff / base) * 100).toFixed(1).replace('.', ',')}%)`}</dd></div></dl>
      <h3 class="h6">Per perangkat daerah</h3>
      ${[...units.entries()].map(([name, u]) => html`<div class="mb-2"><div class="d-flex justify-content-between small"><span>${name}</span><b>${rupiahShort(u.next)}</b></div>
        ${meter((u.base / max) * 100, { label: `${name} pagu dasar` })}<div style="height:4px"></div>${meter((u.next / max) * 100, { gold: true, label: `${name} pagu skenario` })}</div>`)}
      <p class="small text-muted mt-3 mb-0">Batang teal: pagu dasar. Batang emas: pagu skenario. Simulasi tidak mengubah pagu kegiatan mana pun.</p>`,
  );
}

function sliders() {
  setHtml(
    $('#sliders'),
    html`${programs.map((p) => html`<div class="slider-row"><div><div>${codeChip(p.code)}</div><label class="fw-bold small mt-1" for="s-${p.id}">${p.name}</label><div class="small text-muted">${rupiahShort(p.budget)} · ${p.unit_name}</div></div>
      <input type="range" class="form-range" id="s-${p.id}" data-id="${p.id}" min="-${SCENARIO_LIMIT}" max="${SCENARIO_LIMIT}" step="5" value="${adjust[p.id] ?? 0}" aria-describedby="o-${p.id}" />
      <output id="o-${p.id}" for="s-${p.id}">${(adjust[p.id] ?? 0) > 0 ? '+' : ''}${adjust[p.id] ?? 0}%</output></div>`)}`,
  );
  for (const r of $$<HTMLInputElement>('#sliders input[type=range]')) {
    r.addEventListener('input', () => {
      adjust[r.dataset.id!] = Number(r.value);
      $(`#o-${r.dataset.id}`)!.textContent = `${Number(r.value) > 0 ? '+' : ''}${r.value}%`;
      summary();
      const n = $('#sim-next');
      if (n) animate(n, { scale: [1.08, 1] }, { type: 'spring', stiffness: 400, damping: 18 });
    });
  }
}

function fillScenarios(selectedId = '') {
  setHtml(select, html`<option value="">Tanpa skenario (pagu dasar)</option>${options(scenarios.map((s) => ({ value: s.id, label: s.name })), selectedId)}`);
  $('#delete-scenario')!.hidden = !manager || !select.value;
}

select.addEventListener('change', () => {
  const s = scenarios.find((x) => x.id === Number(select.value));
  adjust = s ? { ...s.adjustments } : {};
  $('#delete-scenario')!.hidden = !manager || !s;
  sliders();
  summary();
});
$('#reset-sliders')!.addEventListener('click', () => {
  adjust = {};
  sliders();
  summary();
});

if (manager) {
  $('#save-scenario')!.hidden = false;
  $('#save-scenario')!.addEventListener('click', () => {
    const f = $<HTMLFormElement>('#scenario-form')!;
    f.reset();
    clearFormErrors(f);
    const s = scenarios.find((x) => x.id === Number(select.value));
    if (s) {
      $<HTMLInputElement>('#s-name')!.value = s.name;
      $<HTMLTextAreaElement>('#s-desc')!.value = s.description ?? '';
    }
    modal.show();
  });
  $<HTMLFormElement>('#scenario-form')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget as HTMLFormElement;
    const s = scenarios.find((x) => x.id === Number(select.value) && x.name === $<HTMLInputElement>('#s-name')!.value.trim());
    await withLoading($<HTMLButtonElement>('#scenario-submit'), async () => {
      try {
        const body = { name: $<HTMLInputElement>('#s-name')!.value, description: $<HTMLTextAreaElement>('#s-desc')!.value, adjustments: Object.fromEntries(Object.entries(adjust).filter(([, v]) => v !== 0)) };
        const res = await api<{ message: string; data?: { id: number } }>(s ? `/scenarios/${s.id}` : '/scenarios', { method: s ? 'PUT' : 'POST', body });
        modal.hide();
        toast(res.message);
        await loadScenarios(String(s?.id ?? res.data?.id ?? ''));
      } catch (error) {
        showFormErrors(f, error);
      }
    });
  });
  $('#delete-scenario')!.addEventListener('click', async () => {
    const s = scenarios.find((x) => x.id === Number(select.value));
    if (!s || !(await confirmDialog({ title: 'Hapus skenario', message: `Skenario "${s.name}" akan dihapus. Pagu kegiatan tidak terpengaruh.` }))) return;
    try {
      toast((await api(`/scenarios/${s.id}`, { method: 'DELETE' })).message);
      adjust = {};
      await loadScenarios();
      sliders();
      summary();
    } catch (error) {
      showError(error);
    }
  });
}

async function loadScenarios(selectedId = '') {
  scenarios = (await api<{ data: Scenario[] }>('/scenarios')).data;
  fillScenarios(selectedId);
}

try {
  programs = (await api<{ data: Program[] }>('/programs')).data;
  await loadScenarios();
  sliders();
  summary();
} catch (error) {
  setHtml($('#sliders'), errorBox('Data simulasi gagal dimuat.', error));
}
