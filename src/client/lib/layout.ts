import '../styles/app.css';
import { Offcanvas } from 'bootstrap';
import { REGION, ROLE_LABELS, type Role } from '../../shared/constants';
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
  unit_id: number | null;
  unit_name: string | null;
}

interface NavItem { key: string; label: string; icon: string; href: string; roles: Role[] }

export const ALL: Role[] = ['admin', 'perencana', 'opd', 'pimpinan'];
export const MANAGERS: Role[] = ['admin', 'perencana'];
export const DEMO_NOTICE = 'Demo portofolio independen — bukan sistem resmi pemerintah. Data dan anggaran simulasi.';
const year = new Date().getFullYear();

const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dasbor', icon: 'grid-1x2', href: '/app/dashboard.html', roles: ALL },
  { key: 'programs', label: 'Program & Kegiatan', icon: 'diagram-3', href: '/app/programs.html', roles: ALL },
  { key: 'timeline', label: 'Linimasa', icon: 'calendar-range', href: '/app/timeline.html', roles: ALL },
  { key: 'reports', label: 'Laporan Triwulan', icon: 'clipboard-check', href: '/app/reports.html', roles: ALL },
  { key: 'simulator', label: 'Simulasi Anggaran', icon: 'sliders', href: '/app/simulator.html', roles: ALL },
  { key: 'recap', label: 'Rekap & Ekspor', icon: 'file-earmark-spreadsheet', href: '/app/recap.html', roles: ALL },
  { key: 'units', label: 'Unit', icon: 'buildings', href: '/app/units.html', roles: ['admin'] },
  { key: 'users', label: 'Akun', icon: 'people', href: '/app/users.html', roles: ['admin'] },
  { key: 'log', label: 'Log', icon: 'clock-history', href: '/app/log.html', roles: ['admin'] },
  { key: 'site', label: 'Tampilan', icon: 'image', href: '/app/site.html', roles: ['admin'] },
  { key: 'account', label: 'Akun saya', icon: 'person-gear', href: '/app/account.html', roles: ALL },
];

const PUBLIC_NAV = [
  { key: 'home', label: 'Beranda', href: '/#beranda', icon: 'house' },
  { key: 'program', label: 'Program Unggulan', href: '/#program', icon: 'diagram-3' },
  { key: 'peta', label: 'Peta Kecamatan', href: '/#peta', icon: 'map' },
  { key: 'linimasa', label: 'Linimasa Triwulan', href: '/#linimasa', icon: 'calendar-range' },
  { key: 'lambang', label: 'Arti Lambang', href: '/#lambang', icon: 'shield' },
  { key: 'tentang', label: 'Tentang', href: '/tentang.html', icon: 'info-circle' },
];

export const homeFor = (_role: Role) => '/app/dashboard.html';

const brand = (href: string) =>
  html`<a class="brand" href="${href}" aria-label="RencanaKita — ${REGION.government} (fiktif)"><img src="/brand/icon.svg" alt="" width="38" height="38" />
    <span><span class="t1">${REGION.government}</span><span class="t2">RencanaKita</span></span></a>`;

const demoBanner = () => html`<div class="demo-banner" role="note"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>${DEMO_NOTICE}</div>`;

