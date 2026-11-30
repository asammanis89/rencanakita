import { QUARTER_LABELS, type Quarter } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, html, raw, setHtml } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { KECAMATAN_CENTERS, KECAMATAN_PATHS, MAP_VIEWBOX } from '../lib/map-data';
import { animate, flipUpdate, gsap, inView, reduced, scrollToTarget, ScrollTrigger } from '../lib/motion';
import { codeChip, errorBox, meter, number, pct, rupiahShort, simNote, stat } from '../lib/ui';

await mountPublic();

interface Summary {
  year: number; programs: number; activities: number; units: number; budget: number; realization: number; progress: number;
  status: Record<'belum_mulai' | 'berjalan' | 'selesai' | 'terlambat', number>;
  quarters: { quarter: Quarter; progress: number; realization: number; reported: number }[];
  program_list: { id: number; code: string; name: string; unit: string; activities: number; budget: number; progress: number }[];
  kecamatan: { name: string; activities: number; budget: number; progress: number }[];
}

let data: Summary;
let unitFilter = '';
let query = '';

function programCards() {
  const q = query.toLowerCase();
  return data.program_list
    .filter((p) => (!unitFilter || p.unit === unitFilter) && (!q || `${p.name} ${p.unit} ${p.code}`.toLowerCase().includes(q)))
    .map(
      (p) => html`<div class="col-md-6 col-xl-3" data-flip-id="p${p.id}"><div class="stat h-100 flex-column" style="gap:.55rem">
        <div class="d-flex justify-content-between w-100 gap-2">${codeChip(p.code)}<span class="small fw-bold" style="color:var(--teal-ink)">${pct(p.progress)}</span></div>
        <div class="fw-bold" style="line-height:1.25">${p.name}</div>
        <div class="small text-muted">${p.unit} · ${p.activities} kegiatan</div>
        <div class="w-100">${meter(p.progress, { label: p.name })}</div>
        <div class="small d-flex justify-content-between w-100"><span>Pagu ${rupiahShort(p.budget)}</span>${simNote()}</div>
      </div></div>`,
    );
}

function renderPrograms(animate = true) {
  const grid = $('#program-grid')!;
  const cards = programCards();
  const update = () =>
    setHtml(grid, cards.length ? html`${cards}` : html`<div class="col-12"><div class="empty-state"><i class="bi bi-search" aria-hidden="true"></i><div class="fw-bold text-body">Tidak ada program yang cocok dengan "${query}".</div></div></div>`);
  if (animate) flipUpdate(grid, update);
  else update();
}

