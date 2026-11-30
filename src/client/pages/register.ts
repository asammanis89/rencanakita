import { api } from '../lib/api';
import { $, emptyState, formatDateTime, html, loadingRows, options, pagination, setHtml, showError, toast, withLoading } from '../lib/dom';
import { STAFF, mountApp } from '../lib/layout';
import { longDate } from '../../shared/letter';
import { errorBox, typePill, type LetterType, type Meta } from '../lib/ui';

await mountApp('register', STAFF);

interface Entry { number: string; year: number; seq: number; letter_date: string; signer_name: string; signed_at: string; request_id: number; tracking_code: string; applicant_name: string; purpose: string; letter_code: string; letter_name: string }

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const filters = $<HTMLFormElement>('#filters')!;
const rows = $('#rows')!;
let page = 1;
let yearsLoaded = false;

setHtml($('#f-month'), options(MONTHS.map((label, i) => ({ value: i + 1, label })), '', 'Semua bulan'));
try {
  const types = (await api<{ data: LetterType[] }>('/public/letter-types')).data;
  setHtml($('#f-type'), options(types.map((t) => ({ value: t.id, label: `${t.code} · ${t.name}` })), '', 'Semua jenis'));
} catch (error) {
  showError(error);
}

const query = () => Object.fromEntries(new FormData(filters).entries()) as Record<string, string>;

async function load() {
  setHtml(rows, loadingRows(6, 6));
  try {
    const res = await api<{ data: Entry[]; meta: Meta; years: number[] }>('/register', { query: { ...query(), page } });
    if (!yearsLoaded) {
      setHtml($('#f-year'), options(res.years.map((y) => ({ value: y, label: String(y) })), '', 'Semua tahun'));
      yearsLoaded = true;
    }
    setHtml(
      rows,
      html`${res.data.map(
        (e) => html`<tr><td data-label="Nomor surat"><a class="letter-no fw-semibold" href="/app/request.html?id=${e.request_id}">${e.number}</a></td>
          <td data-label="Tanggal">${longDate(e.letter_date)}</td><td data-label="Jenis">${typePill(e.letter_code, e.letter_name)}</td>
          <td data-label="Pemohon">${e.applicant_name}</td><td data-label="Keperluan" class="small">${e.purpose}</td>
          <td data-label="Penandatangan" class="small">${e.signer_name}<div class="text-muted">${formatDateTime(e.signed_at)}</div></td></tr>`,
      )}`,
    );
    setHtml($('#empty'), res.data.length ? html`` : emptyState('journal', 'Belum ada surat bernomor untuk filter ini.'));
    $('#pager')!.replaceChildren(...(res.meta.last_page > 1 ? [pagination(res.meta, (p) => ((page = p), void load()))] : []));
  } catch (error) {
    setHtml(rows, html``);
    setHtml($('#empty'), errorBox('Buku agenda gagal dimuat.', error));
    $('#retry')?.addEventListener('click', () => void load());
  }
}

filters.addEventListener('change', () => ((page = 1), void load()));
filters.addEventListener('reset', () => setTimeout(() => ((page = 1), void load())));

$('#export')!.addEventListener('click', (event) =>
  withLoading(event.currentTarget as HTMLButtonElement, async () => {
    try {
      const res = await api<{ data: Entry[] }>('/register', { query: { ...query(), all: 1 } });
      if (!res.data.length) {
        toast('Tidak ada surat untuk diekspor.', 'info');
        return;
      }
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const bold = { fontWeight: 'bold' as const };
      const head = ['No', 'Nomor surat', 'Tanggal', 'Jenis surat', 'Pemohon', 'Keperluan', 'Penandatangan', 'Kode lacak'];
      const data = [
        [{ value: 'Buku Agenda Surat Keluar — Desa Contoh Makmur (fiktif)', ...bold, span: head.length }],
        [{ value: `Dibuat ${new Date().toLocaleString('id-ID')} · data sintetis, demo portofolio DesaHub`, span: head.length }],
        head.map((value) => ({ value, ...bold, backgroundColor: '#F4E9EB' })),
        ...res.data.map((e, i) => [i + 1, e.number, longDate(e.letter_date), e.letter_name, e.applicant_name, e.purpose, e.signer_name, e.tracking_code].map((value) => ({ value }))),
      ];
      const stamp = new Date().toISOString().slice(0, 10);
      await writeXlsxFile(data as never, { sheet: 'Buku agenda', stickyRowsCount: 3, columns: [6, 30, 18, 30, 26, 38, 22, 14].map((width) => ({ width })) }).toFile(`buku-agenda-${stamp}.xlsx`);
      toast(`${res.data.length} surat diekspor.`);
    } catch (error) {
      showError(error);
    }
  }),
);

await load();
