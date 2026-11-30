import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { VILLAGE } from '../../shared/constants';
import { longDate, type LetterBody } from '../../shared/letter';
import { html, raw } from './dom';

/**
 * The letter in two forms that share one text: an HTML sheet (preview on screen) and an A4 PDF (jsPDF).
 * A signed letter uses the body snapshot stored by the server; a draft is rendered from the current template.
 */
export interface LetterView {
  letter_code: string;
  letter_name: string;
  body: LetterBody;
  number?: string | null;
  letter_date?: string | null;
  signer_name?: string | null;
  signer_title?: string;
  verify_code?: string | null;
}

export const verifyUrl = (code: string) => `${location.origin}/verifikasi.html?kode=${encodeURIComponent(code)}`;

export async function qrDataUrl(code: string): Promise<string> {
  return QRCode.toDataURL(verifyUrl(code), { margin: 1, width: 240, color: { dark: '#1d1d1dff', light: '#ffffffff' } });
}

/** HTML sheet. `qr` is a data URL (generated locally from the verification link), or null for drafts. */
export function letterSheet(v: LetterView, qr: string | null) {
  const signed = Boolean(v.number);
  return html`<article class="letter" aria-label="Pratinjau ${v.letter_name}">
    ${signed ? raw('') : html`<div class="draft">DRAF — BELUM DITANDATANGANI, NOMOR TERBIT SAAT TANDA TANGAN</div>`}
    <div class="kop"><div class="l1">PEMERINTAH ${VILLAGE.regency.toUpperCase()}</div><div class="l1">${VILLAGE.district.toUpperCase()}</div>
      <div class="l3">${VILLAGE.name.toUpperCase()}</div><div class="l4">${VILLAGE.address} · alamat fiktif untuk demo</div></div>
    <p class="title">${v.letter_name.toUpperCase()}</p>
    <div class="number">Nomor: <span class="mono">${v.number ?? `${v.letter_code}/…/${VILLAGE.code}/…/…`}</span></div>
    <p>${v.body.opening}</p>
    <table><tbody>${v.body.identity.map(([k, val]) => html`<tr><td>${k}</td><td>: ${val}</td></tr>`)}</tbody></table>
    <p>${v.body.paragraph}</p>
    <p>${v.body.closing}</p>
    <div class="sign">
      <div class="qr">${qr ? html`<img src="${qr}" alt="Kode QR verifikasi surat ${v.number ?? ''}" />` : html`<span>QR verifikasi muncul setelah ditandatangani</span>`}</div>
      <div class="who-sign">${VILLAGE.short}, ${v.letter_date ? longDate(v.letter_date) : '…'}<br />${v.signer_title ?? VILLAGE.signerTitle}
        <div class="stamp">${signed ? 'Ditandatangani secara elektronik (simulasi demo, bukan TTE tersertifikasi)' : 'Menunggu tanda tangan kepala desa'}</div>
        <b><u>${(v.signer_name ?? '……………………').toUpperCase()}</u></b></div>
    </div>
    <div class="foot">Demo portofolio DesaHub — bukan surat resmi. Data sintetis.${v.verify_code ? html` Kode verifikasi: <span class="mono">${v.verify_code}</span>` : raw('')}</div>
  </article>`;
}

/** Builds the A4 PDF and saves it as `<number>.pdf`. */
export async function downloadLetterPdf(v: LetterView) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const left = 22;
  const right = W - 22;
  const width = right - left;
  let y = 20;

  // Faint diagonal mark: this PDF is a demo, never an official letter.
  doc.setTextColor(236, 236, 236);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(64);
  doc.text('DEMO', W / 2, 170, { align: 'center', angle: 35 });

  doc.setTextColor(29, 29, 29);
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.text(`PEMERINTAH ${VILLAGE.regency.toUpperCase()}`, W / 2, y, { align: 'center' });
  doc.text(VILLAGE.district.toUpperCase(), W / 2, (y += 5.5), { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(110, 34, 51);
  doc.text(VILLAGE.name.toUpperCase(), W / 2, (y += 7), { align: 'center' });
  doc.setTextColor(29, 29, 29);
  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.text(`${VILLAGE.address} · alamat fiktif untuk demo`, W / 2, (y += 5), { align: 'center' });
  y += 3;
  doc.setLineWidth(0.8);
  doc.line(left, y, right, y);
  doc.setLineWidth(0.2);
  doc.line(left, y + 1.2, right, y + 1.2);

  y += 11;
  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  const title = v.letter_name.toUpperCase();
  doc.text(title, W / 2, y, { align: 'center' });
  const tw = doc.getTextWidth(title);
  doc.setLineWidth(0.3);
  doc.line(W / 2 - tw / 2, y + 1, W / 2 + tw / 2, y + 1);
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.text(`Nomor: ${v.number ?? '-'}`, W / 2, (y += 6), { align: 'center' });

  const para = (text: string) => {
    const lines = doc.splitTextToSize(text, width) as string[];
    doc.text(lines, left, y, { align: 'justify', maxWidth: width, lineHeightFactor: 1.45 });
    y += lines.length * 5.6 + 3;
  };
  y += 10;
  doc.setFontSize(11.5);
  para(v.body.opening);
  for (const [label, value] of v.body.identity) {
    doc.text(label, left + 6, y);
    doc.text(':', left + 56, y);
    const lines = doc.splitTextToSize(value, width - 62) as string[];
    doc.text(lines, left + 59, y);
    y += lines.length * 5.6;
  }
  y += 3;
  para(v.body.paragraph);
  para(v.body.closing);

  y = Math.max(y + 6, 200);
  const sx = 128;
  doc.text(`${VILLAGE.short}, ${v.letter_date ? longDate(v.letter_date) : '-'}`, sx, y);
  doc.text(v.signer_title ?? VILLAGE.signerTitle, sx, (y += 5.6));
  doc.setDrawColor(110, 34, 51);
  doc.setLineDashPattern([1, 1], 0);
  doc.rect(sx - 1, y + 3, 62, 13);
  doc.setLineDashPattern([], 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(110, 34, 51);
  doc.text(['Ditandatangani secara elektronik', '(simulasi demo, bukan TTE tersertifikasi)'], sx + 30, y + 8.5, { align: 'center' });
  doc.setTextColor(29, 29, 29);
  doc.setFont('times', 'bold');
  doc.setFontSize(11.5);
  const signer = (v.signer_name ?? '-').toUpperCase();
  doc.text(signer, sx, (y += 24));
  doc.setLineWidth(0.3);
  doc.setDrawColor(29, 29, 29);
  doc.line(sx, y + 1, sx + doc.getTextWidth(signer), y + 1);

  if (v.verify_code) {
    doc.addImage(await qrDataUrl(v.verify_code), 'PNG', left, y - 30, 30, 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(['Pindai untuk memeriksa', 'keaslian surat demo ini.'], left + 33, y - 22);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(90, 90, 90);
  doc.line(left, 282, right, 282);
  doc.text(
    `Demo portofolio DesaHub — bukan surat resmi, desa dan data fiktif.${v.verify_code ? ` Kode verifikasi: ${v.verify_code}` : ''}`,
    left,
    286,
  );
  doc.setProperties({ title: `${v.letter_name} ${v.number ?? ''}`.trim(), subject: 'Demo portofolio DesaHub (data sintetis)', creator: 'DesaHub demo' });
  doc.save(`${(v.number ?? 'surat').replace(/\//g, '-')}.pdf`);
}
