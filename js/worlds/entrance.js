// The entrance: his name as a spring-loaded particle field, skill chips in orbit, five doors.
import { WORLDS } from '../core/router.js';
import { sampleText, stepParticle } from './entrance/particles.js';

const NAME = 'biniyam';
const CHIPS = ['ai agents', 'voice ai', 'hardware automation', 'backend', 'dashboards', 'mobile'];
const DOORS = ['archive', 'lab', 'origins', 'playground', 'mind'];
const LINKS = [
  ['email', 'mailto:odolbiniyam@gmail.com'],
  ['github', 'https://github.com/biniyam69'],
  ['linkedin', 'https://www.linkedin.com/in/biniyamodol'],
  ['instagram', 'https://www.instagram.com/till.further.noticeeee'],
  ['x', 'https://x.com/BelovedBismarck'],
];
const COLORS = ['#D4FF3A', '#3D7BFF', '#F6FFD0'];
const WARP_MS = 250;

const light = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
};

/* the particle name. `small` is the shell's phone breakpoint (matchMedia) */
function createFx(stage, small) {
  const canvas = document.createElement('canvas');
  const off = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const og = off.getContext('2d', { willReadFrequently: true });
  if (!g || !og) return null;
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);

  let W = 0, H = 0, bw = 0, bh = 0, ps = 2, reach = 46;
  let parts = [], pointer = null, ghostAt = 0, warping = false, intro = true;
  let raf = 0, last = 0, t = 0, onscreen = true, alive = true, resizeTimer = 0;
  const rnd = () => Math.random();
  const canGo = () => alive && onscreen && !document.hidden;

  function build() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height || (r.width === bw && r.height === bh)) return;
    bw = r.width;
    bh = r.height;
    const sm = small();
    const scale = sm ? 1 : 0.5;
    W = canvas.width = off.width = Math.round(bw * scale);
    H = canvas.height = off.height = Math.round(bh * scale);
    reach = sm ? 48 : 46;

    og.font = `900 100px ${getComputedStyle(document.documentElement).getPropertyValue('--display') || 'sans-serif'}`;
    const m = og.measureText(NAME);
    const size = Math.min((W * (sm ? 0.96 : 0.74) * 100) / m.width, (H * 50) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 95));
    og.font = og.font.replace('100px', `${size}px`);
    const m2 = og.measureText(NAME);
    og.textAlign = 'center';
    og.clearRect(0, 0, W, H);
    og.fillText(NAME, W / 2, H / 2 + (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2);
    const px = og.getImageData(0, 0, W, H).data;
    const alpha = new Uint8ClampedArray(W * H);
    let n = 0;
    for (let i = 0; i < alpha.length; i++) if ((alpha[i] = px[i * 4 + 3]) > 128) n++;

    const step = Math.max(1, Math.round(Math.sqrt(n / (sm ? 900 : 2400))));
    ps = Math.max(1, step * 0.7);
    parts = sampleText(alpha, W, H, step).map((q, i) => {
      const a = rnd() * 6.283;
      const d = W * (0.2 + rnd() * 0.5);
      const jit = step * (step > 2 ? 0.5 : 0.2);
      const hx = q.x + (rnd() - 0.5) * jit;
      const hy = q.y + (rnd() - 0.5) * jit;
      return {
        x: intro ? W / 2 + Math.cos(a) * d : hx, y: intro ? H / 2 + Math.sin(a) * d * 0.6 : hy,
        vx: 0, vy: 0, hx, hy, s: ps * (0.8 + rnd() * 0.5), c: i % 7 ? 0 : 1,
        t0: intro ? (q.x / W) * 0.8 + rnd() * 0.25 : 0,
      };
    });
    intro = false;
  }

  function frame(now) {
    raf = 0;
    if (!canGo()) return;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    t += dt;

    let pt = pointer;
    const u = (t % 9) / 3.6; // a ghost pointer sweeps the name for ~4 s, then rests so it reads clean
    const ghost = !pt && !warping && now > ghostAt && u < 1.2;
    if (ghost) {
      pt = { x: (u - 0.1) * W, y: H * (0.5 + 0.16 * Math.sin(u * 10)), r: reach * 0.6 };
    }

    g.clearRect(0, 0, W, H);
    const b = 1 + (small() ? 0.04 : 0.08) * (window.__beat || 0);
    g.setTransform(b, 0, 0, b, W * (1 - b) / 2, H * (1 - b) / 2);
    for (const p of parts) {
      if (t < p.t0) continue;
      stepParticle(p, pt, dt);
      const dx = p.x - p.hx;
      const dy = p.y - p.hy;
      p.k = dx * dx + dy * dy > 6 ? 2 : p.c;
    }
    COLORS.forEach((col, k) => {
      g.fillStyle = col;
      for (const p of parts) if (p.k === k) g.fillRect(p.x, p.y, p.s, p.s);
    });

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (pt && !ghost) {
      const h = g.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.r * 1.4);
      h.addColorStop(0, 'rgba(61,123,255,.28)');
      h.addColorStop(1, 'rgba(61,123,255,0)');
      g.fillStyle = h;
      g.fillRect(pt.x - pt.r * 1.4, pt.y - pt.r * 1.4, pt.r * 2.8, pt.r * 2.8);
    }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || !canGo()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const onVis = () => (canGo() ? start() : stop());
  const lose = () => { pointer = null; ghostAt = performance.now() + 2500; };
  function aim(e) {
    const r = stage.getBoundingClientRect();
    pointer = { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height, r: reach };
    ghostAt = performance.now() + 4000;
  }
  const on = {
    pointermove: aim, pointerdown: aim, pointerleave: lose, pointercancel: lose,
    pointerup: (e) => { if (e.pointerType === 'touch') lose(); },
  };
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); start(); }, 150);
  };
  for (const k in on) stage.addEventListener(k, on[k]);
  document.addEventListener('visibilitychange', onVis);
  addEventListener('resize', onResize);
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => { onscreen = es[es.length - 1].isIntersecting; onVis(); })
    : null;
  if (io) io.observe(stage);

  build();
  ghostAt = performance.now() + 3500;
  start();

  return {
    warp(cx, cy) {
      if (!raf || !W) return false;
      const r = stage.getBoundingClientRect();
      const x = ((cx - r.left) * W) / r.width;
      const y = ((cy - r.top) * H) / r.height;
      warping = true;
      pointer = null;
      for (const p of parts) { p.hx = x + (rnd() - 0.5) * 24; p.hy = y + (rnd() - 0.5) * 24; }
      return true;
    },
    destroy() {
      alive = false;
      stop();
      clearTimeout(resizeTimer);
      if (io) io.disconnect();
      for (const k in on) stage.removeEventListener(k, on[k]);
      document.removeEventListener('visibilitychange', onVis);
      removeEventListener('resize', onResize);
      canvas.remove();
    },
  };
}

