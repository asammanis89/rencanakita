import { $, $$ } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { gsap, reduced, ScrollTrigger } from '../lib/motion';

/*
 * "Tentang" page: what RencanaKita is for, in pictures. Motion uses the app's GSAP setup; under prefers-reduced-motion
 * nothing moves and every element is shown in its final state (the CSS defaults are the end state).
 */
await mountPublic('tentang');

function tabs() {
  const list = $('.shot-tabs')!;
  const buttons = $$<HTMLButtonElement>('[role="tab"]', list);
  const select = (btn: HTMLButtonElement, focus = false) => {
    for (const b of buttons) {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      const panel = $(`#${b.getAttribute('aria-controls')}`)!;
      panel.hidden = !on;
      if (on && !reduced()) gsap.fromTo(panel, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'opacity,transform' });
    }
    if (focus) btn.focus();
  };
  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
    if (btn) select(btn);
  });
  list.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(buttons[(next + buttons.length) % buttons.length]!, true);
  });
}

function motion() {
  if (reduced()) return;
  // Hero: the laptop rises in, the phone slides in after it.
  gsap.from('.device-laptop', { y: 48, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 0.15 });
  gsap.from('.device-phone', { x: 40, y: 24, opacity: 0, duration: 0.8, ease: 'power3.out', delay: 0.5 });

  // Before/after pairs: "before" comes from the left, the arrow pops, "with RencanaKita" from the right.
  for (const row of $$('.ps-row')) {
    const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
    tl.from(row.querySelector('.before'), { x: -40, opacity: 0, duration: 0.5, ease: 'power2.out' })
      .from(row.querySelector('.ps-arrow'), { scale: 0, opacity: 0, duration: 0.3, ease: 'back.out(3)' }, '-=0.15')
      .from(row.querySelector('.after'), { x: 40, opacity: 0, duration: 0.5, ease: 'power2.out' }, '-=0.1');
  }

  // Flow: the connecting line draws as the reader scrolls; steps appear one after another along it.
  const flow = $('.flow')!;
  const steps = $$('.flow-step', flow);
  const tl = gsap.timeline({ scrollTrigger: { trigger: flow, start: 'top 80%', end: 'bottom 75%', scrub: 0.6 } });
  tl.fromTo('.flow-line > span', { '--p': 0 }, { '--p': 1, ease: 'none', duration: steps.length }, 0);
  steps.forEach((step, i) => tl.from(step, { opacity: 0, y: 24, duration: 0.8, ease: 'power2.out' }, i));

  // Role cards and feature tiles appear in a short stagger.
  for (const sel of ['.role-card', '.feat-tile']) {
    gsap.from(sel, { opacity: 0, y: 20, duration: 0.5, stagger: 0.07, ease: 'power2.out', clearProps: 'opacity,transform', scrollTrigger: { trigger: sel, start: 'top 90%', once: true } });
  }
  gsap.from('.shot-gallery', { opacity: 0, y: 30, duration: 0.7, ease: 'power2.out', clearProps: 'opacity,transform', scrollTrigger: { trigger: '.shot-gallery', start: 'top 88%', once: true } });
  gsap.from('.try-steps li', { opacity: 0, x: -16, duration: 0.45, stagger: 0.12, ease: 'power2.out', scrollTrigger: { trigger: '.try-steps', start: 'top 90%', once: true } });
  ScrollTrigger.refresh();
}

tabs();
motion();
