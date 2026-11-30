import { Modal } from 'bootstrap';
import { EDITABLE_REPORT, QUARTERS, QUARTER_LABELS, REPORT_STATUS_LABELS, quarterStart, type Quarter, type ReportStatus } from '../../shared/constants';
import { api } from '../lib/api';
import { $, $$, clearFormErrors, confirmDialog, formatBytes, formatDate, formatDateTime, formData, html, raw, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { flashNext, mountApp, pageId } from '../lib/layout';
import { activityChip, checkFile, codeChip, downloadFile, errorBox, invalid, meter, number, pct, reportChip, rupiah, rupiahShort, simNote, type Activity } from '../lib/ui';

await mountApp('programs');
const id = pageId();
const detail = $('#detail')!;
const indicatorModal = new Modal($('#indicator-modal')!);
const returnModal = new Modal($('#return-modal')!);

interface Indicator { id: number; name: string; unit_label: string; baseline: number; target: number; polarity: 'naik' | 'turun'; latest: number | null }
interface QuarterSlot { quarter: Quarter; id?: number; status: ReportStatus | null; physical_pct?: number; realization?: number; files?: number; return_note?: string | null }
interface ActivityDetail extends Activity { indicators: Indicator[]; reports: QuarterSlot[]; can_report: boolean; can_manage: boolean }
interface ReportDetail {
  id: number; quarter: Quarter; physical_pct: number; realization: number; narrative: string; obstacles: string | null; status: ReportStatus; return_note: string | null;
  values: { indicator_id: number; name: string; unit_label: string; target: number; value: number | null }[];
  files: { id: number; original_name: string; mime_type: string; size_bytes: number; created_at: string }[];
  events: { actor_name: string | null; from_status: ReportStatus | null; to_status: ReportStatus; note: string | null; created_at: string }[];
  can_edit: boolean; can_verify: boolean;
}

let a: ActivityDetail;
const today = new Date().toISOString().slice(0, 10);
let selected: Quarter = (QUARTERS as readonly string[]).includes(new URLSearchParams(location.search).get('tw') ?? '') ? (new URLSearchParams(location.search).get('tw') as Quarter) : (`TW${Math.floor(new Date().getMonth() / 3) + 1}` as Quarter);

const capaian = (ind: Indicator, value: number | null) => {
  if (value == null) return null;
  const span = ind.target - ind.baseline;
  if (span === 0) return 100;
  return Math.max(0, Math.min(150, ((value - ind.baseline) / span) * 100));
};

function header() {
  document.title = `${a.code} · RencanaKita`;
  $('#act-title')!.textContent = a.name;
  $('#crumb')!.textContent = a.code;
  setHtml($('#act-sub'), html`${codeChip(a.code)} ${activityChip(a.status)} <span class="ms-1">${a.program_code} ${a.program_name}</span>`);
  setHtml($('#actions'), a.can_manage ? html`<button class="btn btn-light" id="add-indicator"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Indikator</button>` : html``);
  $('#add-indicator')?.addEventListener('click', () => openIndicator(null));
}

function render() {
  header();
  setHtml(
    detail,
    html`<div class="row g-3 mb-3">
      <div class="col-xl-8"><div class="panel h-100"><div class="panel-body">
        <dl class="dl-grid">
          <div><dt>Perangkat daerah</dt><dd>${a.unit_name}</dd></div>
          <div><dt>Kecamatan</dt><dd>${a.location}</dd></div>
          <div><dt>Jadwal</dt><dd>${formatDate(a.start_date)} – ${formatDate(a.end_date)}</dd></div>
          <div><dt>Pagu ${simNote()}</dt><dd>${rupiah(a.budget)}</dd></div>
          <div><dt>Realisasi terverifikasi</dt><dd>${rupiah(a.realization)} <span class="small text-muted">(${pct(a.budget ? (a.realization / a.budget) * 100 : 0)})</span></dd></div>
          <div><dt>Progres fisik terverifikasi</dt><dd>${pct(a.progress)}${a.verified_quarter ? html` <span class="small text-muted">s.d. ${a.verified_quarter}</span>` : raw('')}</dd></div>
        </dl>
        <div class="mt-3">${meter(a.progress, { gold: a.status === 'terlambat', label: 'Progres fisik' })}</div>
      </div></div></div>
      <div class="col-xl-4"><div class="panel h-100"><div class="panel-body">
        <h2 class="h6">Indikator kinerja</h2>
        ${a.indicators.length
          ? html`${a.indicators.map((ind) => {
              const c = capaian(ind, ind.latest);
              return html`<div class="mb-3"><div class="d-flex justify-content-between gap-2"><span class="fw-bold small">${ind.name}</span>
                ${a.can_manage ? html`<span class="text-nowrap"><button class="btn btn-sm btn-light btn-icon" data-edit-ind="${ind.id}" aria-label="Ubah ${ind.name}"><i class="bi bi-pencil" aria-hidden="true"></i></button><button class="btn btn-sm btn-light btn-icon ms-1" data-del-ind="${ind.id}" aria-label="Hapus ${ind.name}"><i class="bi bi-trash" aria-hidden="true"></i></button></span>` : raw('')}</div>
                <div class="small text-muted">Baseline ${number(ind.baseline, 1)} → target ${number(ind.target, 1)} ${ind.unit_label}${ind.polarity === 'turun' ? ' (makin kecil makin baik)' : ''}</div>
                <div class="small">Capaian terverifikasi: <b>${ind.latest == null ? '—' : `${number(ind.latest, 1)} ${ind.unit_label}`}</b>${c == null ? raw('') : html` · ${pct(c)}`}</div>
                ${c == null ? raw('') : meter(Math.min(100, c), { label: ind.name })}</div>`;
            })}`
          : html`<p class="small text-muted mb-0">Belum ada indikator.</p>`}
      </div></div></div>
    </div>
    <div class="panel"><div class="panel-body">
      <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3"><div><span class="kicker"><i class="bi bi-clipboard-check" aria-hidden="true"></i>Laporan progres</span><h2 class="h5 mt-1 mb-0">Laporan per triwulan</h2></div>
        <span class="small text-muted">Progres dan realisasi bersifat kumulatif sejak awal tahun.</span></div>
      <div class="quarters mb-3" role="group" aria-label="Pilih triwulan">${a.reports.map((r) => {
        const future = quarterStart(a.year, r.quarter) > today;
        return html`<button type="button" class="qbtn" data-q="${r.quarter}" aria-pressed="${String(r.quarter === selected)}" ${future && !r.status ? raw('disabled') : ''}>
          <div class="q">${r.quarter}</div><div class="small text-muted">${QUARTER_LABELS[r.quarter]}</div>
          <div class="mt-1">${r.status ? reportChip(r.status) : html`<span class="small text-muted">${future ? 'Belum dimulai' : 'Belum ada laporan'}</span>`}</div>
          ${r.status ? html`<div class="small mt-1">${pct(r.physical_pct)} · ${rupiahShort(r.realization ?? 0)}</div>` : raw('')}</button>`;
      })}</div>
      <div id="report-box" aria-live="polite"></div>
    </div></div>`,
  );
  for (const b of $$<HTMLButtonElement>('.qbtn')) {
    b.addEventListener('click', () => {
      selected = b.dataset.q as Quarter;
      for (const x of $$('.qbtn')) x.setAttribute('aria-pressed', String(x === b));
      history.replaceState(null, '', `?id=${a.id}&tw=${selected}`);
      void showReport();
    });
  }
  for (const b of $$<HTMLButtonElement>('[data-edit-ind]')) b.addEventListener('click', () => openIndicator(a.indicators.find((i) => i.id === Number(b.dataset.editInd)) ?? null));
  for (const b of $$<HTMLButtonElement>('[data-del-ind]')) {
    b.addEventListener('click', async () => {
      const ind = a.indicators.find((i) => i.id === Number(b.dataset.delInd));
      if (!ind || !(await confirmDialog({ title: 'Hapus indikator', message: `Indikator "${ind.name}" dan capaian yang pernah dilaporkan akan dihapus.` }))) return;
      try {
        toast((await api(`/indicators/${ind.id}`, { method: 'DELETE' })).message);
        await load();
      } catch (error) {
        showError(error);
      }
    });
  }
  void showReport();
}

function editor(slot: QuarterSlot, r: ReportDetail | null) {
  const prev = a.reports.filter((x) => x.status === 'diverifikasi' && x.quarter < slot.quarter);
  const minPct = Math.max(0, ...prev.map((x) => x.physical_pct ?? 0));
  const minReal = Math.max(0, ...prev.map((x) => x.realization ?? 0));
  const value = (indId: number) => r?.values.find((v) => v.indicator_id === indId)?.value ?? '';
  return html`<form id="report-form" novalidate>
    ${r?.status === 'dikembalikan' && r.return_note ? html`<div class="inline-error mb-3" role="note"><b>Dikembalikan Bappeda:</b> ${r.return_note}</div>` : raw('')}
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label" for="physical_pct">Progres fisik kumulatif (%) <span class="req">*</span></label>
        <input type="number" class="form-control" id="physical_pct" name="physical_pct" min="${minPct}" max="100" step="0.1" value="${r?.physical_pct ?? minPct}" required aria-describedby="pct-help" />
        <div class="form-text" id="pct-help">Tidak boleh turun dari ${pct(minPct)} (triwulan terverifikasi sebelumnya).</div></div>
      <div class="col-md-6"><label class="form-label" for="realization">Realisasi kumulatif (Rp, simulasi) <span class="req">*</span></label>
        <input type="number" class="form-control" id="realization" name="realization" min="${minReal}" max="${a.budget}" step="1000" value="${r?.realization ?? minReal}" required aria-describedby="real-help" />
        <div class="form-text" id="real-help">Antara ${rupiah(minReal)} dan pagu ${rupiah(a.budget)}.</div></div>
      ${a.indicators.map((ind) => html`<div class="col-md-6"><label class="form-label" for="v-${ind.id}">${ind.name} (${ind.unit_label})</label>
        <input type="number" class="form-control" id="v-${ind.id}" name="values.${ind.id}" min="0" step="any" value="${value(ind.id)}" aria-describedby="vh-${ind.id}" />
        <div class="form-text" id="vh-${ind.id}">Target ${number(ind.target, 1)} ${ind.unit_label}.</div></div>`)}
      <div class="col-12"><label class="form-label" for="narrative">Uraian pelaksanaan <span class="req">*</span></label>
        <textarea class="form-control" id="narrative" name="narrative" rows="4" maxlength="2000" required>${r?.narrative ?? ''}</textarea></div>
      <div class="col-12"><label class="form-label" for="obstacles">Kendala dan tindak lanjut</label>
        <textarea class="form-control" id="obstacles" name="obstacles" rows="2" maxlength="1000">${r?.obstacles ?? ''}</textarea></div>
    </div>
    <div class="d-flex flex-wrap gap-2 justify-content-end mt-3">
      <button type="submit" class="btn btn-light" id="save-report"><i class="bi bi-save me-1" aria-hidden="true"></i>Simpan draf</button>
      ${r ? html`<button type="button" class="btn btn-primary" id="submit-report"><i class="bi bi-send me-1" aria-hidden="true"></i>Ajukan ke Bappeda</button>` : raw('')}
    </div>
  </form>
  ${r ? files(r, true) : html`<p class="small text-muted mt-3 mb-0">Simpan draf dulu untuk mengunggah bukti.</p>`}`;
}

function files(r: ReportDetail, editable: boolean) {
  return html`<div class="mt-4"><h3 class="h6">Bukti kegiatan <span class="text-muted fw-normal small">(PDF/JPG/PNG ≤ 2 MB, maks. 3)</span></h3>
    <ul class="list-unstyled mb-2" data-auto-animate>${r.files.map((f) => html`<li class="d-flex align-items-center gap-2 py-1 border-bottom">
      <i class="bi bi-file-earmark-${f.mime_type === 'application/pdf' ? 'pdf' : 'image'}" aria-hidden="true"></i><span class="flex-grow-1 small">${f.original_name} <span class="text-muted">· ${formatBytes(f.size_bytes)}</span></span>
      <button type="button" class="btn btn-sm btn-light" data-dl="${f.id}" data-name="${f.original_name}"><i class="bi bi-download" aria-hidden="true"></i><span class="visually-hidden">Unduh ${f.original_name}</span></button>
      ${editable ? html`<button type="button" class="btn btn-sm btn-light" data-rm="${f.id}"><i class="bi bi-trash" aria-hidden="true"></i><span class="visually-hidden">Hapus ${f.original_name}</span></button>` : raw('')}</li>`)}</ul>
    ${r.files.length ? raw('') : html`<p class="small text-muted">Belum ada bukti.</p>`}
    ${editable && r.files.length < 3 ? html`<div class="d-flex gap-2 align-items-start"><div class="flex-grow-1"><label class="visually-hidden" for="evidence">Pilih berkas bukti</label><input class="form-control" type="file" id="evidence" name="file" accept="application/pdf,image/jpeg,image/png" /></div>
      <button type="button" class="btn btn-light" id="upload"><i class="bi bi-upload me-1" aria-hidden="true"></i>Unggah</button></div>` : raw('')}</div>`;
}

function readOnly(r: ReportDetail) {
  return html`<div class="row g-3">
    <div class="col-lg-7">
      <div class="d-flex flex-wrap gap-2 align-items-center mb-2">${reportChip(r.status)}<span class="small text-muted">${QUARTER_LABELS[r.quarter]}</span></div>
      <dl class="dl-grid mb-3"><div><dt>Progres fisik kumulatif</dt><dd>${pct(r.physical_pct)}</dd></div><div><dt>Realisasi kumulatif ${simNote()}</dt><dd>${rupiah(r.realization)}</dd></div>
        ${r.values.map((v) => html`<div><dt>${v.name}</dt><dd>${v.value == null ? '—' : `${number(v.value, 1)} ${v.unit_label}`} <span class="small text-muted">/ ${number(v.target, 1)}</span></dd></div>`)}</dl>
      <h3 class="h6">Uraian pelaksanaan</h3><p>${r.narrative}</p>
      ${r.obstacles ? html`<h3 class="h6">Kendala</h3><p>${r.obstacles}</p>` : raw('')}
      ${r.can_verify ? html`<div class="d-flex flex-wrap gap-2 mt-3"><button type="button" class="btn btn-primary" id="verify"><i class="bi bi-patch-check me-1" aria-hidden="true"></i>Verifikasi</button>
        <button type="button" class="btn btn-light" id="return"><i class="bi bi-arrow-return-left me-1" aria-hidden="true"></i>Kembalikan dengan catatan</button></div>` : raw('')}
      ${files(r, false)}
    </div>
    <div class="col-lg-5"><h3 class="h6">Riwayat</h3><ol class="timeline">${r.events.map((e) => html`<li><span class="dot" aria-hidden="true"></span>
      <div class="fw-bold">${REPORT_STATUS_LABELS[e.to_status]}</div><div class="when">${e.actor_name ?? 'Sistem'} · ${formatDateTime(e.created_at)}</div>${e.note ? html`<div class="note">${e.note}</div>` : raw('')}</li>`)}</ol></div>
  </div>`;
}

async function showReport() {
  const box = $('#report-box')!;
  const slot = a.reports.find((r) => r.quarter === selected)!;
  try {
    const r = slot.id ? (await api<{ data: ReportDetail }>(`/reports/${slot.id}`)).data : null;
    const canWrite = a.can_report && (!r || EDITABLE_REPORT.includes(r.status)) && quarterStart(a.year, selected) <= today;
    if (canWrite) setHtml(box, editor(slot, r));
    else if (r) setHtml(box, readOnly(r));
    else setHtml(box, html`<div class="empty-state"><i class="bi bi-clipboard" aria-hidden="true"></i><div class="fw-bold text-body">Belum ada laporan ${selected}.</div>
      <div class="small">${a.can_report ? 'Triwulan ini belum dimulai.' : 'Laporan diisi oleh staf perangkat daerah penanggung jawab kegiatan.'}</div></div>`);
    wireReport(r);
  } catch (error) {
    setHtml(box, errorBox('Laporan gagal dimuat.', error, 'retry-report'));
    $('#retry-report')?.addEventListener('click', () => void showReport());
  }
}

function wireReport(r: ReportDetail | null) {
  const form = $<HTMLFormElement>('#report-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await withLoading($<HTMLButtonElement>('#save-report'), async () => {
      try {
        const raw = formData(form);
        const values: Record<string, number> = {};
        for (const [k, v] of Object.entries(raw)) if (k.startsWith('values.') && v !== '') values[k.slice(7)] = Number(v);
        const res = await api(`/reports/activity/${a.id}/${selected}`, { method: 'PUT', body: { physical_pct: raw.physical_pct, realization: raw.realization, narrative: raw.narrative, obstacles: raw.obstacles, values } });
        toast(res.message);
        await load();
      } catch (error) {
        showFormErrors(form, error);
      }
    });
  });
  $('#submit-report')?.addEventListener('click', async (e) => {
    if (!(await confirmDialog({ title: 'Ajukan laporan', message: `Laporan ${selected} akan dikirim ke Bappeda dan tidak bisa diubah sampai diverifikasi atau dikembalikan. Pastikan draf terakhir sudah disimpan.`, confirmText: 'Ajukan', danger: false }))) return;
    await withLoading(e.currentTarget as HTMLButtonElement, async () => {
      try {
        toast((await api(`/reports/${r!.id}/submit`, { method: 'POST' })).message);
        await load();
      } catch (error) {
        showError(error);
      }
    });
  });
  $('#verify')?.addEventListener('click', async (e) => {
    await withLoading(e.currentTarget as HTMLButtonElement, async () => {
      try {
        toast((await api(`/reports/${r!.id}/verify`, { method: 'POST' })).message);
        await load();
      } catch (error) {
        showError(error);
      }
    });
  });
  $('#return')?.addEventListener('click', () => {
    $<HTMLTextAreaElement>('#note')!.value = '';
    clearFormErrors($<HTMLFormElement>('#return-form')!);
    returnModal.show();
  });
  $('#upload')?.addEventListener('click', async (e) => {
    const input = $<HTMLInputElement>('#evidence')!;
    const file = input.files?.[0];
    const problem = file ? checkFile(file) : 'Pilih berkas terlebih dahulu.';
    if (problem) return showError(invalid('file', problem));
    await withLoading(e.currentTarget as HTMLButtonElement, async () => {
      try {
        const body = new FormData();
        body.set('file', file!);
        toast((await api(`/reports/${r!.id}/files`, { method: 'POST', body })).message);
        await load();
      } catch (error) {
        showError(error);
      }
    });
  });
  for (const b of $$<HTMLButtonElement>('[data-dl]')) b.addEventListener('click', () => withLoading(b, () => downloadFile(`/api/reports/files/${b.dataset.dl}`, b.dataset.name ?? 'bukti').catch(showError)));
  for (const b of $$<HTMLButtonElement>('[data-rm]')) {
    b.addEventListener('click', async () => {
      try {
        toast((await api(`/reports/files/${b.dataset.rm}`, { method: 'DELETE' })).message);
        await load();
      } catch (error) {
        showError(error);
      }
    });
  }
  const current = r;
  $<HTMLFormElement>('#return-form')!.onsubmit = async (e) => {
    e.preventDefault();
    const rf = $<HTMLFormElement>('#return-form')!;
    await withLoading($<HTMLButtonElement>('#return-submit'), async () => {
      try {
        toast((await api(`/reports/${current!.id}/return`, { method: 'POST', body: { note: $<HTMLTextAreaElement>('#note')!.value } })).message);
        returnModal.hide();
        await load();
      } catch (error) {
        showFormErrors(rf, error);
      }
    });
  };
}

