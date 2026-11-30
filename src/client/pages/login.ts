import '../styles/app.css';
import type { Role } from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { $, $$, withLoading } from '../lib/dom';
import { homeFor } from '../lib/layout';
import { startMotion } from '../lib/motion';
import { startOverflowMenus } from '../lib/overflow';
import { applyOverrides } from '../lib/site-overrides';
import { initTheme } from '../lib/theme';

initTheme();
// Saved texts are applied before the word-by-word headline motion starts; the image follows from IndexedDB.
await applyOverrides();
startMotion();
startOverflowMenus();

const form = $<HTMLFormElement>('#login-form')!;
const alertBox = $('#login-alert')!;
const email = $<HTMLInputElement>('#email')!;
const password = $<HTMLInputElement>('#password')!;

function showAlert(message: string, variant: 'danger' | 'success' | 'info') {
  alertBox.className = `alert ${variant === 'danger' ? 'alert-danger' : 'alert-note'}`;
  alertBox.textContent = message;
}

const params = new URLSearchParams(location.search);
if (params.has('logout')) showAlert('Anda telah keluar. Sampai jumpa lagi.', 'success');
else if (params.has('next')) showAlert('Silakan masuk untuk melanjutkan.', 'info');

// Only same-site relative redirects into /app/ after login (no open redirect).
function target(role: Role): string {
  const next = params.get('next') ?? '';
  return /^\/app\/[\w./-]*(\?[\w=&%.-]*)?$/.test(next) && !next.startsWith('//') ? next : homeFor(role);
}

// Already signed in? Skip the form.
api<{ user: { role: Role } | null }>('/auth/session')
  .then(({ user }) => user && location.replace(target(user.role)))
  .catch(() => undefined);

$('#toggle-password')!.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  button.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  button.querySelector('i')!.className = `bi bi-${show ? 'eye-slash' : 'eye'}`;
});

for (const button of $$<HTMLButtonElement>('.demo-account')) {
  button.addEventListener('click', () => {
    email.value = button.dataset.email!;
    password.value = 'Demo12345';
    $<HTMLButtonElement>('#login-submit')!.focus();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!email.value.trim() || !password.value) {
    showAlert('Email dan kata sandi wajib diisi.', 'danger');
    (email.value.trim() ? password : email).focus();
    return;
  }
  await withLoading($<HTMLButtonElement>('#login-submit'), async () => {
    try {
      const res = await api<{ role: Role }>('/auth/login', { method: 'POST', body: { email: email.value.trim(), password: password.value }, redirectOn401: false });
      showAlert('Berhasil masuk. Mengalihkan…', 'success');
      location.href = target(res.role);
    } catch (error) {
      showAlert(error instanceof ApiError ? error.message : 'Gagal masuk.', 'danger');
      password.select();
    }
  });
});
