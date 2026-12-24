// The shell: routing, world mounting, transitions, global keys.
import { loadContent } from './core/content.js';
import { WORLDS, parseHash, toHash } from './core/router.js';
import { createPrefs } from './core/prefs.js';
import { createKonami } from './lib/konami.js';
import { createTransition } from './shell/transition.js';
import { createMap } from './shell/map.js';
import { createPlayer } from './shell/player.js';

const $ = (sel) => document.querySelector(sel);
const root = document.documentElement;
const worldEl = $('#world');
const metaDesc = $('meta[name="description"]');
const metaTheme = $('meta[name="theme-color"]');

const prefs = createPrefs();
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => motionQuery.matches || prefs.get('motion') === 'reduced';
const syncMotion = () => { root.dataset.motion = reduced() ? 'reduced' : 'full'; };
syncMotion();
motionQuery.addEventListener('change', syncMotion);

/* content (loaded once, shared by every world) */
let content = null;
let contentPromise = null;
function getContent() {
  if (!contentPromise) {
    contentPromise = loadContent().then((c) => {
      content = c;
      player.setTracks(c.music);
      return c;
    });
    contentPromise.catch(() => { contentPromise = null; });
  }
  return contentPromise;
}

/* shell pieces */
const player = createPlayer({ dock: $('#player'), prefs });
const transition = createTransition($('#warp'), { reduced });

const soundBtn = $('#btn-sound');
const paintSound = () => soundBtn.setAttribute('aria-pressed', String(player.sound()));
soundBtn.addEventListener('click', () => player.setSound(!player.sound()));
player.on('change', paintSound);
paintSound();

// first tap or key (not Esc) loads the angel theme; on release, so the tap's own click lands first
const GESTURES = ['pointerup', 'keyup'];
function firstGesture(e) {
  if (e.key === 'Escape') return;
  for (const t of GESTURES) removeEventListener(t, firstGesture, true);
  import('./shell/theme.js').then((m) => m.start(player, prefs, getContent)).catch((err) => { console.error(err); arm(); });
}
const arm = () => GESTURES.forEach((t) => addEventListener(t, firstGesture, true));
arm();

const map = createMap({
  dialog: $('#map'), nav: $('#map-nodes'), trigger: $('#btn-map'), calm: $('#btn-calm'), prefs,
  onMotionChange: syncMotion,
});
// search loads on first use: it stays out of the cold-load budget
let searchUi = null;
let searchLoad = null;
let index = null;
function loadSearch() {
  if (!searchLoad) {
    searchLoad = Promise.all([import('./shell/search-ui.js'), import('./core/search.js')]).then(([ui, core]) => {
      searchUi = ui.createSearchUI({
        dialog: $('#search'), input: $('#search-input'), results: $('#search-results'),
        status: $('#search-status'), trigger: $('#btn-search'),
        getIndex: () => {
          if (!content) return null;
          if (!index) index = core.buildIndex(content);
          return index;
        },
        navigate: (w, e) => navigate(w, e),
      });
      return searchUi;
    });
    searchLoad.catch((err) => { searchLoad = null; console.error('search failed to load', err); });
  }
  return searchLoad;
}
async function openSearch(from = document.activeElement) {
  const ui = await loadSearch().catch(() => null);
  if (ui) ui.open(from);
}
const toggleSearch = (from = document.activeElement) => (searchUi && searchUi.isOpen() ? searchUi.close() : openSearch(from));
const searchOpen = () => Boolean(searchUi && searchUi.isOpen());
$('#btn-search').addEventListener('click', (e) => openSearch(e.currentTarget));
if (/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)) $('#kbd-search').textContent = '⌘K';

/* world plumbing */
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

function applyTheme(world) {
  root.dataset.world = world.id;
  root.dataset.tone = luminance(world.theme.bg) > 0.6 ? 'light' : 'dark';
  root.style.setProperty('--world-bg', world.theme.bg);
  root.style.setProperty('--world-accent', world.theme.accent);
  metaTheme.content = world.theme.bg;
}

function applyMeta(world) {
  document.title = world.id === 'entrance' ? 'biniyam — a personal universe' : `${world.title} — biniyam`;
  metaDesc.content = world.description;
  $('#where').textContent = world.title;
  map.setCurrent(world.id);
}

function loadCss(name) {
  const href = `css/worlds/${name}.css`;
  // bare class names: only the current world's sheet stays live
  for (const l of document.querySelectorAll('link[data-world]')) l.disabled = l.dataset.world !== name;
  if (document.querySelector(`link[data-world="${name}"]`)) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.world = name;
    const done = () => resolve(); // a missing stylesheet should not block the world
    link.onload = done;
    link.onerror = done;
    setTimeout(done, 4000);
    document.head.append(link);
  });
}

function announce(text) {
  const live = $('#announcer');
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 60);
}

