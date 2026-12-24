import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORLDS, parseHash, toHash } from '../js/core/router.js';
import { createPrefs } from '../js/core/prefs.js';
import { buildIndex, search } from '../js/core/search.js';

const real = Object.fromEntries(
  ['projects', 'music', 'books', 'films', 'essays'].map((n) => [
    n, JSON.parse(readFileSync(new URL(`../content/${n}.json`, import.meta.url), 'utf8')),
  ]),
);

// ---- router ----

test('WORLDS has the seven worlds with the right readiness', () => {
  assert.deepEqual(
    Object.keys(WORLDS).sort(),
    ['archive', 'entrance', 'lab', 'mind', 'origins', 'playground', 'secret'],
  );
  for (const [id, w] of Object.entries(WORLDS)) {
    assert.equal(w.id, id);
    assert.equal(typeof w.title, 'string');
    assert.equal(typeof w.description, 'string');
    assert.equal(typeof w.ready, 'boolean');
    assert.match(w.theme.bg, /^#[0-9a-f]{6}$/i);
    assert.match(w.theme.accent, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(WORLDS.origins.ready, false);
  assert.equal(WORLDS.mind.ready, false);
  assert.equal(WORLDS.lab.ready, true);
  assert.equal(WORLDS.archive.ready, true);
});

test('parseHash: empty and root go to the entrance', () => {
  assert.deepEqual(parseHash(''), { world: 'entrance', entry: null });
  assert.deepEqual(parseHash('#'), { world: 'entrance', entry: null });
  assert.deepEqual(parseHash('#/'), { world: 'entrance', entry: null });
  assert.deepEqual(parseHash(undefined), { world: 'entrance', entry: null });
});

test('parseHash: known worlds, with and without entry', () => {
  assert.deepEqual(parseHash('#/lab'), { world: 'lab', entry: null });
  assert.deepEqual(parseHash('#/archive?entry=nin-deema'), { world: 'archive', entry: 'nin-deema' });
});

test('parseHash: unknown world falls back to the entrance', () => {
  assert.deepEqual(parseHash('#/nowhere'), { world: 'entrance', entry: null });
  assert.deepEqual(parseHash('#/nowhere?entry=x'), { world: 'entrance', entry: null });
});

test('parseHash: malformed percent-encoding does not throw', () => {
  assert.deepEqual(parseHash('#/archive?entry=%E0%A4%A'), { world: 'archive', entry: null });
});

test('toHash builds hashes', () => {
  assert.equal(toHash('entrance'), '#/');
  assert.equal(toHash('lab'), '#/lab');
  assert.equal(toHash('archive', 'nin-deema'), '#/archive?entry=nin-deema');
  assert.equal(toHash('archive', 'a b&c'), '#/archive?entry=a%20b%26c');
});

test('toHash and parseHash round-trip', () => {
  for (const world of Object.keys(WORLDS)) {
    assert.deepEqual(parseHash(toHash(world)), { world, entry: null });
  }
  for (const entry of ['nin-deema', 'a b&c', 'début/é?x=1']) {
    assert.deepEqual(parseHash(toHash('archive', entry)), { world: 'archive', entry });
  }
});

// ---- prefs ----

function fakeStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    raw: m,
  };
}

test('prefs defaults', () => {
  const p = createPrefs(fakeStorage());
  assert.deepEqual(p.all(), { sound: false, muted: false, motion: 'auto', lastWorld: 'entrance', shipitBest: 0 });
  assert.equal(p.get('sound'), false);
  assert.equal(p.get('motion'), 'auto');
});

test('prefs persist through storage under one JSON key', () => {
  const s = fakeStorage();
  const a = createPrefs(s);
  a.set('sound', true);
  a.set('shipitBest', 42);
  assert.deepEqual([...s.raw.keys()], ['universe-prefs']);
  assert.equal(JSON.parse(s.raw.get('universe-prefs')).shipitBest, 42);
  const b = createPrefs(s);
  assert.equal(b.get('sound'), true);
  assert.equal(b.get('shipitBest'), 42);
  assert.equal(b.get('lastWorld'), 'entrance');
});

test('prefs: muted defaults to false and persists across visits', () => {
  const s = fakeStorage();
  assert.equal(createPrefs(s).get('muted'), false);
  createPrefs(s).set('muted', true);
  assert.equal(JSON.parse(s.raw.get('universe-prefs')).muted, true);
  assert.equal(createPrefs(s).get('muted'), true);
  assert.equal(createPrefs(fakeStorage({ 'universe-prefs': '{"muted":"yes"}' })).get('muted'), false, 'wrong type ignored');
});

test('prefs ignore unknown keys', () => {
  const s = fakeStorage();
  const p = createPrefs(s);
  assert.doesNotThrow(() => p.set('nope', 1));
  assert.equal(p.get('nope'), undefined);
  assert.equal('nope' in p.all(), false);
  assert.equal(s.raw.has('universe-prefs'), false);
});

test('prefs tolerate corrupt stored JSON', () => {
  const p = createPrefs(fakeStorage({ 'universe-prefs': '{not json' }));
  assert.deepEqual(p.all(), { sound: false, muted: false, motion: 'auto', lastWorld: 'entrance', shipitBest: 0 });
});

test('prefs survives a throwing storage', () => {
  const bad = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('quota'); },
  };
  let p;
  assert.doesNotThrow(() => { p = createPrefs(bad); });
  assert.equal(p.get('sound'), false);
  assert.doesNotThrow(() => p.set('sound', true));
  assert.equal(p.get('sound'), true); // in-memory fallback
  assert.equal(p.all().sound, true);
});

