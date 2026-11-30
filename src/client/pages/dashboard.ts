import { QUARTER_LABELS, type Quarter } from '../../shared/constants';
import { api } from '../lib/api';
import { $, formatDate, html, raw, setHtml } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { activityChip, barChart, chartTable, codeChip, errorBox, meter, number, pct, rupiahShort, simNote, stat, type Activity } from '../lib/ui';

const { user } = await mountApp('dashboard');
const body = $('#dash-body')!;

interface Dashboard {
  year: number; today: string;
  totals: { programs: number; activities: number; budget: number; realization: number; progress: number; belum_mulai: number; berjalan: number; selesai: number; terlambat: number; pending: number };
  by_unit: { unit: string; budget: number; realization: number; progress: number }[];
  by_program: { code: string; name: string; progress: number; budget: number }[];
  quarters: { quarter: Quarter; progress: number; realization: number; reported: number }[];
  late: Activity[];
  pending: { id: number; quarter: Quarter; physical_pct: number; submitted_at: string; activity_id: number; code: string; name: string; unit_name: string }[];
}

const short = (unit: string) => unit.replace('Badan Perencanaan Pembangunan Daerah', 'Bappeda').replace('Dinas ', '').replace(' dan Penataan Ruang', '').replace(' dan Ketahanan Pangan', '');

