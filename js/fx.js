// Page micro-animations: split hero text, tagline swap, scroll reveals, tilt cards, magnetic button.
import { nextIndex } from './lib/cycle.js';

export function splitText(el) {
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  [...text].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? '\u00a0' : ch;
    s.style.setProperty('--i', i);
    s.style.setProperty('--dy', Math.round((Math.random() - 0.5) * 300));
    s.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 90));
    el.appendChild(s);
  });
}

export function cycleTagline(el, lines, { interval = 2200, glitch = true } = {}) {
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    i = nextIndex(i, lines.length);
    el.textContent = lines[i];
    if (glitch) {
      el.classList.remove('glitch');
      void el.offsetWidth; // restart the animation
      el.classList.add('glitch');
    }
  }, interval);
}

export function revealOnScroll(root = document) {
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty('--d', `${n++ * 90}ms`);
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  root.querySelectorAll('.reveal').forEach((el) => io.observe(el));
}

export function tilt(el, max = 10) {
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 2 * max}deg`);
    el.style.setProperty('--rx', `${(0.5 - py) * 2 * max}deg`);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  });
  el.addEventListener('pointerleave', () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  });
}

export function magnetic(el, pull = 12) {
  const zone = 80; // px around the button that starts pulling it
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const near = Math.abs(dx) < r.width / 2 + zone && Math.abs(dy) < r.height / 2 + zone;
    const k = near ? 1 : 0;
    const clamp = (v) => Math.max(-pull, Math.min(pull, v));
    el.style.setProperty('--tx', `${clamp(dx * 0.3) * k}px`);
    el.style.setProperty('--ty', `${clamp(dy * 0.3) * k}px`);
  }, { passive: true });
}

export function initFx(root, { reduced = false, taglines = [] } = {}) {
  root.querySelectorAll('[data-split]').forEach(splitText);
  const tag = root.querySelector('#tagline');
  if (tag && taglines.length) cycleTagline(tag, taglines, { glitch: !reduced });
  revealOnScroll(root);
  if (reduced) return;
  root.querySelectorAll('[data-tilt]').forEach((el) => tilt(el));
  root.querySelectorAll('[data-magnetic]').forEach((el) => magnetic(el));
}
