// The laboratory: four case files, the catalog, and a timeline. Abstract on purpose: people should get the main idea.
// All copy comes from content/projects.json (set with textContent, never innerHTML).
import { drawConcept, CONCEPT_W, CONCEPT_H, REST_T } from './lab/concepts.js';
import { createWireframe, WIRE_W, WIRE_H } from './lab/wireframe.js';

const FILTERS = ['all', 'idea', 'prototype', 'shipped'];
const CAPTIONS = {
  forj: 'an idea goes in, a board comes out',
  blk: 'paper chaos in, approved out',
  mindbridge: 'noisy signal in, clean wave out',
  deepframe: 'research in, film frames out',
};
const HIT_MS = 2000;

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const tagList = (tags) => {
  const ul = h('ul', 'tags');
  for (const t of tags) ul.append(h('li', '', t));
  return ul;
};
const statusTag = (s) => h('span', `status st-${s}`, s);
const codeLink = (p) => {
  if (!p.link) return null;
  const a = h('a', 'code', 'code ↗');
  a.href = p.link;
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', `${p.title} code (opens in a new tab)`);
  return a;
};

function caseFile(p, i) {
  const art = h('div', 'case-art');
  const fig = h('figure', 'fig');
  const canvas = h('canvas', 'concept');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.concept = p.concept;
  fig.append(canvas, h('figcaption', '', `fig. ${i + 1} / ${CAPTIONS[p.concept] || ''}`));
  art.append(fig);

  let wire = null;
  if (p.concept === 'forj') {
    wire = h('canvas', 'wire');
    wire.tabIndex = 0;
    wire.setAttribute('role', 'img');
    wire.setAttribute('aria-label', 'abstract circuit board, drag to rotate');
    const wf = h('figure', 'fig fig-3d');
    wf.append(wire, h('figcaption', '', 'a generic board, not the real one / drag to spin'));
    art.append(wf);
  }

  const body = h('div', 'case-body');
  const hd = h('h3', '', p.title);
  hd.id = `case-${p.id}`;
  const meta = h('div', 'case-meta');
  meta.append(statusTag(p.status), h('span', 'year', String(p.year)));
  body.append(h('p', 'case-no', `case file ${String(i + 1).padStart(2, '0')}`), hd, h('p', 'case-gist', p.gist), meta, tagList(p.tags));
  const link = codeLink(p);
  if (link) body.append(link);

  const el = h('article', 'case');
  el.dataset.id = p.id;
  el.tabIndex = -1;
  el.setAttribute('aria-labelledby', hd.id);
  el.append(art, body);
  return { el, canvas, wire };
}

function card(p) {
  const li = h('li', 'card-wrap');
  li.dataset.status = p.status;
  const el = h('article', 'card');
  el.dataset.id = p.id;
  el.tabIndex = -1;
  const top = h('div', 'card-top');
  top.append(statusTag(p.status), h('span', 'year', String(p.year)));
  el.append(top, h('h3', '', p.title), h('p', '', p.gist), tagList(p.tags));
  const link = codeLink(p);
  if (link) el.append(link);
  li.append(el);
  return { li, el };
}