// ---------------------------------------------------------------- indicators (managers)
let editingInd: Indicator | null = null;
function openIndicator(ind: Indicator | null) {
  editingInd = ind;
  const f = $<HTMLFormElement>('#indicator-form')!;
  f.reset();
  clearFormErrors(f);
  $('#indicator-title')!.textContent = ind ? 'Ubah indikator' : 'Tambah indikator';
  if (ind) {
    $<HTMLInputElement>('#i-name')!.value = ind.name;
    $<HTMLInputElement>('#i-unit')!.value = ind.unit_label;
    $<HTMLInputElement>('#i-baseline')!.value = String(ind.baseline);
    $<HTMLInputElement>('#i-target')!.value = String(ind.target);
    $<HTMLSelectElement>('#i-polarity')!.value = ind.polarity;
  }
  indicatorModal.show();
}
$<HTMLFormElement>('#indicator-form')!.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  await withLoading($<HTMLButtonElement>('#indicator-submit'), async () => {
    try {
      const res = await api(editingInd ? `/indicators/${editingInd.id}` : `/activities/${a.id}/indicators`, { method: editingInd ? 'PUT' : 'POST', body: formData(f) });
      indicatorModal.hide();
      toast(res.message);
      await load();
    } catch (error) {
      showFormErrors(f, error);
    }
  });
});

async function load() {
  if (!id) {
    setHtml(detail, errorBox('Alamat halaman tidak lengkap.', new Error('Buka kegiatan dari daftar program.')));
    return;
  }
  try {
    a = (await api<{ data: ActivityDetail }>(`/activities/${id}`)).data;
    if (!a.reports.find((r) => r.quarter === selected)) selected = 'TW1';
    render();
  } catch (error) {
    if ((error as { status?: number }).status === 404) {
      flashNext('Kegiatan tidak ditemukan atau bukan milik unit Anda.');
      location.replace('/app/programs.html');
      return;
    }
    setHtml(detail, errorBox('Kegiatan gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

await load();
