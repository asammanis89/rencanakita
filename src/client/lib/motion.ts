import autoAnimate from '@formkit/auto-animate';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { animate, hover, inView, press } from 'motion';

/*
 * Page motion for RencanaKita — four libraries, each for what it does best:
 *   - Lenis: smooth scrolling, driven by the GSAP ticker so ScrollTrigger reads the same position.
 *   - GSAP: ScrollTrigger reveals and pinned sections, SplitText word reveals on titles, Flip for filtered grids, count-up.
 *   - Motion (motion.dev): spring hover/press on cards and buttons, `inView` meter fills.
 *   - @formkit/auto-animate: rows and lists that change (`[data-auto-animate]`).
 * One MutationObserver animates whatever pages render. prefers-reduced-motion: Lenis is not started and nothing moves.
 */
gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
export { animate, Flip, gsap, inView, ScrollTrigger };

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = new WeakSet<Element>();
const fresh = <T extends Element>(els: T[]) => els.filter((el) => !seen.has(el) && (seen.add(el), true));

/** Splits "3.330", "74.4%", "120" into a number plus formatting; null when the text is not a plain figure. */
export function parseFigure(text: string): { value: number; decimals: number; grouped: boolean; suffix: string } | null {
  const m = /^\s*(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)(\s*%?)\s*$/.exec(text);
  if (!m) return null;
  const raw = m[1]!;
  const grouped = /^\d{1,3}(\.\d{3})+$/.test(raw);
  const value = grouped ? Number(raw.replace(/\./g, '')) : Number(raw.replace(',', '.'));
  const decimals = grouped ? 0 : (raw.split(/[.,]/)[1]?.length ?? 0);
  return { value, decimals, grouped, suffix: m[2] ?? '' };
}

function countUp(el: Element) {
  const final = el.textContent ?? '';
  const fig = parseFigure(final);
  if (!fig || fig.value === 0) return;
  const comma = final.includes(',');
  const state = { n: 0 };
  gsap.to(state, {
    n: fig.value,
    duration: 1.2,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 95%', once: true },
    onUpdate: () => {
      const text = fig.grouped ? Math.round(state.n).toLocaleString('id-ID') : state.n.toFixed(fig.decimals);
      el.textContent = (comma ? text.replace('.', ',') : text) + fig.suffix;
    },
    onComplete: () => {
      el.textContent = final;
    },
  });
}

let lenis: Lenis | null = null;
/** Smooth scroll (not under reduced motion). Modals, drawers, menus and scrollable tables keep native scrolling. */
function startLenis() {
  if (lenis || reduced()) return;
  lenis = new Lenis({
    lerp: 0.11,
    anchors: { offset: -90 },
    prevent: (node: HTMLElement) => Boolean(node.closest?.('.modal, .offcanvas, .dropdown-menu, .gantt, .table-responsive, .pill-tabs')),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // Bootstrap modals lock the page; pause Lenis meanwhile.
  document.addEventListener('show.bs.modal', () => lenis?.stop());
  document.addEventListener('hidden.bs.modal', () => lenis?.start());
  document.addEventListener('show.bs.offcanvas', () => lenis?.stop());
  document.addEventListener('hidden.bs.offcanvas', () => lenis?.start());
}
export const scrollToTarget = (target: HTMLElement | string) =>
  lenis ? lenis.scrollTo(target, { offset: -90 }) : (typeof target === 'string' ? document.querySelector(target) : target)?.scrollIntoView();

const HEADLINES = '.band h1, .hero h1, .auth-side h1, [data-split]';
const CARDS = '.panel, .stat, .card, .quick a, .qcard, .meaning > div';
const ROWS = 'tbody > tr, .timeline > li, .gantt-row:not(.head)';

function splitHeadings(root: ParentNode) {
  for (const el of fresh([...root.querySelectorAll<HTMLElement>(HEADLINES)])) {
    const split = SplitText.create(el, { type: 'words', mask: 'words', aria: 'auto' });
    gsap.from(split.words, { yPercent: 110, opacity: 0, duration: 0.7, stagger: 0.05, ease: 'power3.out', delay: 0.05 });
  }
}

function reveal(root: ParentNode) {
  const cards = fresh([...root.querySelectorAll<HTMLElement>(CARDS)]).filter((el) => !el.closest('.modal, .offcanvas'));
  if (cards.length) {
    gsap.set(cards, { opacity: 0, y: 24 });
    ScrollTrigger.batch(cards, {
      start: 'top 94%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out', clearProps: 'opacity,transform' }),
    });
  }
  const rows = fresh([...root.querySelectorAll(ROWS)]).slice(0, 40);
  if (rows.length) gsap.from(rows, { opacity: 0, y: 8, duration: 0.3, stagger: 0.02, ease: 'power1.out', clearProps: 'opacity,transform' });
  for (const el of fresh([...root.querySelectorAll('.stat .val, [data-count]')])) countUp(el);
  for (const bar of fresh([...root.querySelectorAll<HTMLElement>('.meter > span')])) {
    bar.style.transform = 'scaleX(0)';
    inView(bar, () => {
      animate(bar, { scaleX: [0, 1] }, { type: 'spring', bounce: 0.15, duration: 1 });
    });
  }
  for (const list of fresh([...root.querySelectorAll<HTMLElement>('[data-auto-animate]')])) autoAnimate(list, { duration: 260 });
  // Ornament bands drift slower than the page.
  for (const band of fresh([...root.querySelectorAll<HTMLElement>('.ornament')])) {
    gsap.fromTo(band, { backgroundPositionY: '0px' }, { backgroundPositionY: '120px', ease: 'none', scrollTrigger: { trigger: band, start: 'top top', end: 'bottom top', scrub: true } });
  }
}