test('prefs survives a missing storage', () => {
  const p = createPrefs(null);
  p.set('motion', 'reduced');
  assert.equal(p.get('motion'), 'reduced');
});

// ---- search ----

const content = {
  projects: [
    { id: 'forj', title: 'Forj', tier: 'main', status: 'prototype', year: 2026, gist: 'a forge for ideas', tags: ['tools', 'ai'], repo: 'none' },
    { id: 'deep', title: 'Deepframe', tier: 'main', status: 'idea', year: 2026, gist: 'depth things', tags: ['video'], repo: 'none' },
    { id: 'blk', title: 'Black Box', tier: 'catalog', status: 'idea', year: 2025, gist: 'dark', tags: ['synth'], repo: 'none' },
  ],
  music: [
    { id: 'nuit', title: 'Nuit de folie', artist: 'Début de Soirée', category: 'Synth-pop', searchUrl: 'https://x.test/', annotation: null, story: null },
    { id: 'vv', title: 'Voyage, Voyage', artist: 'Desireless', category: 'Synth-pop', searchUrl: 'https://x.test/', annotation: null, story: null },
    { id: 'ghost', title: 'Ghost Song', artist: 'Someone', featuring: 'Forj Guest', category: 'Ambient', searchUrl: 'https://x.test/', annotation: null, story: null },
    { id: 'sub', title: 'The Voyage Home', artist: 'Else', category: 'Ambient', searchUrl: 'https://x.test/', annotation: null, story: null },
  ],
  books: [{ id: 'b1', title: 'Dune', author: 'Frank Herbert' }],
  films: [{ id: 'f1', title: 'Solaris', director: 'Andrei Tarkovsky', year: 1972 }],
  essays: [{ id: 'e1', title: 'On Shipping', date: '2026-01-02', status: 'public', body: '' }],
};
const idx = buildIndex(content);
const flat = (groups) => groups.flatMap((g) => g.items.map((i) => i.id));

test('search folds accents (both directions)', () => {
  assert.deepEqual(flat(search(idx, 'debut')), ['nuit']);
  assert.deepEqual(flat(search(idx, 'DÉBUT soiree')), ['nuit']);
  assert.deepEqual(flat(search(idx, 'folie')), ['nuit']);
});

test('search ignores punctuation', () => {
  assert.deepEqual(flat(search(idx, 'voyage, voyage')).slice(0, 1), ['vv']);
  assert.ok(flat(search(idx, '!!voyage??')).includes('vv'));
});

test('search ranks title prefix above substring', () => {
  const ids = flat(search(idx, 'voyage'));
  assert.equal(ids[0], 'vv');
  assert.ok(ids.indexOf('vv') < ids.indexOf('sub'));
  assert.ok(ids.includes('sub'));
});

test('search ranks title matches above tag/artist/featuring matches', () => {
  const ids = flat(search(idx, 'forj'));
  assert.equal(ids[0], 'forj'); // title match (lab)
  assert.ok(ids.includes('ghost')); // featuring match, ranked below
  assert.deepEqual(flat(search(idx, 'desireless')), ['vv']); // artist
  assert.deepEqual(flat(search(idx, 'synth')).sort(), ['blk', 'nuit', 'vv'].sort()); // tag + category
});

test('search requires all terms (AND)', () => {
  assert.deepEqual(flat(search(idx, 'voyage desireless')), ['vv']);
  assert.deepEqual(flat(search(idx, 'voyage tarkovsky')), []);
});

