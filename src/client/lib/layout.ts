import '../styles/app.css';
import { Dropdown, Offcanvas } from 'bootstrap';
import { ROLE_LABELS, STAFF_ROLES, VILLAGE, type Role } from '../../shared/constants';
import { api } from './api';
import { $, confirmDialog, html, initials, raw, setHtml, showError, toast } from './dom';
import { startMotion } from './motion';
import { startOverflowMenus } from './overflow';
import { applyOverrides } from './site-overrides';
import { initTheme, themeToggleButton } from './theme';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

interface NavItem {
  key: string;
  label: string;
  /** Label in the phone tab bar. */
  short: string;
  icon: string;
  href: string;
  roles: Role[];
}

export const STAFF: Role[] = STAFF_ROLES;
export const ALL: Role[] = ['admin', 'operator', 'kades', 'warga'];
export const DEMO_NOTICE = 'Demo portofolio independen — bukan sistem resmi pemerintah. Data sintetis.';

const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dasbor', short: 'Dasbor', icon: 'grid-1x2', href: '/app/dashboard.html', roles: STAFF },
  { key: 'requests', label: 'Permohonan', short: 'Surat', icon: 'inboxes', href: '/app/requests.html', roles: STAFF },
  { key: 'requests', label: 'Permohonan saya', short: 'Surat saya', icon: 'inboxes', href: '/app/requests.html', roles: ['warga'] },
  { key: 'new', label: 'Ajukan surat', short: 'Ajukan', icon: 'file-earmark-plus', href: '/#ajukan', roles: ['warga'] },
  { key: 'register', label: 'Buku agenda', short: 'Agenda', icon: 'journal-text', href: '/app/register.html', roles: STAFF },
  { key: 'letter-types', label: 'Jenis surat', short: 'Jenis', icon: 'files', href: '/app/letter-types.html', roles: ['admin'] },
  { key: 'users', label: 'Akun', short: 'Akun', icon: 'people', href: '/app/users.html', roles: ['admin'] },
  { key: 'activity', label: 'Log aktivitas', short: 'Log', icon: 'clock-history', href: '/app/activity.html', roles: ['admin'] },
  { key: 'site', label: 'Tampilan situs', short: 'Tampilan', icon: 'image', href: '/app/site.html', roles: ['admin'] },
  { key: 'account', label: 'Akun saya', short: 'Saya', icon: 'person-gear', href: '/app/account.html', roles: ALL },
];

export const homeFor = (role: Role) => (role === 'warga' ? '/app/requests.html' : '/app/dashboard.html');

const link = (i: NavItem, activeKey: string) =>
  html`<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}><i class="bi bi-${i.icon} me-1" aria-hidden="true"></i>${i.label}</a>`;

function demoBanner() {
  return html`<div class="demo-banner" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>${DEMO_NOTICE}</div>`;
}

function footer() {
  return html`<footer class="site-footer"><div class="container-app"><div class="row g-4">
    <div class="col-md-5"><div class="wordmark">DesaHub</div>
      <p class="mb-1">Layanan surat ${VILLAGE.name}, ${VILLAGE.district}, ${VILLAGE.regency}.</p>
      <p class="small mb-0">Proyek portofolio independen. Desa, warga, dan surat di sini fiktif; tidak terhubung ke sistem pemerintah mana pun.</p></div>
    <div class="col-6 col-md-3"><h2>Layanan</h2><ul class="list-unstyled mb-0">
      <li><a href="/#ajukan">Ajukan surat</a></li><li><a href="/lacak.html">Lacak permohonan</a></li><li><a href="/verifikasi.html">Verifikasi surat</a></li></ul></div>
    <div class="col-6 col-md-4"><h2>Informasi</h2><ul class="list-unstyled mb-0">
      <li><a href="/masuk.html">Masuk petugas &amp; warga</a></li>
      <li><a href="https://github.com/asammanis89/desahub/blob/main/docs/API_DOCUMENTATION.md" rel="noopener">Untuk pengembang aplikasi</a></li></ul></div>
  </div><div class="small mt-3">© ${new Date().getFullYear()} DesaHub · demo portofolio, data sintetis.</div></div></footer>`;
}

function afterShell() {
  initTheme();
  startMotion();
  startOverflowMenus();
  void applyOverrides();
  const flash = sessionStorage.getItem('flash');
  if (flash) {
    sessionStorage.removeItem('flash');
    toast(flash);
  }
}

/** Moves #page into the shell and keeps page-level siblings (modals) attached. */
function adopt(render: () => ReturnType<typeof html>) {
  const pageContent = $('#page')!;
  pageContent.remove();
  const keep = [...document.body.children].filter((el) => el.tagName !== 'SCRIPT');
  setHtml(document.body, render());
  $('#main')!.append(pageContent);
  pageContent.hidden = false;
  document.body.append(...keep);
  return pageContent;
}

/**
 * Public pages (home, tracking, verification): maroon top bar with a few links, footer.
 * Returns the signed-in user when there is one (so the home page can link a citizen's request), else null.
 */
