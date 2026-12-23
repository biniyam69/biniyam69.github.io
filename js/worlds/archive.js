// The archive: a record store at night. Music is a shelf of generated sleeves; books and films are empty shelves for later.
// All copy comes from content/*.json (set with textContent, never innerHTML). Audio only ever goes through ctx.player.
import { MUSIC_CATEGORIES } from '../core/content.js';
import { matches, sleeveArt } from './archive/shelf.js';

const HIT_MS = 2000;
const SVG = 'http://www.w3.org/2000/svg';

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function sv(tag, attrs) {
  const n = document.createElementNS(SVG, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const byline = (t) => [t.artist, t.featuring && `feat. ${t.featuring}`].filter(Boolean).join(' ');
const names = (t) => `${t.title} by ${byline(t)}`;

function artSvg(track) {
  const { palette, shapes } = sleeveArt(track.id, track.category);
  const svg = sv('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'xMidYMid slice', class: 'art', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(sv('rect', { width: 100, height: 100, fill: palette.bg }));
  for (const s of shapes) svg.append(sv(s.t, s.a));
  return { svg, palette };
}

function emptyShelf(text, spines = 4) {
  const box = h('div', 'empty');
  const row = h('div', 'ghosts');
  row.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < spines; i++) row.append(h('span', `ghost g${i % 4}`));
  box.append(row, h('div', 'plank'), h('p', 'empty-copy', text));
  return box;
}

function otherShelf(id, title, blurb, items, line) {
  const sec = h('section', 'block');
  sec.setAttribute('aria-labelledby', id);
  const hd = h('h2', 'block-h', title);
  hd.id = id;
  sec.append(hd);
  if (!items.length) {
    sec.append(emptyShelf("shelf's empty for now", 5), h('p', 'shelf-blurb', blurb));
    return sec;
  }
  const ul = h('ul', 'spines');
  for (const it of items) {
    const li = h('li', 'spine');
    li.append(h('b', '', it.title), h('span', '', line(it)));
    ul.append(li);
  }
  sec.append(ul, h('div', 'plank'));
  return sec;
}

export async function mount(root, ctx) {
  const html = document.documentElement;
  const music = Array.isArray(ctx.content && ctx.content.music) ? ctx.content.music : [];
  const books = Array.isArray(ctx.content && ctx.content.books) ? ctx.content.books : [];
  const films = Array.isArray(ctx.content && ctx.content.films) ? ctx.content.films : [];
  const player = ctx.player;
  const reducedNow = () => (html.dataset.motion ? html.dataset.motion === 'reduced' : ctx.reduced);
  const catTotal = (c) => music.filter((t) => t.category === c).length;

  const section = h('section', 'archive');
  section.dataset.worldRoot = '';
  const head = h('header', 'a-head');
  head.append(
    h('p', 'a-kicker', `open late / ${plural(music.length, 'record')} on the music shelf`),
    h('h1', '', ctx.world.title),
    h('p', 'a-sub', ctx.world.description),
  );
  section.append(head);

  /* ---------- music: controls ---------- */
  const shelf = h('section', 'block');
  shelf.setAttribute('aria-labelledby', 'a-h-music');
  const shelfH = h('h2', 'block-h', 'music / side a');
  shelfH.id = 'a-h-music';

  const chipBar = h('div', 'chips');
  chipBar.setAttribute('role', 'group');
  chipBar.setAttribute('aria-label', 'filter by category');
  const chips = new Map();
  let cat = 'all';
  let query = '';
  for (const c of ['all', ...MUSIC_CATEGORIES]) {
    const b = h('button', 'chip', c);
    b.type = 'button';
    b.append(h('span', 'n', String(c === 'all' ? music.length : catTotal(c))));
    b.addEventListener('click', () => { cat = c; apply(); });
    chips.set(c, b);
    chipBar.append(b);
  }

  const tools = h('div', 'tools');
  const searchLabel = h('label', 'find');
  const searchText = h('span', 'sr-only', 'search this shelf by title or artist');
  const search = h('input');
  search.type = 'search';
  search.placeholder = 'search title or artist';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.addEventListener('input', () => { query = search.value; apply(); });
  searchLabel.append(searchText, search);
  const random = h('button', 'btn btn-lime pull', 'pull a random record');
  random.type = 'button';
  tools.append(searchLabel, random);

  const count = h('p', 'count');
  count.setAttribute('role', 'status');
  const said = h('p', 'sr-only');
  said.setAttribute('role', 'status');

  const list = h('ul', 'crate');
  list.setAttribute('aria-labelledby', 'a-h-music');
  const emptyMsg = h('div', 'crate-empty');
  emptyMsg.hidden = true;
  shelf.append(shelfH, chipBar, tools, count, said, list, emptyMsg);
  section.append(shelf);

  /* ---------- sleeves ---------- */
  const items = new Map(); // id -> { track, li, sleeve, notesBtn, badge }
  for (const t of music) {
    const { svg, palette } = artSvg(t);
    const li = h('li', 'slot');
    li.dataset.id = t.id;
    li.style.setProperty('--s-a', palette.a);
    li.style.setProperty('--s-b', palette.b);
    li.style.setProperty('--s-band', palette.band);
    li.style.setProperty('--s-ink', palette.ink);

    const stack = h('div', 'stack');
    const record = h('div', 'record');
    record.setAttribute('aria-hidden', 'true');
    record.append(h('div', 'a-disc'));

    const sleeve = h('button', 'sleeve');
    sleeve.type = 'button';
    const badge = h('span', 'badge');
    badge.setAttribute('aria-hidden', 'true');
    const text = h('span', 'cover');
    text.append(h('span', 's-title', t.title), h('span', 's-artist', byline(t)));
    const tag = h('span', 's-cat', t.category);
    tag.setAttribute('aria-hidden', 'true');
    sleeve.append(svg, tag, badge, text);
    sleeve.addEventListener('click', () => tap(t));
    stack.append(record, sleeve);

    const notesBtn = h('button', 'notes-btn', 'liner notes');
    notesBtn.type = 'button';
    notesBtn.setAttribute('aria-expanded', 'false');
    notesBtn.setAttribute('aria-label', `liner notes for ${t.title}`);
    notesBtn.addEventListener('click', () => (openId === t.id ? closeNotes() : openNotes(t.id)));

    li.append(stack, h('div', 'plank'), notesBtn);
    list.append(li);
    items.set(t.id, { track: t, li, sleeve, notesBtn, badge });
  }

  /* ---------- liner notes panel (sits under the row of the open sleeve) ---------- */
  const panelLi = h('li', 'notes-row');
  panelLi.hidden = true;
  const panel = h('section', 'notes');
  panelLi.append(panel);
  list.append(panelLi);
  let openId = null;
  let playBtn = null;

  const metaRow = (dl, k, v) => {
    if (v === undefined || v === null || v === '') return;
    const d = h('div', 'kv');
    d.append(h('dt', '', k), h('dd', '', String(v)));
    dl.append(d);
  };
  function fillPanel(t) {
    const title = h('h3', '', t.title);
    title.id = 'a-notes-title';
    panel.setAttribute('aria-labelledby', title.id);
    const close = h('button', 'x', 'close');
    close.type = 'button';
    close.setAttribute('aria-label', `close liner notes for ${t.title}`);
    close.addEventListener('click', () => closeNotes(true));
    const dl = h('dl', 'facts');
    metaRow(dl, 'artist', byline(t));
    metaRow(dl, 'year', t.year);
    metaRow(dl, 'country', t.country);
    metaRow(dl, 'language', t.language);
    metaRow(dl, 'category', t.category);
    const note = (label, val) => {
      const p = h('div', `note${val ? '' : ' soon'}`);
      p.append(h('h4', '', label), h('p', '', val || 'notes coming soon'));
      return p;
    };
    playBtn = h('button', 'btn btn-lime play');
    playBtn.type = 'button';
    playBtn.addEventListener('click', () => tap(t));
    const yt = h('a', 'yt', 'find it on YouTube ↗');
    yt.href = t.searchUrl;
    yt.target = '_blank';
    yt.rel = 'noopener';
    yt.setAttribute('aria-label', `find ${t.title} on YouTube (opens in a new tab)`);
    const acts = h('div', 'acts');
    acts.append(playBtn, yt);
    const main = h('div', 'n-main');
    main.append(title, dl, acts);
    const text = h('div', 'n-text');
    text.append(note('annotation', t.annotation), note('story', t.story));
    panel.replaceChildren(close, main, text);
    paintPlayer();
  }

  function placePanel() {
    const it = items.get(openId);
    if (!it || it.li.hidden) { panelLi.hidden = true; return; }
    // the panel goes after the last sleeve of the open sleeve's row (rows come from the grid's column count)
    const cols = getComputedStyle(list).gridTemplateColumns.split(' ').length;
    const shown = [...items.values()].map((i) => i.li).filter((l) => !l.hidden);
    const at = shown.indexOf(it.li);
    const last = shown[Math.min(shown.length - 1, (Math.floor(at / cols) + 1) * cols - 1)];
    if (last.nextElementSibling !== panelLi) last.after(panelLi); // moving it restarts the slide-in, so only move when needed
    panelLi.hidden = false;
  }

  function openNotes(id, scroll = true) {
    const it = items.get(id);
    if (!it) return;
    if (openId && items.has(openId)) items.get(openId).notesBtn.setAttribute('aria-expanded', 'false');
    openId = id;
    it.notesBtn.setAttribute('aria-expanded', 'true');
    for (const [k, v] of items) v.li.classList.toggle('is-open', k === id);
    fillPanel(it.track);
    placePanel();
    panel.classList.remove('in');
    void panel.offsetWidth; // restart the slide-in for the new record
    panel.classList.add('in');
    if (scroll) panelLi.scrollIntoView({ block: 'nearest', behavior: reducedNow() ? 'auto' : 'smooth' });
  }
  function closeNotes(refocus = false) {
    if (!openId) return;
    const it = items.get(openId);
    it.notesBtn.setAttribute('aria-expanded', 'false');
    it.li.classList.remove('is-open');
    openId = null;
    panelLi.hidden = true;
    if (refocus) it.sleeve.focus({ preventScroll: true });
  }
  panelLi.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeNotes(true); } });

  /* ---------- player: sleeves show what the shell player is doing ---------- */
  function tap(t) { // always a click, so it may turn sound on
    const cur = player.current();
    if (cur && cur.id === t.id && player.state() !== 'idle') player.toggle(true);
    else player.play(t, true);
    openNotes(t.id);
  }
  function paintPlayer() {
    const cur = player.current();
    const st = player.state();
    for (const [id, it] of items) {
      const mine = Boolean(cur) && cur.id === id;
      const on = mine && (st === 'playing' || st === 'loading');
      const out = mine && st !== 'idle';
      it.li.classList.toggle('is-out', out);
      it.li.classList.toggle('is-spin', on);
      it.badge.textContent = on ? 'now playing' : out ? 'paused' : '';
      it.sleeve.setAttribute('aria-label', `${on ? 'pause' : 'play'} ${names(it.track)}`);
    }
    if (playBtn && openId) {
      const mine = cur && cur.id === openId;
      const on = mine && (st === 'playing' || st === 'loading');
      playBtn.textContent = on ? 'pause' : mine && st === 'paused' ? 'resume' : 'play';
      playBtn.setAttribute('aria-label', `${playBtn.textContent} ${items.get(openId).track.title}`);
    }
  }
  const offPlayer = player.on('change', paintPlayer);

  /* ---------- filtering ---------- */
  const visible = () => music.filter((t) => (cat === 'all' || t.category === cat) && matches(t, query));
  function apply() {
    const show = new Set(visible().map((t) => t.id));
    for (const [id, it] of items) it.li.hidden = !show.has(id);
    for (const [k, b] of chips) b.setAttribute('aria-pressed', String(k === cat));
    const n = show.size;
    const filtered = cat !== 'all' || query.trim() !== '';
    count.textContent = filtered ? `${n} of ${plural(music.length, 'record')}` : plural(n, 'record');
    random.disabled = n === 0;
    const none = n === 0;
    emptyMsg.hidden = !none;
    if (none) {
      const shelfEmpty = cat !== 'all' && catTotal(cat) === 0;
      emptyMsg.replaceChildren(shelfEmpty
        ? emptyShelf('nothing on this shelf yet', 4)
        : h('p', 'empty-copy', music.length ? 'nothing matches that. try fewer letters, or clear the filter.' : 'nothing on this shelf yet'));
    }
    if (openId) placePanel();
  }

  /* ---------- books + films ---------- */
  section.append(
    otherShelf('a-h-books', 'books', 'books i read will stand here.', books, (b) => [b.author, b.year].filter(Boolean).join(', ')),
    otherShelf('a-h-films', 'films', 'films i watch will stand here.', films, (f) => [f.director, f.year].filter(Boolean).join(', ')),
  );
  root.append(section);
  apply();
  paintPlayer();

  /* ---------- focus + highlight ---------- */
  let alive = true;
  let hitTimer = 0;
  let hitEl = null;
  function clearHit() {
    clearTimeout(hitTimer);
    if (hitEl) hitEl.classList.remove('is-hit');
    hitEl = null;
  }
  function reveal(id, { focus, initial = false } = {}) {
    const it = items.get(id);
    if (!it || !alive) return false;
    if (it.li.hidden) {
      cat = 'all';
      query = '';
      search.value = '';
      apply();
    }
    openNotes(id, false);
    it.li.scrollIntoView({ behavior: reducedNow() || initial ? 'auto' : 'smooth', block: 'center' });
    clearHit();
    hitEl = it.li;
    it.li.classList.add('is-hit');
    hitTimer = setTimeout(clearHit, HIT_MS);
    if (focus) it.sleeve.focus({ preventScroll: true });
    return true;
  }
  const focusEntry = (id, initial = false) => reveal(id, { focus: true, initial });

  random.addEventListener('click', () => {
    const pool = visible();
    if (!pool.length) return;
    const others = pool.filter((t) => !hitEl || t.id !== hitEl.dataset.id);
    const t = (others.length ? others : pool)[Math.floor(Math.random() * (others.length || pool.length))];
    reveal(t.id, { focus: false });
    said.textContent = '';
    setTimeout(() => { said.textContent = `pulled ${names(t)}. liner notes are open.`; }, 60);
  });

  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { if (openId) placePanel(); }) : null;
  if (ro) ro.observe(list);

  // paused while the tab is hidden: the spin is a CSS animation, so one class stops it
  const onVis = () => section.classList.toggle('is-away', document.hidden);
  document.addEventListener('visibilitychange', onVis);
  onVis();

  let entryTimer = 0;
  if (ctx.entry) entryTimer = setTimeout(() => focusEntry(ctx.entry, true), 120); // after the shell has focused the heading

  return {
    focusEntry: (id) => { focusEntry(id); },
    unmount() {
      alive = false;
      clearTimeout(entryTimer);
      clearHit();
      offPlayer();
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      section.remove();
    },
  };
}