export async function mount(root, ctx) {
  const html = document.documentElement;
  const projects = Array.isArray(ctx.content && ctx.content.projects) ? ctx.content.projects : [];
  const mains = projects.filter((p) => p.tier === 'main');
  const catalog = projects.filter((p) => p.tier !== 'main');
  const reducedNow = () => (html.dataset.motion ? html.dataset.motion === 'reduced' : ctx.reduced);

  const section = h('section', 'lab');
  section.dataset.worldRoot = '';
  const head = h('header', 'lab-head');
  head.append(
    h('p', 'lab-kicker', `bench / ${mains.length} case files / ${catalog.length} in the catalog`),
    h('h1', '', ctx.world.title),
    h('p', 'lab-sub', ctx.world.description),
  );
  section.append(head);

  /* ---------- case files ---------- */
  const targets = new Map(); // id -> element to scroll to, highlight and focus
  const sprites = [];
  const cases = h('section', 'lab-block');
  cases.setAttribute('aria-labelledby', 'lab-h-cases');
  const casesH = h('h2', 'lab-h', 'case files');
  casesH.id = 'lab-h-cases';
  cases.append(casesH);
  const wires = [];
  mains.forEach((p, i) => {
    const c = caseFile(p, i);
    targets.set(p.id, { el: c.el, kind: 'case' });
    cases.append(c.el);
    sprites.push({ canvas: c.canvas, lw: CONCEPT_W, lh: CONCEPT_H, paint: (g, t) => drawConcept(p.concept, g, t) });
    if (c.wire) wires.push(c.wire);
  });
  section.append(cases);

  /* ---------- catalog ---------- */
  const cat = h('section', 'lab-block');
  cat.setAttribute('aria-labelledby', 'lab-h-cat');
  const catH = h('h2', 'lab-h', 'the catalog');
  catH.id = 'lab-h-cat';
  const bar = h('div', 'filters');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'filter by status');
  const count = h('p', 'count');
  count.setAttribute('role', 'status');
  const grid = h('ul', 'grid');
  grid.setAttribute('aria-labelledby', 'lab-h-cat');
  const cards = [];
  for (const p of catalog) {
    const c = card(p);
    cards.push({ li: c.li, status: p.status });
    targets.set(p.id, { el: c.el, kind: 'card', li: c.li });
    grid.append(c.li);
  }
  const chips = new Map();
  let filter = 'all';
  function setFilter(f) {
    filter = f;
    let n = 0;
    for (const c of cards) {
      const show = f === 'all' || c.status === f;
      c.li.hidden = !show;
      if (show) n++;
    }
    for (const [k, b] of chips) b.setAttribute('aria-pressed', String(k === f));
    count.textContent = f === 'all' ? `${n} projects` : `${n} of ${cards.length}: ${f}`;
  }
  for (const f of FILTERS) {
    const b = h('button', 'fchip', f);
    b.type = 'button';
    b.addEventListener('click', () => setFilter(f));
    chips.set(f, b);
    bar.append(b);
  }
  const barRow = h('div', 'bar-row');
  barRow.append(bar, count);
  cat.append(catH, barRow, grid);
  section.append(cat);
  setFilter('all');

  /* ---------- timeline ---------- */
  const tl = h('section', 'lab-block');
  tl.setAttribute('aria-labelledby', 'lab-h-tl');
  const tlH = h('h2', 'lab-h', 'timeline');
  tlH.id = 'lab-h-tl';
  const scroller = h('div', 'tl');
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', 'projects by year, scroll sideways');
  const years = new Map();
  [...projects].sort((a, b) => a.year - b.year || (a.tier === 'main' ? 0 : 1) - (b.tier === 'main' ? 0 : 1)).forEach((p) => {
    if (!years.has(p.year)) years.set(p.year, []);
    years.get(p.year).push(p);
  });
  const track = h('ol', 'tl-track');
  const pins = [];
  for (const [year, list] of years) {
    const yli = h('li', 'tl-year');
    yli.append(h('span', 'tl-y', String(year)));
    const items = h('ol', 'tl-items');
    list.forEach((p) => {
      const li = h('li', `tl-item${pins.length % 2 ? ' lo' : ''}`);
      const b = h('button', `tl-pin${p.tier === 'main' ? ' main' : ''}`);
      b.type = 'button';
      b.dataset.id = p.id;
      b.tabIndex = pins.length ? -1 : 0;
      b.append(h('span', 'tl-dot'), h('span', 'tl-name', p.title));
      b.firstChild.setAttribute('aria-hidden', 'true');
      pins.push(b);
      li.append(b);
      items.append(li);
    });
    yli.append(items);
    track.append(yli);
  }
  scroller.append(track);
  tl.append(tlH, scroller);
  section.append(tl);

  root.append(section);

  /* ---------- canvases: one shared loop, drawn only while visible ---------- */
  let calm = reducedNow();
  let alive = true;
  let raf = 0;
  let last = 0;
  let t0 = performance.now();
  const dprNow = () => Math.min(window.devicePixelRatio || 1, 2);

  function prep(s) {
    s.g = s.canvas.getContext('2d');
    s.on = true;
    if (!s.g) return false;
    return true;
  }
  const usable = [];
  function still(s) { // one frame, no loop
    if (!s.g || !s.canvas.width) return;
    s.g.setTransform(s.canvas.width / s.lw, 0, 0, s.canvas.height / s.lh, 0, 0);
    s.paint(s.g, calm ? REST_T : (performance.now() - t0) / 1000, 0);
  }
  function fit(s) {
    const r = s.canvas.getBoundingClientRect();
    const w = Math.round(r.width * dprNow());
    const hh = Math.round(r.height * dprNow());
    if (!w || !hh || (w === s.canvas.width && hh === s.canvas.height)) return;
    s.canvas.width = w;
    s.canvas.height = hh;
    still(s);
  }

  let wf = null;
  const wfSprite = wires.length ? { canvas: wires[0], lw: WIRE_W, lh: WIRE_H, paint: (g, t, dt) => wf.draw(g, calm ? 0 : dt) } : null;
  if (wfSprite) {
    wf = createWireframe(wfSprite.canvas, { onInput: () => still(wfSprite) });
    sprites.push(wfSprite);
  }
  for (const s of sprites) if (prep(s)) usable.push(s);

  const canGo = () => alive && !calm && !document.hidden && usable.some((s) => s.on);
  function frame(now) {
    raf = 0;
    if (!canGo()) return;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    for (const s of usable) {
      if (!s.on) continue;
      s.g.setTransform(s.canvas.width / s.lw, 0, 0, s.canvas.height / s.lh, 0, 0);
      s.paint(s.g, (now - t0) / 1000, dt);
    }
    raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (raf || !canGo()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const onVis = () => (canGo() ? kick() : stop());
  document.addEventListener('visibilitychange', onVis);

  const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => {
    for (const e of es) { const s = usable.find((u) => u.canvas === e.target); if (s) fit(s); }
  }) : null;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    for (const e of es) { const s = usable.find((u) => u.canvas === e.target); if (s) s.on = e.isIntersecting; }
    onVis();
  }) : null;
  for (const s of usable) {
    if (ro) ro.observe(s.canvas); else fit(s);
    if (io) { s.on = false; io.observe(s.canvas); }
  }

  const mo = new MutationObserver(() => {
    const next = reducedNow();
    if (next === calm) return;
    calm = next;
    if (calm) { stop(); for (const s of usable) still(s); } else kick();
  });
  mo.observe(html, { attributes: true, attributeFilter: ['data-motion'] });

  /* ---------- focus + highlight ---------- */
  let hitTimer = 0;
  let hitEl = null;
  function clearHit() {
    clearTimeout(hitTimer);
    if (hitEl) hitEl.classList.remove('is-hit');
    hitEl = null;
  }
  function focusEntry(id, initial = false) {
    const target = targets.get(id);
    if (!target || !alive) return;
    if (target.li && target.li.hidden) setFilter('all');
    const { el, kind } = target;
    el.scrollIntoView({ behavior: reducedNow() || initial ? 'auto' : 'smooth', block: kind === 'case' ? 'start' : 'center' });
    clearHit();
    hitEl = el;
    el.classList.add('is-hit');
    hitTimer = setTimeout(clearHit, HIT_MS);
    el.focus({ preventScroll: true });
  }
  for (const b of pins) b.addEventListener('click', () => focusEntry(b.dataset.id));

  /* timeline: arrows move between entries; a mouse can drag it */
  scroller.addEventListener('keydown', (e) => {
    const at = pins.indexOf(document.activeElement);
    if (at < 0) return;
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: pins.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const to = pins[Math.max(0, Math.min(pins.length - 1, next))];
    pins.forEach((b) => { b.tabIndex = b === to ? 0 : -1; });
    to.focus();
  });
  scroller.addEventListener('focusin', (e) => {
    if (!pins.includes(e.target)) return;
    pins.forEach((b) => { b.tabIndex = b === e.target ? 0 : -1; });
  });
  let drag = null;
  let swallow = false;
  scroller.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: scroller.scrollLeft, moved: false };
  });
  scroller.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      scroller.setPointerCapture(e.pointerId);
      scroller.classList.add('is-drag');
    }
    if (drag.moved) scroller.scrollLeft = drag.left - dx;
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.moved) { swallow = true; setTimeout(() => { swallow = false; }, 0); }
    drag = null;
    scroller.classList.remove('is-drag');
  };
  scroller.addEventListener('pointerup', endDrag);
  scroller.addEventListener('pointercancel', endDrag);
  scroller.addEventListener('click', (e) => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);

  let entryTimer = 0;
  if (ctx.entry) entryTimer = setTimeout(() => focusEntry(ctx.entry, true), 120); // after the shell has focused the heading

  return {
    focusEntry: (id) => focusEntry(id),
    unmount() {
      alive = false;
      clearTimeout(entryTimer);
      clearHit();
      stop();
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (wf) wf.destroy();
      section.remove();
    },
  };
}
