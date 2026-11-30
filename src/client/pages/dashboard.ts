import type { RequestStatus } from '../../shared/constants';
import { api } from '../lib/api';
import { $, html, raw, setHtml } from '../lib/dom';
import { STAFF, mountApp } from '../lib/layout';
import { ago, barChart, chartTable, codeText, errorBox, number, statCard, typePill, type RequestRow } from '../lib/ui';

const { user } = await mountApp('dashboard', STAFF);
const body = $('#dash-body')!;

interface Dashboard {
  counts: Record<RequestStatus, number> & { total: number; selesai_bulan_ini: number; rata_jam: number; within_24h: number; finished_window: number };
  by_type: { code: string; label: string; total: number }[];
  by_month: { label: string; masuk: number; selesai: number }[];
  sign_queue: (RequestRow & { status_label: string })[];
  check_queue: (RequestRow & { status_label: string })[];
}

const queueTable = (rows: RequestRow[], empty: string, actionLabel: string) =>
  rows.length
    ? html`<div class="table-responsive"><table class="table table-hover table-stack"><thead><tr><th>Kode</th><th>Pemohon</th><th>Jenis</th><th>Menunggu</th><th class="text-end">Aksi</th></tr></thead>
      <tbody>${rows.map(
        (r) => html`<tr><td data-label="Kode">${codeText(r.tracking_code)}</td><td data-label="Pemohon"><span class="cell-strong">${r.applicant_name}</span>${r.status === 'diajukan' ? html`<div class="small text-muted">belum dibuka</div>` : raw('')}</td>
          <td data-label="Jenis">${typePill(r.letter_code, r.letter_name)}</td>
          <td data-label="Menunggu" class="small">${ago(r.status === 'menunggu_ttd' ? r.updated_at : r.submitted_at)}</td>
          <td class="text-end actions"><a class="btn btn-sm btn-primary" href="/app/request.html?id=${r.id}">${actionLabel}</a></td></tr>`,
      )}</tbody></table></div>`
    : html`<div class="empty-state"><i class="bi bi-check2-all" aria-hidden="true"></i><div class="fw-semibold text-body">${empty}</div></div>`;

async function load() {
  try {
    const d = await api<Dashboard>('/dashboard');
    const c = d.counts;
    const kades = user.role === 'kades';
    $('#dash-sub')!.textContent = kades
      ? `${number(c.menunggu_ttd)} surat menunggu tanda tangan Anda.`
      : `${number(c.diajukan + c.diperiksa)} permohonan perlu diperiksa, ${number(c.menunggu_ttd)} menunggu tanda tangan kepala desa.`;
    const pct = c.finished_window ? Math.round((c.within_24h / c.finished_window) * 100) : 0;
    const signQueue = html`<div class="card h-100"><div class="card-header"><i class="bi bi-pen" aria-hidden="true"></i>Menunggu tanda tangan kepala desa
        <span class="pill ms-auto">${number(c.menunggu_ttd)}</span></div>${queueTable(d.sign_queue, 'Tidak ada surat yang menunggu tanda tangan.', kades ? 'Tandatangani' : 'Lihat')}</div>`;
    const checkQueue = html`<div class="card h-100"><div class="card-header"><i class="bi bi-search" aria-hidden="true"></i>Antrean pemeriksaan
        <span class="pill ms-auto">${number(c.diajukan + c.diperiksa)}</span></div>${queueTable(d.check_queue, 'Semua permohonan sudah diperiksa.', kades ? 'Lihat' : 'Periksa')}</div>`;
    setHtml(
      body,
      html`<div class="row g-3 mb-3">
        ${statCard('inboxes', c.total, 'Semua permohonan', { href: '/app/requests.html', hint: 'sejak awal data demo' })}
        ${statCard('search', c.diajukan + c.diperiksa, 'Perlu diperiksa', { href: '/app/requests.html?status=diajukan', variant: kades ? undefined : 'accent', hint: `${number(c.perlu_perbaikan)} menunggu perbaikan warga` })}
        ${statCard('pen', c.menunggu_ttd, 'Menunggu tanda tangan', { href: '/app/requests.html?status=menunggu_ttd', variant: kades ? 'solid' : 'accent' })}
        ${statCard('check2-circle', c.selesai_bulan_ini, 'Selesai bulan ini', { href: '/app/register.html' })}
        ${statCard('stopwatch', `${number(c.rata_jam)} jam`, 'Rata-rata proses', { raw: true, hint: `${pct}% selesai ≤ 24 jam (6 bulan)` })}
      </div>
      <div class="row g-3 mb-3">
        <div class="col-xl-7"><div class="card h-100"><div class="card-header"><i class="bi bi-bar-chart" aria-hidden="true"></i>Permohonan per bulan</div>
          <div class="card-body"><div class="chart-box"><canvas id="chart-month" role="img" aria-label="Grafik permohonan masuk dan selesai per bulan, enam bulan terakhir"></canvas></div>
          ${chartTable('Permohonan per bulan', d.by_month.map((m) => m.label), [{ label: 'Masuk', data: d.by_month.map((m) => m.masuk) }, { label: 'Selesai', data: d.by_month.map((m) => m.selesai) }])}</div></div></div>
        <div class="col-xl-5"><div class="card h-100"><div class="card-header"><i class="bi bi-files" aria-hidden="true"></i>Per jenis surat</div><div class="card-body">
          ${d.by_type.map((t) => {
            const share = c.total ? Math.round((t.total / c.total) * 100) : 0;
            return html`<div class="mb-3"><div class="d-flex justify-content-between gap-2 small mb-1"><span>${typePill(t.code)} <span class="fw-semibold ms-1">${t.label}</span></span><span class="fw-semibold">${number(t.total)} <span class="text-muted">(${share}%)</span></span></div>
              <div class="meter" role="img" aria-label="${t.label}: ${share} persen"><span style="width:${share}%"></span></div></div>`;
          })}
        </div></div></div>
      </div>
      <div class="row g-3">${kades ? html`<div class="col-xl-6">${signQueue}</div><div class="col-xl-6">${checkQueue}</div>` : html`<div class="col-xl-6">${checkQueue}</div><div class="col-xl-6">${signQueue}</div>`}</div>
      ${raw('')}`,
    );
    await barChart($<HTMLCanvasElement>('#chart-month')!, d.by_month.map((m) => m.label), [
      { label: 'Masuk', data: d.by_month.map((m) => m.masuk) },
      { label: 'Selesai', data: d.by_month.map((m) => m.selesai) },
    ]);
  } catch (error) {
    setHtml(body, errorBox('Dasbor gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

await load();
