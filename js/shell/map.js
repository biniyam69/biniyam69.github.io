// Universe map: the worlds as a constellation, plus say-hi links. Doubles as mobile nav.
import { WORLDS, parseHash } from '../core/router.js';
import { createOverlay } from './overlay.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createMap({ dialog, nav, trigger, calm, prefs, onMotionChange }) {
  const overlay = createOverlay(dialog, { fallback: trigger });
  const visible = Object.values(WORLDS).filter((w) => !w.hidden);
  const hub = visible.find((w) => w.id === 'entrance');
  const ring = visible.filter((w) => w.id !== 'entrance');

  // hub in the middle, the rest on a circle, lines hub->each plus around the ring
  const pos = { [hub.id]: [50, 50] };
  ring.forEach((w, i) => {
    const a = (-90 + (360 / ring.length) * i) * (Math.PI / 180);
    pos[w.id] = [50 + 36 * Math.cos(a), 50 + 36 * Math.sin(a)];
  });

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const edges = [
    ...ring.map((w) => [hub.id, w.id, 'hub']),
    ...ring.map((w, i) => [w.id, ring[(i + 1) % ring.length].id, '']),
  ];
  for (const [a, b, cls] of edges) {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', pos[a][0]); line.setAttribute('y1', pos[a][1]);
    line.setAttribute('x2', pos[b][0]); line.setAttribute('y2', pos[b][1]);
    if (cls) line.setAttribute('class', cls);
    svg.append(line);
  }
  nav.append(svg);

  const links = new Map();
  for (const w of visible) {
    const a = document.createElement('a');
    a.className = w.id === hub.id ? 'node hub' : 'node';
    a.href = w.id === 'entrance' ? '#/' : `#/${w.id}`;
    a.style.setProperty('--x', `${pos[w.id][0]}%`);
    a.style.setProperty('--y', `${pos[w.id][1]}%`);
    a.style.setProperty('--c', w.theme.accent);
    const star = document.createElement('i');
    star.className = 'star';
    const label = document.createElement('span');
    label.textContent = w.title;
    a.append(star, label);
    if (!w.ready) {
      const soon = document.createElement('small');
      soon.textContent = 'still building';
      a.append(soon);
    }
    a.addEventListener('click', () => overlay.close({ restore: parseHash(location.hash).world === w.id }));
    links.set(w.id, a);
    nav.append(a);
  }

  const syncCalm = () => {
    const forced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    calm.setAttribute('aria-pressed', String(forced || prefs.get('motion') === 'reduced'));
    calm.disabled = forced;
  };
  calm.addEventListener('click', () => {
    prefs.set('motion', prefs.get('motion') === 'reduced' ? 'auto' : 'reduced');
    syncCalm();
    onMotionChange();
  });

  let currentId = null;
  function setCurrent(id) {
    currentId = id;
    for (const [wid, a] of links) {
      if (wid === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  const open = (from) => {
    syncCalm();
    overlay.open(from);
    const target = links.get(currentId) || links.get('entrance');
    if (target) target.focus({ preventScroll: true });
  };
  trigger.addEventListener('click', () => open(trigger));

  return {
    open,
    close: overlay.close,
    isOpen: overlay.isOpen,
    toggle: (from) => (overlay.isOpen() ? overlay.close() : open(from)),
    setCurrent,
  };
}