const portal = (id, i) => {
  const w = WORLDS[id];
  return `<li><button class="portal${light(w.theme.bg) ? ' paper' : ''}" type="button" data-w="${id}" aria-keyshortcuts="${i + 1}" style="--pb:${w.theme.bg};--pa:${w.theme.accent}">
<span class="sw" aria-hidden="true"></span><span class="num" aria-hidden="true">${i + 1}</span>
<span class="pt">${w.title}</span><span class="pd">${w.description}</span>${w.ready ? '' : '<span class="soon">soon</span>'}
</button></li>`;
};
const link = ([label, href]) => `<a href="${href}"${href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'}>${label}</a>`;

export async function mount(root, ctx) {
  const html = document.documentElement;
  const phone = matchMedia('(max-width: 720px)');
  const section = document.createElement('section');
  section.className = 'ent';
  section.dataset.worldRoot = '';
  section.innerHTML = `
<div class="ent-hero">
<div class="ent-stage"><h1 class="ent-name">${NAME}</h1></div>
<ul class="ent-orbit" aria-label="what i work on">${CHIPS.map((c, i) => `<li style="--i:${i}"><span class="chip${i % 3 === 1 ? ' alt' : ''}">${c}</span></li>`).join('')}</ul>
</div>
<p class="ent-line">ai &amp; backend engineer. engineering, classical music and gym.</p>
<section class="ent-doors" aria-labelledby="ent-pick">
<h2 id="ent-pick">pick a world</h2>
<p class="ent-hint">or press <kbd>1</kbd>–<kbd>5</kbd></p>
<ul class="ent-portals">${DOORS.map(portal).join('')}</ul>
</section>
<footer class="ent-foot">
<h2 class="ent-hi">say hi</h2>
<div class="sayhi-links">${LINKS.map(link).join('')}</div>
<button class="ent-door" type="button" aria-label="a door you weren't supposed to see">⌐</button>
</footer>`;
  root.append(section);
  const stage = section.querySelector('.ent-stage');
  const h1 = section.querySelector('h1');
  const buttons = Object.fromEntries([...section.querySelectorAll('.portal')].map((b) => [b.dataset.w, b]));
  let fx = null;
  const reducedNow = () => (html.dataset.motion ? html.dataset.motion === 'reduced' : ctx.reduced);
  function applyMotion() {
    const calm = reducedNow();
    if (calm && fx) { fx.destroy(); fx = null; }
    if (!calm && !fx) fx = createFx(stage, () => phone.matches);
    section.classList.toggle('is-static', !fx);
    section.classList.toggle('flat', !fx || phone.matches);
    h1.classList.toggle('sr-only', Boolean(fx));
  }
  applyMotion();
  const mo = new MutationObserver(applyMotion);
  mo.observe(html, { attributes: true, attributeFilter: ['data-motion'] });
  phone.addEventListener('change', applyMotion);
  let timer = 0;
  let busy = false;
  function go(id) {
    if (busy) return;
    busy = true;
    const r = buttons[id].getBoundingClientRect();
    const warped = fx && fx.warp(r.left + r.width / 2, r.top + r.height / 2);
    timer = setTimeout(() => { busy = false; ctx.navigate(id); }, warped ? WARP_MS : 0);
  }
  for (const id of DOORS) {
    const b = buttons[id];
    b.addEventListener('click', () => go(id));
    b.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || reducedNow()) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 14}px`);
      b.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 14}px`);
    });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); });
  }
  section.querySelector('.ent-door').addEventListener('click', () => ctx.navigate('secret'));

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-5]$/.test(e.key)) return;
    const a = document.activeElement;
    if ((a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) || document.querySelector('dialog[open]')) return;
    go(DOORS[e.key - 1]);
  }
  addEventListener('keydown', onKey);

  return {
    unmount() {
      clearTimeout(timer);
      removeEventListener('keydown', onKey);
      phone.removeEventListener('change', applyMotion);
      mo.disconnect();
      if (fx) fx.destroy();
      fx = null;
      section.remove();
    },
  };
}
