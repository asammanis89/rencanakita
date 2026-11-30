import type { ExtraField } from '../../shared/letter';
import { $, clearFormErrors, html, raw, setHtml } from './dom';
import { ApiError } from './api';
import { checkFile, type LetterType } from './ui';

/**
 * The request form, shared by the public home page (new request) and the citizen's "fix and resubmit" page.
 * Field names match the API: base fields + `details.<key>` for the extra fields of the letter type + optional `file`.
 */
export interface FormValues {
  applicant_name?: string; applicant_nik?: string; birth_place?: string; birth_date?: string; gender?: string; occupation?: string;
  address?: string; rt?: string; rw?: string; phone?: string | null; purpose?: string; details?: Record<string, string | number>;
}

const today = () => new Date().toISOString().slice(0, 10);

function extraInput(f: ExtraField, value: string | number | undefined) {
  const id = `d-${f.key}`;
  const name = `details.${f.key}`;
  const help = f.help ? html`<div class="form-text" id="${id}-help">${f.help}</div>` : raw('');
  const describedBy = f.help ? raw(`aria-describedby="${id}-help"`) : raw('');
  const v = value ?? '';
  const input =
    f.kind === 'date'
      ? html`<input type="date" class="form-control" id="${id}" name="${name}" max="${today()}" value="${v}" required ${describedBy} />`
      : f.kind === 'year'
        ? html`<input type="number" inputmode="numeric" class="form-control" id="${id}" name="${name}" min="1950" max="${new Date().getFullYear()}" value="${v}" required ${describedBy} />`
        : f.kind === 'number'
          ? html`<input type="number" inputmode="numeric" class="form-control" id="${id}" name="${name}" min="0" step="1" value="${v}" required ${describedBy} />`
          : html`<input type="text" class="form-control" id="${id}" name="${name}" maxlength="${f.max ?? 150}" value="${v}" required ${describedBy} />`;
  return html`<div class="col-md-6"><label class="form-label" for="${id}">${f.label} <span class="req">*</span></label>${input}${help}</div>`;
}