async function load() {
  try {
    const d = await api<Dashboard>('/dashboard');
    const t = d.totals;
    $('#dash-sub')!.textContent = user.role === 'opd'
      ? `${user.unit_name}: ${t.activities} kegiatan tahun ${d.year}. ${t.pending} laporan menunggu verifikasi Bappeda.`
      : `Tahun anggaran ${d.year} (simulasi) · ${t.pending} laporan menunggu verifikasi · ${t.terlambat} kegiatan terlambat.`;
    const realPct = t.budget ? (t.realization / t.budget) * 100 : 0;
    setHtml(
      body,
      html`<div class="row g-3 mb-3">
        ${stat('cash-stack', rupiahShort(t.realization), 'Realisasi (simulasi)', { hint: `${pct(realPct)} dari pagu ${rupiahShort(t.budget)}` })}
        ${stat('graph-up-arrow', pct(t.progress), 'Progres fisik', { hint: 'tertimbang pagu, terverifikasi' })}
        ${stat('list-check', number(t.activities), 'Kegiatan', { hint: `${t.berjalan} berjalan · ${t.selesai} selesai · ${t.belum_mulai} belum mulai` })}
        ${stat('exclamation-triangle', number(t.terlambat), 'Terlambat', { hint: 'lewat tanggal selesai, progres < 100%', accent: t.terlambat > 0, href: '/app/programs.html?status=terlambat' })}
        ${stat('inbox', number(t.pending), 'Menunggu verifikasi', { hint: user.role === 'opd' ? 'laporan unit Anda' : 'laporan triwulan', href: '/app/reports.html?status=diajukan' })}
      </div>
      <div class="row g-3 mb-3">
        <div class="col-xl-7"><div class="panel h-100"><div class="panel-body">
          <div class="d-flex justify-content-between align-items-center gap-2 mb-2"><h2 class="h5 mb-0">Pagu vs realisasi per perangkat daerah</h2>${simNote()}</div>
          <div class="chart-box"><canvas id="chart-unit" role="img" aria-label="Grafik pagu dan realisasi simulasi per perangkat daerah"></canvas></div>
          ${chartTable('Pagu dan realisasi per perangkat daerah', d.by_unit.map((u) => u.unit), [{ label: 'Pagu', data: d.by_unit.map((u) => u.budget) }, { label: 'Realisasi', data: d.by_unit.map((u) => u.realization) }])}
        </div></div></div>
        <div class="col-xl-5"><div class="panel h-100"><div class="panel-body">
          <h2 class="h5">Progres per program</h2>
          ${d.by_program.map(
            (p) => html`<div class="mb-3"><div class="d-flex justify-content-between gap-2 small mb-1"><span>${codeChip(p.code)} <span class="fw-bold ms-1">${p.name}</span></span><b>${pct(p.progress)}</b></div>${meter(p.progress, { label: p.name })}</div>`,
          )}
        </div></div></div>
      </div>
      <div class="panel mb-3"><div class="panel-body">
        <h2 class="h5 mb-3">Progres kumulatif per triwulan</h2>
        <div class="qstrip">${d.quarters.map(
          (q) => html`<div class="qcard"><div class="label-caps">${q.quarter}</div><div class="fw-bold mb-2">${QUARTER_LABELS[q.quarter]}</div>
            <div class="d-flex justify-content-between small"><span>Fisik</span><b>${pct(q.progress)}</b></div>${meter(q.progress, { label: q.quarter })}
            <div class="small text-muted mt-2">${q.reported} laporan terverifikasi · realisasi ${rupiahShort(q.realization)}</div></div>`,
        )}</div></div></div>
      <div class="row g-3">
        <div class="col-xl-6"><div class="panel h-100"><div class="panel-body">
          <h2 class="h5"><i class="bi bi-inbox me-1" aria-hidden="true"></i>Menunggu verifikasi Bappeda</h2>
          ${d.pending.length
            ? html`<div class="table-responsive"><table class="table table-hover table-stack"><thead><tr><th>Kegiatan</th><th>Triwulan</th><th>Fisik</th><th>Diajukan</th></tr></thead><tbody>
              ${d.pending.map((p) => html`<tr><td data-label="Kegiatan"><a class="cell-strong" href="/app/kegiatan.html?id=${p.activity_id}&tw=${p.quarter}">${p.name}</a><div class="small text-muted">${p.code} · ${short(p.unit_name)}</div></td>
                <td data-label="Triwulan">${p.quarter}</td><td data-label="Fisik">${pct(p.physical_pct)}</td><td data-label="Diajukan" class="small">${formatDate(p.submitted_at)}</td></tr>`)}
              </tbody></table></div>`
            : html`<div class="empty-state"><i class="bi bi-check2-all" aria-hidden="true"></i><div class="fw-bold text-body">Tidak ada laporan yang menunggu.</div></div>`}
        </div></div></div>
        <div class="col-xl-6"><div class="panel h-100"><div class="panel-body">
          <h2 class="h5"><i class="bi bi-exclamation-triangle me-1" aria-hidden="true"></i>Kegiatan terlambat</h2>
          ${d.late.length
            ? html`<div class="table-responsive"><table class="table table-hover table-stack"><thead><tr><th>Kegiatan</th><th>Selesai</th><th>Progres</th><th>Status</th></tr></thead><tbody>
              ${d.late.map((a) => html`<tr><td data-label="Kegiatan"><a class="cell-strong" href="/app/kegiatan.html?id=${a.id}">${a.name}</a><div class="small text-muted">${a.code} · ${a.location}</div></td>
                <td data-label="Selesai" class="small">${formatDate(a.end_date)}</td><td data-label="Progres" style="min-width:120px">${pct(a.progress)}${meter(a.progress, { gold: true, label: a.name })}</td><td data-label="Status">${activityChip(a.status)}</td></tr>`)}
              </tbody></table></div>`
            : html`<div class="empty-state"><i class="bi bi-check2-circle" aria-hidden="true"></i><div class="fw-bold text-body">Tidak ada kegiatan terlambat.</div></div>`}
        </div></div></div>
      </div>${raw('')}`,
    );
    await barChart($<HTMLCanvasElement>('#chart-unit')!, d.by_unit.map((u) => short(u.unit)), [
      { label: 'Pagu', data: d.by_unit.map((u) => u.budget) },
      { label: 'Realisasi', data: d.by_unit.map((u) => u.realization) },
    ], { money: true });
  } catch (error) {
    setHtml(body, errorBox('Dasbor gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

await load();
