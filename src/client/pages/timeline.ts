import { ACTIVITY_STATUS_LABELS } from '../../shared/constants';
import { api } from '../lib/api';
import { $, formatDate, html, options, setHtml, showError } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { gsap, reduced } from '../lib/motion';
import { errorBox, pct, type Activity } from '../lib/ui';

const { user } = await mountApp('timeline');
const box = $('#gantt')!;
const unitSelect = $<HTMLSelectElement>('#f-unit')!;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

try {
  const units = (await api<{ data: { id: number; name: string }[] }>('/units')).data;
  setHtml(unitSelect, options(units.map((u) => ({ value: u.id, label: u.name })), '', 'Semua'));
  if (user.role === 'opd') (unitSelect.closest('div') as HTMLElement).hidden = true;
} catch (error) {
  showError(error);
}

/** Position of a date in the year, 0–100 %. */
const pos = (iso: string, year: number) => {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return Math.max(0, Math.min(100, ((Date.parse(`${iso}T00:00:00Z`) - start) / (end - start)) * 100));
};

async function load() {
  try {
    const res = await api<{ year: number; today: string; data: Activity[] }>('/timeline', { query: { unit_id: unitSelect.value } });
    const year = res.year;
    const groups = new Map<string, Activity[]>();
    for (const a of res.data) groups.set(`${a.program_code} · ${a.program_name}`, [...(groups.get(`${a.program_code} · ${a.program_name}`) ?? []), a]);
    const today = pos(res.today, year);
    setHtml(
      box,
      html`<div class="gantt-grid" role="table" aria-label="Linimasa kegiatan ${year}">
        <div class="gantt-row head" role="row"><div class="gantt-label" role="columnheader">Kegiatan</div><div class="gantt-months" role="columnheader">${MONTHS.map((m) => html`<span>${m}</span>`)}</div></div>
        ${[...groups.entries()].map(
          ([label, rows], gi) => { const first = gi === 0; return html`<div class="gantt-row group" role="row"><div class="gantt-label" role="cell">${label}</div><div role="cell"></div></div>
          ${rows.map((a, i) => {
            const left = pos(a.start_date, year);
            const width = Math.max(1.5, pos(a.end_date, year) - left);
            return html`<div class="gantt-row" role="row"><div class="gantt-label" role="cell"><a class="cell-strong" href="/app/kegiatan.html?id=${a.id}">${a.name}</a><div class="small">${a.code} · ${a.location}</div></div>
              <div class="gantt-track" role="cell"><span class="gantt-today ${first && i === 0 ? 'labelled' : ''}" style="left:${today}%" aria-hidden="true"></span>
                <a class="gantt-bar ${a.status}" href="/app/kegiatan.html?id=${a.id}" style="left:${left}%;width:${width}%;--p:${a.progress}%" title="${a.name}: ${formatDate(a.start_date)} – ${formatDate(a.end_date)}, ${pct(a.progress)}, ${ACTIVITY_STATUS_LABELS[a.status]}">
                  <i aria-hidden="true"></i><b>${pct(a.progress)}</b><span class="visually-hidden">${ACTIVITY_STATUS_LABELS[a.status]}, ${formatDate(a.start_date)} sampai ${formatDate(a.end_date)}</span></a></div></div>`;
          })}`; },
        )}
      </div>`,
    );
    if (!reduced()) gsap.from('.gantt-bar', { scaleX: 0, transformOrigin: 'left center', duration: 0.7, stagger: 0.015, ease: 'power3.out', clearProps: 'transform' });
  } catch (error) {
    setHtml(box, errorBox('Linimasa gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

unitSelect.addEventListener('change', () => void load());
await load();