/** Renders every field for one letter type. `submitLabel` differs between new and resubmitted requests. */
export function renderRequestForm(target: HTMLElement, type: LetterType, values: FormValues = {}, submitLabel = 'Kirim permohonan', withConsent = true) {
  const v = (k: keyof FormValues) => (values[k] ?? '') as string;
  const g = values.gender ?? '';
  setHtml(
    target,
    html`<input type="hidden" name="letter_type_id" value="${type.id}" />
    <div class="d-flex flex-wrap align-items-center gap-2 mb-3"><span class="pill pill-type">${type.code}</span><span class="fw-semibold">${type.name}</span></div>
    <div class="fieldset-title"><span class="section-no">1</span>Data pemohon</div>
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label" for="applicant_name">Nama lengkap <span class="req">*</span></label>
        <input class="form-control" id="applicant_name" name="applicant_name" maxlength="100" autocomplete="name" value="${v('applicant_name')}" required /></div>
      <div class="col-md-6"><label class="form-label" for="applicant_nik">NIK demo <span class="req">*</span></label>
        <input class="form-control mono text-uppercase" id="applicant_nik" name="applicant_nik" maxlength="15" placeholder="DEMO-3201000001" value="${v('applicant_nik')}" required aria-describedby="nik-help" />
        <div class="form-text" id="nik-help">Data sintetis: <span class="mono">DEMO-</span> + 10 angka. Jangan isi NIK asli.</div></div>
      <div class="col-md-4"><label class="form-label" for="birth_place">Tempat lahir <span class="req">*</span></label>
        <input class="form-control" id="birth_place" name="birth_place" maxlength="60" value="${v('birth_place')}" required /></div>
      <div class="col-md-4"><label class="form-label" for="birth_date">Tanggal lahir <span class="req">*</span></label>
        <input type="date" class="form-control" id="birth_date" name="birth_date" max="${today()}" value="${v('birth_date')}" required /></div>
      <div class="col-md-4"><fieldset><legend class="form-label">Jenis kelamin <span class="req">*</span></legend>
        <div class="d-flex gap-3 pt-1" id="gender-group">
          <div class="form-check"><input class="form-check-input" type="radio" name="gender" id="gender-l" value="L" ${g === 'L' ? raw('checked') : ''} /><label class="form-check-label" for="gender-l">Laki-laki</label></div>
          <div class="form-check"><input class="form-check-input" type="radio" name="gender" id="gender-p" value="P" ${g === 'P' ? raw('checked') : ''} /><label class="form-check-label" for="gender-p">Perempuan</label></div>
        </div></fieldset></div>
      <div class="col-md-6"><label class="form-label" for="occupation">Pekerjaan <span class="req">*</span></label>
        <input class="form-control" id="occupation" name="occupation" maxlength="60" value="${v('occupation')}" required /></div>
      <div class="col-md-6"><label class="form-label" for="phone">Nomor HP <span class="text-muted fw-normal">(opsional)</span></label>
        <input type="tel" class="form-control" id="phone" name="phone" maxlength="16" autocomplete="tel" placeholder="08xxxxxxxxxx" value="${v('phone')}" /></div>
      <div class="col-md-8"><label class="form-label" for="address">Alamat <span class="req">*</span></label>
        <input class="form-control" id="address" name="address" maxlength="150" placeholder="Dusun / jalan dan nomor rumah" value="${v('address')}" required /></div>
      <div class="col-6 col-md-2"><label class="form-label" for="rt">RT <span class="req">*</span></label>
        <input class="form-control" id="rt" name="rt" inputmode="numeric" maxlength="3" value="${v('rt')}" required /></div>
      <div class="col-6 col-md-2"><label class="form-label" for="rw">RW <span class="req">*</span></label>
        <input class="form-control" id="rw" name="rw" inputmode="numeric" maxlength="3" value="${v('rw')}" required /></div>
    </div>
    ${type.fields.length
      ? html`<div class="fieldset-title"><span class="section-no">2</span>Isian khusus ${type.name}</div>
        <div class="extra-box"><div class="row g-3">${type.fields.map((f) => extraInput(f, values.details?.[f.key]))}</div></div>`
      : raw('')}
    <div class="fieldset-title"><span class="section-no">${type.fields.length ? 3 : 2}</span>Keperluan dan lampiran</div>
    <div class="mb-3"><label class="form-label" for="purpose">Surat ini untuk keperluan apa? <span class="req">*</span></label>
      <input class="form-control" id="purpose" name="purpose" maxlength="200" placeholder="Contoh: pengajuan kredit usaha rakyat" value="${v('purpose')}" required /></div>
    <div class="mb-3"><label class="form-label" for="file">Lampiran <span class="text-muted fw-normal">(opsional)</span></label>
      <input type="file" class="form-control" id="file" name="file" accept="application/pdf,image/jpeg,image/png" aria-describedby="file-help" />
      <div class="form-text" id="file-help">Misalnya surat pengantar RT/RW. PDF, JPG, atau PNG, maksimal 2 MB.${values.applicant_name ? ' Biarkan kosong untuk memakai lampiran sebelumnya.' : ''}</div></div>
    ${withConsent
      ? html`<div class="form-check mb-3"><input class="form-check-input" type="checkbox" id="consent" name="consent" required />
        <label class="form-check-label small" for="consent">Saya paham ini demo portofolio: data yang saya isi adalah data contoh, bukan data pribadi asli.</label></div>`
      : raw('')}
    <div class="d-flex flex-wrap gap-2 justify-content-end"><button type="reset" class="btn btn-light">Kosongkan</button>
      <button type="submit" class="btn btn-primary" id="request-submit"><i class="bi bi-send me-1" aria-hidden="true"></i>${submitLabel}</button></div>`,
  );
}

/**
 * Client-side checks before sending (the server validates everything again): empty required fields, the demo ID format,
 * the attachment and the consent box are reported together, in one 422-shaped error.
 */
export function precheck(form: HTMLFormElement) {
  clearFormErrors(form);
  const errors: Record<string, string[]> = {};
  for (const el of form.querySelectorAll<HTMLInputElement>('input[required]:not([type=checkbox]):not([type=radio])')) {
    if (!el.value.trim()) errors[el.name] = ['Wajib diisi.'];
  }
  if (!form.querySelector<HTMLInputElement>('input[name=gender]:checked')) errors.gender = ['Pilih jenis kelamin.'];
  const nik = $<HTMLInputElement>('#applicant_nik', form)!;
  nik.value = nik.value.trim().toUpperCase();
  if (nik.value && !/^DEMO-\d{10}$/.test(nik.value)) errors.applicant_nik = ['Gunakan NIK demo: DEMO- diikuti 10 angka, mis. DEMO-3201000001.'];
  const fileError = checkFile($<HTMLInputElement>('#file', form)?.files?.[0]);
  if (fileError) errors.file = [fileError];
  const consent = $<HTMLInputElement>('#consent', form);
  if (consent && !consent.checked) errors.consent = ['Centang pernyataan ini untuk melanjutkan.'];
  if (Object.keys(errors).length) throw new ApiError(422, 'Masih ada isian yang perlu dilengkapi.', errors);
}

/** FormData for the API (`consent` is a UI-only checkbox; an empty file input is dropped). */
export function requestPayload(form: HTMLFormElement): FormData {
  const data = new FormData(form);
  data.delete('consent');
  const file = data.get('file');
  if (file instanceof File && file.size === 0) data.delete('file');
  return data;
}