/** Motion springs: cards lift on hover, buttons sink on press. */
function springs() {
  const spring = { type: 'spring', stiffness: 380, damping: 26 } as const;
  hover('.stat, .quick a, .qcard, .panel-link', (el) => {
    animate(el, { y: -4 }, spring);
    return () => animate(el, { y: 0 }, spring);
  });
  press('.btn, .theme-toggle, .pill-tabs button, .qbtn', (el) => {
    animate(el, { scale: 0.96 }, spring);
    return () => animate(el, { scale: 1 }, spring);
  });
}

/** Material-style ripple from the pointer position. */
function ripples() {
  document.addEventListener('pointerdown', (e) => {
    const btn = (e.target as Element).closest?.('.btn, .theme-toggle, .site-nav a, .sheet-nav a, .quick a');
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const dot = document.createElement('span');
    dot.className = 'ripple';
    const size = Math.max(rect.width, rect.height) * 2;
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${e.clientX - rect.left - size / 2}px`;
    dot.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.append(dot);
    dot.addEventListener('animationend', () => dot.remove());
  });
}

let started = false;
/** Starts page motion; safe to call more than once. */
export function startMotion(root: HTMLElement = document.body) {
  if (started || reduced()) return;
  started = true;
  startLenis();
  ripples();
  springs();
  splitHeadings(root);
  reveal(root);
  // Animate what pages render later. ScrollTrigger.refresh() itself adds and removes a measuring <div> in <body>, so the observer
  // is paused while this runs (otherwise refresh -> mutation -> refresh repeats every frame and keeps the page busy), and only new
  // elements wake it up: count-up text, button ripples and "Lainnya" menu moves do not.
  const OPTS = { childList: true, subtree: true } as const;
  const OWN = '.ripple, .overflow-menu';
  const wanted = (records: MutationRecord[]) =>
    records.some((r) => [...r.addedNodes].some((n) => n instanceof Element && !n.closest(OWN)));
  let queued = false;
  const observer = new MutationObserver((records) => {
    if (queued || !wanted(records)) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      observer.disconnect();
      splitHeadings(root);
      reveal(root);
      ScrollTrigger.refresh();
      observer.observe(root, OPTS);
    });
  });
  observer.observe(root, OPTS);
}

/** Re-orders a grid with GSAP Flip: `mutate` changes the DOM (filter/sort), the items glide to their new places. */
export function flipUpdate(container: HTMLElement, mutate: () => void) {
  if (reduced()) return mutate();
  const state = Flip.getState(container.children);
  mutate();
  Flip.from(state, {
    duration: 0.55,
    ease: 'power2.inOut',
    absolute: true,
    nested: true,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.4 }),
    onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.94, duration: 0.3 }),
  });
}
