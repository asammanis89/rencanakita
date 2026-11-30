import { ROLE_LABELS } from '../../shared/constants';
import { api } from '../lib/api';
import { $, clearFormErrors, confirmDialog, formData, html, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { invalid } from '../lib/ui';

const { user } = await mountApp('account');

setHtml(
  $('#account-info'),
  html`<div><dt>Nama</dt><dd>${user.name}</dd></div>
    <div><dt>Email</dt><dd>${user.email}</dd></div>
    <div><dt>Peran</dt><dd>${ROLE_LABELS[user.role]}</dd></div>
    <div><dt>Unit</dt><dd>${user.unit_name ?? '—'}</dd></div>`,
);

const form = $<HTMLFormElement>('#password-form')!;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFormErrors(form);
  await withLoading($<HTMLButtonElement>('#password-submit'), async () => {
    try {
      const body = formData(form);
      if (!body.current_password) throw invalid('current_password', 'Isi kata sandi saat ini.');
      if (String(body.password).length < 8) throw invalid('password', 'Kata sandi baru minimal 8 karakter.');
      if (body.password !== body.password_confirmation) throw invalid('password_confirmation', 'Konfirmasi kata sandi tidak sama.');
      const res = await api('/auth/password', { method: 'POST', body });
      form.reset();
      toast(res?.message ?? 'Kata sandi berhasil diganti.');
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});

// Administrators can restore the synthetic dataset when the server runs in demo mode (the API checks both).
if (user.role === 'admin') {
  const button = $<HTMLButtonElement>('#demo-reset')!;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Pulihkan data demo',
      message: 'Semua permohonan, surat, akun tambahan, dan log akan dihapus lalu diisi ulang dengan data sintetis awal. Semua pengguna harus masuk lagi.',
      confirmText: 'Pulihkan',
    });
    if (!ok) return;
    await withLoading(button, async () => {
      try {
        const res = await api('/setup/demo-reset', { method: 'POST' });
        toast(res.message);
        setTimeout(() => (location.href = '/masuk.html'), 1200);
      } catch (error) {
        showError(error);
      }
    });
  });
}