test('empty or blank query returns no groups', () => {
  assert.deepEqual(search(idx, ''), []);
  assert.deepEqual(search(idx, '   '), []);
  assert.deepEqual(search(idx, '?!'), []);
  assert.deepEqual(search(idx, undefined), []);
});

test('no-hit query returns []', () => {
  assert.deepEqual(search(idx, 'zzzzqqq'), []);
});

test('results are grouped by world with kinds and subtitles', () => {
  const expected = [
    ['Forj', 'lab', { id: 'forj', title: 'Forj', subtitle: 'a forge for ideas', world: 'lab', kind: 'project' }],
    ['Voyage, Voyage', 'archive', { id: 'vv', title: 'Voyage, Voyage', subtitle: 'Desireless', world: 'archive', kind: 'track' }],
    ['Dune', 'archive', { id: 'b1', title: 'Dune', subtitle: 'Frank Herbert', world: 'archive', kind: 'book' }],
    ['Solaris', 'archive', { id: 'f1', title: 'Solaris', subtitle: 'Andrei Tarkovsky, 1972', world: 'archive', kind: 'film' }],
    ['On Shipping', 'mind', { id: 'e1', title: 'On Shipping', subtitle: '2026-01-02', world: 'mind', kind: 'essay' }],
  ];
  for (const [query, world, item] of expected) {
    const group = search(idx, query).find((g) => g.world === world);
    assert.ok(group, `${query}: expected a ${world} group`);
    assert.deepEqual(group.items.find((i) => i.id === item.id), item);
  }
});

test('a query spanning worlds returns one group per world, items tagged with that world', () => {
  const groups = search(idx, 'forj'); // lab project + archive track featuring "Forj Guest"
  assert.deepEqual(groups.map((g) => g.world), ['lab', 'archive']);
  for (const g of groups) for (const i of g.items) assert.equal(i.world, g.world);
});

test('search respects limit', () => {
  const total = (g) => g.reduce((n, x) => n + x.items.length, 0);
  assert.equal(total(search(idx, 'o', 3)), 3);
});

test('buildIndex tolerates missing lists and works on real content', () => {
  assert.deepEqual(search(buildIndex({}), 'x'), []);
  const real_ = buildIndex(real);
  const groups = search(real_, real.music[0].title.slice(0, 4));
  assert.ok(groups.some((g) => g.world === 'archive'));
  const proj = search(real_, real.projects[0].title);
  assert.ok(proj.some((g) => g.world === 'lab' && g.items.some((i) => i.id === real.projects[0].id)));
});

test('apostrophes join words: l\'a folds to "la", so "elle la" matches by the word, not a substring of "ella"', () => {
  const track = (id, title) => ({ id, title, artist: 'X', category: 'Ambient', searchUrl: 'https://x.test/', annotation: null, story: null });
  // decoy comes first in content order and only matches "la" as a substring of "ella"
  const i = buildIndex({ music: [track('decoy', 'Ella, elle'), track('real', "Ella, elle l'a")] });
  assert.deepEqual(flat(search(i, 'elle la')), ['real', 'decoy']);
  assert.deepEqual(flat(search(i, "elle l'a")), ['real', 'decoy']);
});

test('apostrophe titles are found by the apostrophe-less query (straight and curly)', () => {
  const track = (id, title) => ({ id, title, artist: 'X', category: 'Ambient', searchUrl: 'https://x.test/', annotation: null, story: null });
  const i = buildIndex({ music: [track('dont', "Don't Stop"), track('curly', 'Don’t Look Back'), track('other', 'Donut Stop')] });
  assert.deepEqual(flat(search(i, 'dont')).sort(), ['curly', 'dont']);
  assert.deepEqual(flat(search(i, 'dont stop')), ['dont']);
  assert.deepEqual(flat(search(i, "don't stop")), ['dont']);
});

test('search finds a project by a word that only appears in its gist', () => {
  assert.deepEqual(flat(search(idx, 'forge')), ['forj']);
  assert.deepEqual(flat(search(idx, 'depth')), ['deep']);
  // a title hit still outranks a gist-only hit
  const withGist = buildIndex({ projects: [
    { id: 'g', title: 'Gist only', gist: 'mentions a lighthouse', tags: [] },
    { id: 't', title: 'Lighthouse', gist: 'unrelated', tags: [] },
  ] });
  assert.deepEqual(flat(search(withGist, 'lighthouse')), ['t', 'g']);
});

test('the real projects are searchable by gist words (tax, EEG, drone)', () => {
  const real_ = buildIndex(real);
  for (const q of ['tax', 'EEG', 'drone']) assert.ok(flat(search(real_, q)).length > 0, q);
});