function footer() {
  return html`<footer class="site-footer ornament"><div class="container-app"><div class="row g-4">
    <div class="col-lg-5"><div class="wordmark"><img src="/brand/icon.svg" alt="" width="40" height="40" />${REGION.government}</div>
      <p class="mt-2 mb-1">RencanaKita — pemantauan program dan kegiatan daerah. "${REGION.motto}".</p>
      <p class="small mb-0">Proyek portofolio independen. Kabupaten Contoh, lambangnya, perangkat daerah, kegiatan, dan semua angka anggaran adalah simulasi; tidak terhubung ke sistem pemerintah mana pun.</p></div>
    <div class="col-6 col-lg-3"><h2>Jelajahi</h2><ul class="list-unstyled mb-0">${PUBLIC_NAV.map((i) => html`<li><a href="${i.href}">${i.label}</a></li>`)}</ul></div>
    <div class="col-6 col-lg-4"><h2>Informasi</h2><ul class="list-unstyled mb-0">
      <li><a href="/masuk.html">Masuk petugas</a></li>
      <li><a href="https://github.com/asammanis89/rencanakita/blob/main/docs/API_DOCUMENTATION.md" rel="noopener">Untuk pengembang aplikasi</a></li></ul></div>
  </div><div class="small mt-4">© ${year} RencanaKita · demo portofolio, data dan anggaran simulasi.</div></div></footer>`;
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

function sheet(id: string, title: string, links: ReturnType<typeof html>) {
  return html`<div class="offcanvas offcanvas-top h-auto" tabindex="-1" id="${id}" aria-labelledby="${id}-title">
    <div class="offcanvas-header border-bottom"><h2 class="offcanvas-title h6 mb-0" id="${id}-title">${title}</h2>
      <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Tutup menu"></button></div>
    <div class="offcanvas-body"><nav class="sheet-nav" aria-label="Menu">${links}</nav></div></div>`;
}

function wireSheet(id: string) {
  const el = $(`#${id}`)!;
  const off = new Offcanvas(el);
  const btn = $('#menu-btn')!;
  btn.addEventListener('click', () => off.show());
  el.addEventListener('shown.bs.offcanvas', () => btn.setAttribute('aria-expanded', 'true'));
  el.addEventListener('hidden.bs.offcanvas', () => btn.setAttribute('aria-expanded', 'false'));
  el.addEventListener('click', (e) => (e.target as HTMLElement).closest('a') && off.hide());
  matchMedia('(min-width: 1100px)').addEventListener('change', (e) => e.matches && off.hide());
}

/** Public portal page (scroll story). `activeKey` marks a PUBLIC_NAV item as the current page. Returns the signed-in user, if any. */
export async function mountPublic(activeKey = ''): Promise<{ user: CurrentUser | null; content: HTMLElement }> {
  let user: CurrentUser | null = null;
  try {
    user = (await api<{ user: CurrentUser | null }>('/auth/session')).user;
  } catch {
    user = null;
  }
  const content = adopt(
    () => html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#main">Lewati ke konten</a>
    ${demoBanner()}
    <div class="nav-wrap"><header class="nav-float">
      ${brand('/')}
      <nav class="site-nav" aria-label="Menu utama">${PUBLIC_NAV.map((i) => html`<a href="${i.href}" data-section="${i.key}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}>${i.label}</a>`)}</nav>
      <div class="nav-end">
        <span class="year-pill">TA ${year}<br />simulasi</span>
        ${themeToggleButton()}
        ${user ? html`<a class="btn btn-primary btn-sm" href="/app/dashboard.html"><i class="bi bi-grid-1x2 me-1" aria-hidden="true"></i>Ruang kerja</a>` : html`<a class="btn btn-primary btn-sm" href="/masuk.html"><i class="bi bi-box-arrow-in-right d-sm-none" aria-hidden="true"></i><span class="d-none d-sm-inline">Masuk petugas</span><span class="visually-hidden d-sm-none">Masuk petugas</span></a>`}
        <button type="button" class="btn btn-light btn-icon menu-btn" id="menu-btn" aria-controls="public-sheet" aria-expanded="false" aria-label="Buka menu"><i class="bi bi-list fs-5" aria-hidden="true"></i></button>
      </div></header></div>
    ${sheet('public-sheet', 'RencanaKita · Kabupaten Contoh', html`${PUBLIC_NAV.map((i) => html`<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}><i class="bi bi-${i.icon}" aria-hidden="true"></i>${i.label}</a>`)}<a href="/masuk.html"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i>Masuk petugas</a>`)}
    <main id="main" tabindex="-1"></main>
    ${footer()}`,
  );
  afterShell();
  wireSheet('public-sheet');
  return { user, content };
}

/** Signed-in workspace: same floating navbar with the workspace menu; pages put a teal band under it. */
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
  const link = (i: NavItem, icon: boolean) =>
    html`<a href="${i.href}" class="${i.key === activeKey ? 'active' : ''}" ${i.key === activeKey ? raw('aria-current="page"') : ''}>${icon ? html`<i class="bi bi-${i.icon}" aria-hidden="true"></i>` : raw('')}${i.label}</a>`;
  const content = adopt(
    () => html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" style="z-index:1100" href="#main">Lewati ke konten</a>
    ${demoBanner()}
    <div class="nav-wrap"><header class="nav-float">
      ${brand('/app/dashboard.html')}
      <nav class="site-nav" aria-label="Menu ruang kerja">${main.map((i) => link(i, false))}</nav>
      <div class="nav-end">
        ${themeToggleButton()}
        <a class="avatar" href="/app/account.html" title="${user.name} · ${ROLE_LABELS[user.role]}${user.unit_name ? ` · ${user.unit_name}` : ''}" aria-label="Akun saya: ${user.name}">${initials(user.name)}</a>
        <button type="button" class="btn btn-light btn-sm logout-btn" id="logout"><i class="bi bi-box-arrow-right" aria-hidden="true"></i><span class="d-none d-md-inline ms-1">Keluar</span></button>
        <button type="button" class="btn btn-light btn-icon menu-btn" id="menu-btn" aria-controls="app-sheet" aria-expanded="false" aria-label="Buka menu"><i class="bi bi-list fs-5" aria-hidden="true"></i></button>
      </div></header></div>
    ${sheet('app-sheet', `${user.name} · ${ROLE_LABELS[user.role]}${user.unit_name ? ` · ${user.unit_name}` : ''}`, html`${items.map((i) => link(i, true))}<a href="#keluar" id="logout-sheet"><i class="bi bi-box-arrow-right" aria-hidden="true"></i>Keluar</a>`)}
    <main id="main" tabindex="-1"></main>
    ${footer()}`,
  );
  afterShell();
  wireSheet('app-sheet');
  $('#logout-sheet')!.addEventListener('click', (e) => {
    e.preventDefault();
    $('#logout')!.click();
  });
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

export function flashNext(message: string) {
  try {
    sessionStorage.setItem('flash', message);
  } catch {
    /* storage blocked */
  }
}

export function pageId(): number | null {
  const id = Number(new URLSearchParams(location.search).get('id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}