export async function mountPublic(activeKey: string): Promise<{ user: CurrentUser | null; content: HTMLElement }> {
  let user: CurrentUser | null = null;
  try {
    user = (await api<{ user: CurrentUser | null }>('/auth/session')).user;
  } catch {
    user = null;
  }
  const items = [
    { key: 'home', label: 'Beranda', href: '/' },
    { key: 'track', label: 'Lacak permohonan', href: '/lacak.html' },
    { key: 'verify', label: 'Verifikasi surat', href: '/verifikasi.html' },
  ];
  const content = adopt(
    () => html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#main">Lewati ke konten</a>
    ${demoBanner()}
    <header class="topbar"><div class="topbar-inner">
      <a class="brand" href="/" aria-label="DesaHub — beranda"><b>DesaHub</b><small>${VILLAGE.name}</small></a>
      <nav class="site-nav public-nav" aria-label="Menu utama">${items.map(
        (i) => html`<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}>${i.label}</a>`,
      )}</nav>
      <div class="topbar-end">
        <div class="dropdown public-menu"><button class="btn btn-on-bar btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">Menu</button>
          <ul class="dropdown-menu dropdown-menu-end">${items.map((i) => html`<li><a class="dropdown-item ${i.key === activeKey ? 'active' : ''}" href="${i.href}">${i.label}</a></li>`)}</ul></div>
        ${themeToggleButton()}
        ${user
          ? html`<a class="btn btn-white btn-sm" href="${homeFor(user.role)}"><i class="bi bi-person-circle me-1" aria-hidden="true"></i><span class="d-none d-sm-inline">${user.name.split(' ')[0]}</span></a>`
          : html`<a class="btn btn-on-bar btn-sm" href="/masuk.html">Masuk</a>`}
      </div></div></header>
    <main id="main" tabindex="-1"></main>
    ${footer()}`,
  );
  afterShell();
  document.querySelectorAll('.public-menu [data-bs-toggle="dropdown"]').forEach((el) => Dropdown.getOrCreateInstance(el));
  return { user, content };
}

/**
 * Signed-in pages: maroon top bar with horizontal navigation (desktop) or a bottom tab bar (phones).
 * Pages pass the roles allowed to view them; others are sent to their home page (the API enforces this too).
 */
export async function mountApp(activeKey: string, allowed: Role[] = ALL): Promise<{ user: CurrentUser; content: HTMLElement }> {
  let user: CurrentUser;
  try {
    user = (await api<{ user: CurrentUser }>('/auth/me')).user;
  } catch (error) {
    showError(error);
    throw error;
  }
  if (!allowed.includes(user.role)) {
    location.replace(homeFor(user.role));
    throw new Error('forbidden');
  }
  const items = NAV.filter((i) => i.roles.includes(user.role));
  const main = items.filter((i) => i.key !== 'account');
  const tabs = main.slice(0, 4);
  const more = items.length > tabs.length;

  const content = adopt(
    () => html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#main">Lewati ke konten</a>
    ${demoBanner()}
    <header class="topbar"><div class="topbar-inner">
      <a class="brand" href="${homeFor(user.role)}" aria-label="DesaHub — halaman utama"><b>DesaHub</b><small>${user.role === 'warga' ? 'Layanan warga' : 'Ruang kerja desa'}</small></a>
      <nav class="site-nav app-nav" aria-label="Menu utama">${main.map((i) => link(i, activeKey))}</nav>
      <div class="topbar-end">
        ${themeToggleButton()}
        <a class="who text-reset text-decoration-none" href="/app/account.html"><b>${user.name}</b><span>${ROLE_LABELS[user.role]}</span></a>
        <a class="avatar text-decoration-none" href="/app/account.html" aria-label="Akun saya: ${user.name}">${initials(user.name)}</a>
        <button type="button" class="btn btn-on-bar btn-sm" id="logout"><i class="bi bi-box-arrow-right" aria-hidden="true"></i><span class="d-none d-md-inline ms-1">Keluar</span></button>
      </div></div></header>
    <main id="main" tabindex="-1"></main>
    <nav class="tabbar" aria-label="Menu utama (ponsel)">
      ${tabs.map((i) => html`<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}><i class="bi bi-${i.icon}" aria-hidden="true"></i>${i.short}</a>`)}
      ${more ? html`<button type="button" id="more-btn" aria-controls="nav-drawer" aria-expanded="false"><i class="bi bi-three-dots" aria-hidden="true"></i>Lainnya</button>` : raw('')}
    </nav>
    <div class="offcanvas offcanvas-bottom drawer" tabindex="-1" id="nav-drawer" aria-labelledby="nav-drawer-title" style="height:auto">
      <div class="offcanvas-header border-bottom"><h2 class="offcanvas-title h6 mb-0" id="nav-drawer-title">${user.name} · ${ROLE_LABELS[user.role]}</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Tutup menu"></button></div>
      <div class="offcanvas-body"><nav class="drawer-nav" aria-label="Semua menu">${items.map((i) => link(i, activeKey))}</nav></div>
    </div>`,
  );
  document.body.classList.add('has-tabbar');
  afterShell();

  const drawerEl = $('#nav-drawer')!;
  const drawer = new Offcanvas(drawerEl);
  const moreBtn = $('#more-btn');
  moreBtn?.addEventListener('click', () => drawer.show());
  drawerEl.addEventListener('shown.bs.offcanvas', () => moreBtn?.setAttribute('aria-expanded', 'true'));
  drawerEl.addEventListener('hidden.bs.offcanvas', () => moreBtn?.setAttribute('aria-expanded', 'false'));
  matchMedia('(min-width: 992px)').addEventListener('change', (e) => e.matches && drawer.hide());

  $('#logout')!.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'Keluar', message: 'Akhiri sesi Anda sekarang?', confirmText: 'Keluar', danger: false }))) return;
    try {
      await api('/auth/logout', { method: 'POST' });
      location.href = '/masuk.html?logout=1';
    } catch (error) {
      showError(error);
    }
  });
  return { user, content };
}

/** Show a success toast on the next page (used after redirects). */
export function flashNext(message: string) {
  try {
    sessionStorage.setItem('flash', message);
  } catch {
    /* storage blocked: the next page simply shows no toast */
  }
}

/** Reads the page id from `?id=`; null when missing or not a positive integer. */
export function pageId(): number | null {
  const id = Number(new URLSearchParams(location.search).get('id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}