function renderFan() {
  const top = [...data.program_list].sort((a, b) => b.budget - a.budget).slice(0, 4);
  setHtml(
    $('#fan'),
    html`${top.map(
      (p) => html`<a class="fan-card" href="#program" data-q="${p.name.split(' ').slice(0, 2).join(' ')}">
        <div class="top">${codeChip(p.code)}<span class="small fw-bold" style="color:var(--teal-ink)">${pct(p.progress)} fisik</span></div>
        <h3>${p.name}</h3>${meter(p.progress, { label: p.name })}
        <div class="small mt-2 d-flex justify-content-between"><span>${rupiahShort(p.budget)}</span><span class="text-muted">${p.unit.replace('Dinas ', 'Dinas ')}</span></div></a>`,
    )}`,
  );
  // Cards straighten and lift on hover (GSAP keeps the CSS tilt as the resting state).
  if (!reduced() && matchMedia('(min-width: 992px)').matches) {
    for (const card of $$<HTMLElement>('.fan-card')) {
      const rest = getComputedStyle(card).transform;
      card.addEventListener('pointerenter', () => gsap.to(card, { rotation: 0, y: -14, scale: 1.03, duration: 0.35, ease: 'back.out(2)' }));
      card.addEventListener('pointerleave', () => gsap.to(card, { transform: rest, duration: 0.45, ease: 'power3.out' }));
    }
    gsap.from('.fan-card', { y: 80, opacity: 0, rotation: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', delay: 0.25, clearProps: 'opacity' });
  }
}

function renderFigures() {
  const s = data.status;
  setHtml(
    $('#figures'),
    html`${stat('diagram-3', number(data.programs), 'Program prioritas', { hint: `${data.units} perangkat daerah`, col: 'col-6 col-lg-3' })}
      ${stat('list-check', number(data.activities), 'Kegiatan', { hint: `${s.berjalan} berjalan · ${s.selesai} selesai · ${s.terlambat} terlambat`, col: 'col-6 col-lg-3' })}
      ${stat('cash-stack', rupiahShort(data.budget), 'Pagu (anggaran simulasi)', { hint: `realisasi ${rupiahShort(data.realization)}`, col: 'col-6 col-lg-3' })}
      ${stat('graph-up-arrow', pct(data.progress), 'Progres fisik terverifikasi', { hint: 'tertimbang pagu', accent: true, col: 'col-6 col-lg-3' })}`,
  );
}

function renderQuarters() {
  const nowQ = `TW${Math.floor(new Date().getMonth() / 3) + 1}`;
  setHtml(
    $('#quarters'),
    html`${data.quarters.map(
      (q) => html`<div class="qcard ${q.quarter === nowQ ? 'now' : ''}">${q.quarter === nowQ ? html`<span class="tag">Berjalan</span>` : raw('')}
        <div class="label-caps">${q.quarter}</div><div class="fw-bold mb-2">${QUARTER_LABELS[q.quarter]}</div>
        <div class="d-flex justify-content-between small"><span>Progres kumulatif</span><b>${pct(q.progress)}</b></div>${meter(q.progress, { label: q.quarter })}
        <div class="d-flex justify-content-between small mt-2"><span>Realisasi ${simNote()}</span><b>${rupiahShort(q.realization)}</b></div>
        <div class="small text-muted mt-1">${q.reported} laporan terverifikasi di triwulan ini</div></div>`,
    )}`,
  );
  // Pinned section: the line fills from TW1 to TW4 while the reader scrolls past it.
  const fill = $('#qline-fill')!;
  const last = data.quarters.filter((q) => q.reported > 0).length;
  const target = `${Math.max(8, (last / 4) * 100)}%`;
  if (reduced()) {
    fill.style.width = target;
    return;
  }
  const wide = matchMedia('(min-width: 992px)').matches;
  gsap.fromTo(fill, { width: '0%' }, {
    width: target,
    ease: 'none',
    scrollTrigger: { trigger: '.pin-quarters', start: wide ? 'top 18%' : 'top 75%', end: wide ? '+=500' : 'bottom 60%', pin: wide, scrub: 0.6 },
  });
  gsap.from('.qcard', { y: 40, opacity: 0, stagger: 0.12, ease: 'power2.out', scrollTrigger: { trigger: '.pin-quarters', start: wide ? 'top 18%' : 'top 80%', end: wide ? '+=400' : 'top 40%', scrub: 0.6 } });
  ScrollTrigger.refresh();
}

function mapSide(i: number) {
  const k = data.kecamatan[i]!;
  setHtml(
    $('#map-side'),
    html`<span class="kicker"><i class="bi bi-geo-alt" aria-hidden="true"></i>Kecamatan</span>
      <h3 class="h4 mt-1">${k.name}</h3>
      <dl class="dl-grid mt-3">
        <div><dt>Kegiatan</dt><dd>${number(k.activities)}</dd></div>
        <div><dt>Pagu ${simNote()}</dt><dd>${rupiahShort(k.budget)}</dd></div>
        <div style="grid-column:1/-1"><dt>Progres fisik terverifikasi</dt><dd>${pct(k.progress)}</dd><div class="mt-1">${meter(k.progress, { label: k.name })}</div></div>
      </dl>
      <p class="small text-muted mt-3 mb-0">Angka dihitung dari kegiatan yang berlokasi di kecamatan ini. Nama dan batas kecamatan fiktif.</p>`,
  );
  for (const [j, el] of $$('.kmap path').entries()) el.classList.toggle('sel', j === i);
}

function renderMap() {
  const max = Math.max(1, ...data.kecamatan.map((k) => k.activities));
  const shade = (n: number) => (n === 0 ? 'var(--raised)' : `color-mix(in srgb, var(--teal) ${Math.round(35 + (n / max) * 65)}%, var(--surface))`);
  setHtml(
    $('#map'),
    html`<svg class="kmap" viewBox="${MAP_VIEWBOX}" role="group" aria-label="Peta 12 kecamatan fiktif Kabupaten Contoh">
      ${KECAMATAN_PATHS.map((d, i) => {
        const k = data.kecamatan[i]!;
        return html`<path d="${d}" style="fill:${shade(k.activities)}" tabindex="0" role="button" data-i="${i}" aria-label="${k.name}: ${k.activities} kegiatan"></path>`;
      })}
      ${KECAMATAN_CENTERS.map(([x, y], i) => html`<text x="${x}" y="${y}" text-anchor="middle" class="${data.kecamatan[i]!.activities === 0 ? 'dark' : ''}">${data.kecamatan[i]!.name}</text>`)}
    </svg>`,
  );
  setHtml($('#map-legend'), html`<span><i style="background:${shade(1)}"></i>sedikit kegiatan</span><span><i style="background:${shade(max)}"></i>banyak kegiatan</span><span><i style="background:var(--gold)"></i>terpilih</span>`);
  const svg = $<SVGSVGElement>('#map svg')! as unknown as HTMLElement;
  svg.addEventListener('click', (e) => {
    const p = (e.target as Element).closest('path');
    if (p) mapSide(Number((p as SVGElement).dataset.i));
  });
  svg.addEventListener('keydown', (e) => {
    const p = (e.target as Element).closest('path');
    if (p && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      mapSide(Number((p as SVGElement).dataset.i));
    }
  });
  const busiest = data.kecamatan.reduce((best, k, i, arr) => (k.activities > arr[best]!.activities ? i : best), 0);
  mapSide(busiest);
  // Motion: the whole map rises in once it scrolls into view (paths themselves are not animated).
  if (!reduced()) {
    svg.style.opacity = '0';
    inView(svg, () => {
      animate(svg, { opacity: [0, 1], scale: [0.96, 1] }, { type: 'spring', bounce: 0.2, duration: 0.9 });
    });
  }
}

function renderUnitFilter() {
  const units = [...new Set(data.program_list.map((p) => p.unit))].sort();
  setHtml(
    $('#unit-filter'),
    html`<button type="button" data-unit="" aria-pressed="true">Semua<span class="n">${data.programs}</span></button>${units.map(
      (u) => html`<button type="button" data-unit="${u}" aria-pressed="false">${u.replace('Badan Perencanaan Pembangunan Daerah', 'Bappeda').replace('Dinas ', '')}<span class="n">${data.program_list.filter((p) => p.unit === u).length}</span></button>`,
    )}`,
  );
  $('#unit-filter')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-unit]');
    if (!b) return;
    unitFilter = b.dataset.unit ?? '';
    for (const x of $$('#unit-filter button')) x.setAttribute('aria-pressed', String(x === b));
    renderPrograms();
  });
}

function search(q: string) {
  query = q.trim();
  unitFilter = '';
  for (const x of $$('#unit-filter button')) x.setAttribute('aria-pressed', String(x.dataset.unit === ''));
  renderPrograms();
  scrollToTarget('#program');
}

$('#hero-search')!.addEventListener('submit', (e) => {
  e.preventDefault();
  search($<HTMLInputElement>('#hero-q')!.value);
});
document.addEventListener('click', (e) => {
  const tag = (e.target as HTMLElement).closest<HTMLElement>('[data-q]');
  if (!tag) return;
  e.preventDefault();
  $<HTMLInputElement>('#hero-q')!.value = tag.dataset.q!;
  search(tag.dataset.q!);
});

async function load() {
  try {
    data = (await api<{ data: Summary }>('/public/summary')).data;
    renderFigures();
    renderFan();
    renderUnitFilter();
    renderPrograms(false);
    renderMap();
    renderQuarters();
  } catch (error) {
    setHtml($('#figures'), html`<div class="col-12">${errorBox('Ringkasan gagal dimuat.', error)}</div>`);
    $('#retry')?.addEventListener('click', () => void load());
  }
}

await load();
