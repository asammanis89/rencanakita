import { api } from '../lib/api';
import { $, $$, html, setHtml, showError, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { barChart, chartTable, errorBox, meter, pct, rupiahShort, saveBlob, type Activity } from '../lib/ui';

await mountApp('recap');
type Group = 'program' | 'unit' | 'location';
const LABELS: Record<Group, string> = { program: 'Program', unit: 'Perangkat daerah', location: 'Kecamatan' };
let group: Group = 'program';
interface Row { label: string; activities: number; budget: number; realization: number; progress: number; late: number; done: number }

setHtml($('#group-tabs'), html`${(Object.keys(LABELS) as Group[]).map((g) => html`<button type="button" data-group="${g}" aria-pressed="${String(g === group)}">Per ${LABELS[g].toLowerCase()}</button>`)}`);

async function load() {
  try {
    const res = await api<{ data: Row[]; year: number }>('/recap', { query: { group } });
    setHtml(
      $('#rows'),
      html`${res.data.map((r) => html`<tr><td data-label="${LABELS[group]}" class="cell-strong">${r.label}</td><td data-label="Kegiatan">${r.activities}</td>
        <td data-label="Pagu">${rupiahShort(r.budget)}</td><td data-label="Realisasi">${rupiahShort(r.realization)}<div class="small text-muted">${pct(r.budget ? (r.realization / r.budget) * 100 : 0)}</div></td>
        <td data-label="Progres" style="min-width:120px"><b>${pct(r.progress)}</b>${meter(r.progress, { label: r.label })}</td><td data-label="Terlambat">${r.late}</td></tr>`)}`,
    );
    const labels = res.data.map((r) => (r.label.length > 26 ? `${r.label.slice(0, 25)}…` : r.label));
    const series = [{ label: 'Pagu', data: res.data.map((r) => r.budget) }, { label: 'Realisasi', data: res.data.map((r) => r.realization) }];
    setHtml($('#chart-table'), chartTable(`Pagu dan realisasi per ${LABELS[group].toLowerCase()}`, res.data.map((r) => r.label), series));
    await barChart($<HTMLCanvasElement>('#chart')!, labels, series, { horizontal: true, money: true });
  } catch (error) {
    setHtml($('#rows'), html`<tr><td colspan="6">${errorBox('Rekap gagal dimuat.', error)}</td></tr>`);
    $('#retry')?.addEventListener('click', () => void load());
  }
}

$('#group-tabs')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-group]');
  if (!b) return;
  group = b.dataset.group as Group;
  for (const x of $$('#group-tabs button')) x.setAttribute('aria-pressed', String(x === b));
  void load();
});
$('#print')!.addEventListener('click', () => print());

$('#export')!.addEventListener('click', (e) =>
  withLoading(e.currentTarget as HTMLButtonElement, async () => {
    try {
      const res = await api<{ data: Row[]; rows: Activity[]; year: number }>('/recap', { query: { group, all: 1 } });
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const bold = { fontWeight: 'bold' as const };
      const head = (cols: string[]) => cols.map((value) => ({ value, ...bold, backgroundColor: '#E7F1EF' }));
      const note = [{ value: `RencanaKita · Kabupaten Contoh (fiktif) · tahun ${res.year} · anggaran SIMULASI, bukan APBD · dibuat ${new Date().toLocaleString('id-ID')}`, span: 8 }];
      const recap = [
        [{ value: `Rekap per ${LABELS[group].toLowerCase()}`, ...bold, span: 6 }],
        note,
        head([LABELS[group], 'Kegiatan', 'Pagu simulasi (Rp)', 'Realisasi simulasi (Rp)', 'Progres fisik (%)', 'Terlambat']),
        ...res.data.map((r) => [r.label, r.activities, r.budget, r.realization, r.progress, r.late].map((value) => ({ value }))),
      ];
      const detail = [
        [{ value: 'Daftar kegiatan', ...bold, span: 10 }],
        note,
        head(['Kode', 'Kegiatan', 'Program', 'Perangkat daerah', 'Kecamatan', 'Mulai', 'Selesai', 'Pagu simulasi (Rp)', 'Realisasi simulasi (Rp)', 'Progres fisik (%)', 'Status']),
        ...res.rows.map((a) => [a.code, a.name, `${a.program_code} ${a.program_name}`, a.unit_name, a.location, a.start_date, a.end_date, a.budget, a.realization, a.progress, a.status].map((value) => ({ value }))),
      ];
      const blob = await writeXlsxFile([recap, detail] as never, { sheets: ['Rekap', 'Kegiatan'], columns: [[34, 10, 20, 22, 16, 12].map((width) => ({ width })), [10, 44, 40, 34, 18, 12, 12, 20, 22, 16, 12].map((width) => ({ width }))] } as never).toBlob();
      saveBlob(blob, `rekap-rencanakita-${group}-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast(`Rekap ${res.data.length} kelompok dan ${res.rows.length} kegiatan diekspor.`);
    } catch (error) {
      showError(error);
    }
  }),
);

await load();