function focusHeading() {
  const h1 = worldEl.querySelector('h1');
  if (!h1) { worldEl.focus({ preventScroll: true }); return; }
  if (!h1.hasAttribute('tabindex')) h1.tabIndex = -1;
  h1.focus({ preventScroll: true });
}

function showError(err, retry) {
  const section = document.createElement('section');
  section.dataset.worldRoot = '';
  section.className = 'shell-error';
  section.style.cssText = 'max-width:560px;margin:0 auto;padding:18vh 24px 40px;text-align:center';
  const h1 = document.createElement('h1');
  h1.textContent = 'something broke';
  h1.style.cssText = 'font:900 clamp(32px,8vw,56px)/1 var(--display);text-transform:lowercase;margin:0 0 14px';
  const p = document.createElement('p');
  p.style.color = 'var(--ink-2)';
  p.textContent = err && err.name === 'ContentError'
    ? `i couldn't load the content (${err.file}). check your connection and try again.`
    : "this world didn't load. check your connection and try again.";
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-lime';
  btn.style.marginTop = '12px';
  btn.textContent = 'try again';
  btn.addEventListener('click', retry);
  section.append(h1, p, btn);
  worldEl.replaceChildren(section);
}

/* router */
let current = null; // { id, inst } while a world is mounted
let token = 0;
let queue = Promise.resolve();

async function teardown() {
  if (current && current.inst) {
    try { current.inst.unmount(); } catch (err) { console.error('world unmount failed', err); }
  }
  current = null;
  worldEl.replaceChildren();
}

async function show(route, my, first) {
  if (my !== token) return; // superseded while queued
  const world = WORLDS[route.world];

  if (current && current.inst && current.id === world.id) {
    // same world, new ?entry=
    if (route.entry && current.inst.focusEntry) current.inst.focusEntry(route.entry);
    return;
  }

  map.close({ restore: false });
  if (searchUi) searchUi.close({ restore: false });
  if (!first) await transition.cover(world.theme);
  if (my !== token) return;

  await teardown();
  applyTheme(world);
  applyMeta(world);
  scrollTo({ top: 0, behavior: 'instant' });

  const retry = () => { queue = queue.then(run).catch((e) => console.error(e)); };
  const run = async () => {
    if (my !== token) return; // a newer navigation owns the mount now
    worldEl.replaceChildren();
    try {
      const file = world.ready ? world.id : 'soon';
      const [mod] = await Promise.all([
        import(`./worlds/${file}.js`),
        loadCss(file),
        world.ready ? getContent() : null,
      ]);
      if (my !== token) return; // user moved on while this was loading
      const ctx = {
        content, prefs, player, reduced: reduced(), entry: route.entry, world,
        navigate: (w, e) => navigate(w, e),
      };
      const inst = await mod.mount(worldEl, ctx);
      if (my !== token) { inst.unmount(); return; } // superseded during mount
      current = { id: world.id, inst };
    } catch (err) {
      console.error(err);
      if (my !== token) return;
      showError(err, retry);
      current = { id: world.id, inst: null };
    }
    focusHeading();
    announce(world.title);
  };
  await run();
  await transition.reveal();
}

function render(first = false) {
  const my = ++token;
  const route = parseHash(location.hash);
  queue = queue.then(() => show(route, my, first)).catch((err) => console.error(err));
  prefs.set('lastWorld', route.world);
}

function navigate(world, entry) {
  const target = toHash(world, entry);
  if (location.hash === target) {
    if (entry && current && current.inst && current.inst.focusEntry) current.inst.focusEntry(entry);
    return;
  }
  location.hash = target;
}

addEventListener('hashchange', () => {
  // in-page anchors (e.g. the skip link) are not routes
  if (location.hash && !location.hash.startsWith('#/')) return;
  render();
});
$('.skip').addEventListener('click', (e) => { e.preventDefault(); focusHeading(); });

/* global keys */
const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const konami = createKonami(() => {
  if (!reduced()) import('./confetti.js').then((m) => m.burst()).catch((err) => console.error(err));
});

addEventListener('keydown', (e) => {
  if (isTyping(e.target)) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); toggleSearch(); }
    return;
  }
  konami(e.key);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (map.isOpen()) map.close({ restore: false });
    toggleSearch();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/' && !map.isOpen() && !searchOpen()) {
    e.preventDefault();
    openSearch();
  } else if ((e.key === 'm' || e.key === 'M') && !searchOpen()) {
    map.toggle();
  }
});

/* go */
console.log(
  '%cbiniyam%c  you opened devtools. respect. there are no secrets in here, just static files and a konami code. say hi: odolbiniyam@gmail.com',
  'background:#D4FF3A;color:#0B0B0F;font-weight:900;padding:2px 8px;border-radius:6px', 'color:inherit',
);

render(true);
getContent().catch(() => {}); // warm it up; worlds report failures themselves
