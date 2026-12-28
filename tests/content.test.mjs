import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateProject, validateTrack, validateBook, validateFilm, validateEssay,
  loadContent, ContentError,
} from '../js/core/content.js';

const FILES = ['projects', 'music', 'books', 'films', 'essays'];
const read = (name) => readFileSync(new URL(`../content/${name}.json`, import.meta.url), 'utf8');
const real = Object.fromEntries(FILES.map((n) => [n, JSON.parse(read(n))]));

const goodProject = {
  id: 'demo', title: 'Demo', tier: 'catalog', status: 'idea', year: 2026,
  gist: 'a thing', tags: ['x'], repo: 'none',
};
const goodTrack = {
  id: 'demo', title: 'Demo', artist: 'Someone', category: 'Ambient',
  searchUrl: 'https://www.youtube.com/results?search_query=demo', annotation: null, story: null,
};
const goodEssay = { id: 'demo', title: 'Demo', date: '2026-01-01', tags: [], body: 'hi', status: 'draft' };

// ---- validators: shape ----
test('validators accept a minimal good entry', () => {
  assert.deepEqual(validateProject(goodProject), []);
  assert.deepEqual(validateTrack(goodTrack), []);
  assert.deepEqual(validateBook({ id: 'b', title: 'B' }), []);
  assert.deepEqual(validateFilm({ id: 'f', title: 'F' }), []);
  assert.deepEqual(validateEssay(goodEssay), []);
});

const cases = [
  ['project', validateProject, goodProject],
  ['track', validateTrack, goodTrack],
  ['book', validateBook, { id: 'b', title: 'B' }],
  ['film', validateFilm, { id: 'f', title: 'F' }],
  ['essay', validateEssay, goodEssay],
];
for (const [name, fn, good] of cases) {
  test(`${name}: rejects missing id`, () => {
    const { id, ...rest } = good;
    assert.ok(fn(rest).some((e) => /id/.test(e)));
  });
  test(`${name}: rejects missing title`, () => {
    const { title, ...rest } = good;
    assert.ok(fn(rest).some((e) => /title/.test(e)));
  });
  test(`${name}: rejects empty-string id and non-object input`, () => {
    assert.ok(fn({ ...good, id: '' }).some((e) => /id/.test(e)));
    assert.ok(fn(null).length > 0);
  });
}

// ---- validators: enums ----
test('project: rejects bad tier, status, concept, repo', () => {
  assert.ok(validateProject({ ...goodProject, tier: 'huge' }).some((e) => /tier/.test(e)));
  assert.ok(validateProject({ ...goodProject, status: 'done' }).some((e) => /status/.test(e)));
  assert.ok(validateProject({ ...goodProject, concept: 'nope' }).some((e) => /concept/.test(e)));
  assert.ok(validateProject({ ...goodProject, repo: 'secret' }).some((e) => /repo/.test(e)));
});

test('project: rejects bad year, gist and tags', () => {
  assert.ok(validateProject({ ...goodProject, year: '2026' }).some((e) => /year/.test(e)));
  assert.ok(validateProject({ ...goodProject, gist: '' }).some((e) => /gist/.test(e)));
  assert.ok(validateProject({ ...goodProject, tags: 'a' }).some((e) => /tags/.test(e)));
  assert.ok(validateProject({ ...goodProject, tags: [1] }).some((e) => /tags/.test(e)));
});

test('project: link only allowed when repo is public', () => {
  const link = 'https://github.com/biniyam69/x';
  assert.deepEqual(validateProject({ ...goodProject, repo: 'public', link }), []);
  assert.ok(validateProject({ ...goodProject, repo: 'private', link }).some((e) => /link/.test(e)));
  assert.ok(validateProject({ ...goodProject, repo: 'none', link }).some((e) => /link/.test(e)));
  assert.ok(validateProject({ ...goodProject, repo: 'public', link: 'not a url' }).some((e) => /link/.test(e)));
});

test('track: rejects bad category', () => {
  assert.ok(validateTrack({ ...goodTrack, category: 'Polka' }).some((e) => /category/.test(e)));
});

test('track: needs searchUrl, artist, and explicit annotation/story', () => {
  const { searchUrl, ...noSearch } = goodTrack;
  assert.ok(validateTrack(noSearch).some((e) => /searchUrl/.test(e)));
  const { artist, ...noArtist } = goodTrack;
  assert.ok(validateTrack(noArtist).some((e) => /artist/.test(e)));
  const { annotation, ...noAnn } = goodTrack;
  assert.ok(validateTrack(noAnn).some((e) => /annotation/.test(e)));
  const { story, ...noStory } = goodTrack;
  assert.ok(validateTrack(noStory).some((e) => /story/.test(e)));
});

test('track: youtubeId must look like a real 11-char id when present', () => {
  assert.deepEqual(validateTrack({ ...goodTrack, youtubeId: 'NlgmH5q9uNk' }), []);
  assert.ok(validateTrack({ ...goodTrack, youtubeId: 'short' }).some((e) => /youtubeId/.test(e)));
});

test('track: the three new categories are accepted', () => {
  for (const category of ['Hip-hop', 'R&B & soul', 'African music']) {
    assert.deepEqual(validateTrack({ ...goodTrack, category }), [], category);
  }
});

test('track: theme must be true when present', () => {
  assert.deepEqual(validateTrack({ ...goodTrack, theme: true }), []);
  for (const bad of [false, 'true', 1, null]) {
    assert.ok(validateTrack({ ...goodTrack, theme: bad }).some((e) => /theme/.test(e)), String(bad));
  }
});

test('track: beat needs bpm 40-220 and offset >= 0, and nothing else', () => {
  assert.deepEqual(validateTrack({ ...goodTrack, beat: { bpm: 107.3, offset: 0 } }), []);
  assert.deepEqual(validateTrack({ ...goodTrack, beat: { bpm: 40, offset: 12.5 } }), []);
  assert.deepEqual(validateTrack({ ...goodTrack, beat: { bpm: 220, offset: 0 } }), []);
  const bad = [
    { bpm: 39.9, offset: 0 }, { bpm: 220.1, offset: 0 }, { bpm: '107', offset: 0 },
    { bpm: NaN, offset: 0 }, { bpm: Infinity, offset: 0 }, { offset: 0 },
    { bpm: 107.3, offset: -0.1 }, { bpm: 107.3, offset: '0' }, { bpm: 107.3, offset: NaN },
    { bpm: 107.3 }, { bpm: 107.3, offset: 0, swing: 1 }, {}, null, [], 107.3, 'x',
  ];
  for (const beat of bad) {
    assert.ok(validateTrack({ ...goodTrack, beat }).some((e) => /beat/.test(e)), JSON.stringify(beat));
  }
});

test('book/film: reject bad status enum', () => {
  assert.ok(validateBook({ id: 'b', title: 'B', status: 'burned' }).some((e) => /status/.test(e)));
  assert.ok(validateFilm({ id: 'f', title: 'F', status: 'burned' }).some((e) => /status/.test(e)));
});

test('essay: rejects bad status and bad tags', () => {
  assert.ok(validateEssay({ ...goodEssay, status: 'secret' }).some((e) => /status/.test(e)));
  assert.ok(validateEssay({ ...goodEssay, tags: 'x' }).some((e) => /tags/.test(e)));
});

// ---- validators: unknown keys ----
test('project: a private project cannot smuggle in a github/repoUrl/metrics/client key', () => {
  for (const key of ['github', 'repoUrl', 'metrics', 'client']) {
    const errs = validateProject({ ...goodProject, repo: 'private', [key]: 'https://github.com/x/y' });
    assert.ok(errs.some((e) => e.includes(key) && /unknown/.test(e)), key);
  }
});

test('every validator rejects an unknown key', () => {
  for (const [name, fn, good] of cases) {
    const errs = fn({ ...good, surprise: 1 });
    assert.ok(errs.some((e) => /unknown key.*surprise/.test(e)), name);
  }
});

// ---- real content ----
test('every real content entry validates with zero errors', () => {
  const validators = {
    projects: validateProject, music: validateTrack, books: validateBook,
    films: validateFilm, essays: validateEssay,
  };
  for (const [file, fn] of Object.entries(validators)) {
    assert.ok(Array.isArray(real[file]), `${file}.json must be an array`);
    for (const entry of real[file]) {
      assert.deepEqual(fn(entry), [], `${file}.json entry "${entry && entry.id}"`);
    }
  }
});

test('ids are unique within each content file', () => {
  for (const file of FILES) {
    const ids = real[file].map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, `${file}.json has duplicate ids`);
  }
});

test('exactly four main projects: forj, blk, mindbridge, deepframe', () => {
  const main = real.projects.filter((p) => p.tier === 'main').map((p) => p.id).sort();
  assert.deepEqual(main, ['blk', 'deepframe', 'forj', 'mindbridge']);
});

test('main projects carry their concept animation key; catalog does not', () => {
  for (const p of real.projects) {
    if (p.tier === 'main') assert.equal(p.concept, p.id, p.id);
    else assert.equal(p.concept, undefined, p.id);
  }
});

test('catalog holds the sixteen listed projects', () => {
  const catalog = real.projects.filter((p) => p.tier === 'catalog');
  assert.equal(catalog.length, 16);
  assert.ok(catalog.some((p) => p.id === 'aeris' && p.status === 'idea'));
});

// The owner asked for three former clients to be dropped from the repo entirely, so the guard
// stores their names base64-encoded (never in plain text) and decodes them at test time.
const DROPPED = ['c2lnbmFsbHk=', 'Y2hpbGwteg==', 'cG93ZXIgdXAgcGxhemE='].map((b) => Buffer.from(b, 'base64').toString());
// case-insensitive; any run of spaces or hyphens (or none at all) between the words
const bannedRe = new RegExp(DROPPED.map((n) => n.split(/[\s-]+/).join('[\\s-]*')).join('|'), 'i');

test('the dropped-names guard tolerates case, spaces and hyphens', () => {
  for (const name of DROPPED) {
    const words = name.split(/[\s-]+/);
    for (const sep of ['', ' ', '-', '  ']) {
      assert.ok(bannedRe.test(words.join(sep)), `${sep.length} separator`);
      assert.ok(bannedRe.test(`x ${words.join(sep).toUpperCase()} y`), `upper, ${sep.length} separator`);
    }
  }
  assert.ok(!bannedRe.test('BLK tax services and Addition Plus'));
});

test('no entry, owner doc, spec or plan mentions the dropped names', () => {
  for (const file of FILES) assert.ok(!bannedRe.test(read(file)), `${file}.json`);
  const docs = ['docs/owner-questions.md', 'docs/superpowers/specs/2026-12-23-personal-universe-design.md',
    'docs/superpowers/plans/2026-12-23-personal-universe-wave1.md', 'README.md'];
  for (const f of docs) {
    assert.ok(!bannedRe.test(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')), f);
  }
});

test('no private-repo (or repo-less) project has a link', () => {
  for (const p of real.projects) {
    if (p.repo !== 'public') assert.equal(p.link, undefined, p.id);
    else assert.match(p.link, /^https:\/\/github\.com\//, p.id);
  }
});

test('books: the owner\'s eighteen, in his order, title and author only (no invented status, year or note)', () => {
  assert.deepEqual(real.books.map((b) => [b.title, b.author]), [
    ['The Brothers Karamazov', 'Fyodor Dostoevsky'],
    ['Crime and Punishment', 'Fyodor Dostoevsky'],
    ['Notes from Underground', 'Fyodor Dostoevsky'],
    ['The Stranger', 'Albert Camus'],
    ['Thus Spoke Zarathustra', 'Friedrich Nietzsche'],
    ['The Bacchae', 'Euripides'],
    ['Nineteen Eighty-Four (1984)', 'George Orwell'],
    ['Keep the Aspidistra Flying', 'George Orwell'],
    ['The Trial', 'Franz Kafka'],
    ['Meditations', 'Marcus Aurelius'],
    ['The Picture of Dorian Gray', 'Oscar Wilde'],
    ['The Count of Monte Cristo', 'Alexandre Dumas'],
    ['Thinking, Fast and Slow', 'Daniel Kahneman'],
    ['Influence', 'Robert Cialdini'],
    ['Behave', 'Robert Sapolsky'],
    ['The Psychology of Money', 'Morgan Housel'],
    ['The Design of Everyday Things', 'Don Norman'],
    ['The Creative Act', 'Rick Rubin'],
  ]);
  for (const b of real.books) assert.deepEqual(Object.keys(b), ['id', 'title', 'author'], b.id);
  assert.equal(new Set(real.books.map((b) => b.id)).size, real.books.length);
});

test('films and essays start empty', () => {
  assert.deepEqual(real.films, []);
  assert.deepEqual(real.essays, []);
});

test('music: eleven tracks, searchUrl always set, annotation/story null', () => {
  assert.equal(real.music.length, 11);
  for (const t of real.music) {
    assert.match(t.searchUrl, /^https:\/\/www\.youtube\.com\/results\?search_query=/, t.id);
    assert.equal(t.annotation, null, t.id);
    assert.equal(t.story, null, t.id);
  }
  const nin = real.music.find((t) => t.id === 'nin-deema');
  assert.equal(nin.category, 'Ethiopian music');
  assert.equal(nin.featuring, 'Magi Harun');
});

test('music: no track is the theme, so nothing plays until a visitor picks it; Angel keeps its beat', () => {
  assert.equal(real.music.filter((t) => 'theme' in t).length, 0);
  const angel = real.music.find((t) => t.id === 'angel');
  assert.equal(angel.title, 'Angel');
  assert.equal(angel.artist, 'Massive Attack');
  assert.equal(angel.category, 'Electronic');
  assert.equal(angel.beat.bpm, 107.3);
  assert.match(angel.youtubeId, /^[A-Za-z0-9_-]{11}$/);
});

test('music: the seven added tracks exist in their categories', () => {
  const want = {
    yarab: 'African music', 'dream-of-arrakis': 'Soundtracks', odysseus: 'Soundtracks',
    'cuban-links': 'Hip-hop', 'no-flockin': 'Hip-hop', 'fade-your-heart': 'R&B & soul', angel: 'Electronic',
  };
  for (const [id, category] of Object.entries(want)) {
    const t = real.music.find((x) => x.id === id);
    assert.ok(t, id);
    assert.equal(t.category, category, id);
  }
  assert.ok(!real.music.some((t) => /this is why/i.test(t.title)), 'This Is Why is not added');
});

test('loadContent rejects a music file with two theme tracks', async () => {
  const two = [real.music[0], real.music[1]].map((t) => ({ ...t, theme: true }));
  const f = fakeFetch({ 'music.json': { ok: true, status: 200, json: async () => two } });
  await assert.rejects(loadContent(f, 'content/'), (err) => err instanceof ContentError && err.file === 'music.json' && /two themes/.test(err.message));
});

// ---- loadContent ----
const fakeFetch = (overrides = {}, calls = []) => async (url) => {
  calls.push(url);
  const name = String(url).split('/').pop();
  if (name in overrides) return overrides[name];
  const key = name.replace('.json', '');
  return { ok: true, status: 200, json: async () => JSON.parse(read(key)) };
};

test('loadContent returns all five collections', async () => {
  const c = await loadContent(fakeFetch(), 'content/');
  assert.deepEqual(Object.keys(c).sort(), ['books', 'essays', 'films', 'music', 'projects']);
  assert.equal(c.projects.length, real.projects.length);
});

test('loadContent fetches relative to base and caches per fetchFn+base', async () => {
  const calls = [];
  const f = fakeFetch({}, calls);
  const a = await loadContent(f, 'content/');
  const b = await loadContent(f, 'content/');
  assert.equal(a, b);
  assert.equal(calls.length, 5);
  assert.ok(calls.every((u) => u.startsWith('content/')));
});

test('loadContent rejects with ContentError naming the file on 404', async () => {
  const f = fakeFetch({ 'music.json': { ok: false, status: 404, json: async () => ({}) } });
  await assert.rejects(loadContent(f, 'content/'), (err) => {
    assert.ok(err instanceof ContentError);
    assert.equal(err.file, 'music.json');
    assert.match(err.message, /music\.json/);
    return true;
  });
});

test('loadContent rejects with ContentError on a network failure', async () => {
  const f = async (url) => {
    if (String(url).endsWith('films.json')) throw new TypeError('offline');
    return fakeFetch()(url);
  };
  await assert.rejects(loadContent(f, 'content/'), (err) => err instanceof ContentError && err.file === 'films.json');
});

test('loadContent rejects when a file is not an array or fails validation', async () => {
  const notArray = fakeFetch({ 'books.json': { ok: true, status: 200, json: async () => ({}) } });
  await assert.rejects(loadContent(notArray, 'content/'), (err) => err instanceof ContentError && err.file === 'books.json');
  const bad = fakeFetch({ 'projects.json': { ok: true, status: 200, json: async () => [{ id: 'x' }] } });
  await assert.rejects(loadContent(bad, 'content/'), (err) => err instanceof ContentError && err.file === 'projects.json');
});

test('a failed load is not cached', async () => {
  let fail = true;
  const f = async (url) => {
    if (fail && String(url).endsWith('music.json')) return { ok: false, status: 500, json: async () => ({}) };
    return fakeFetch()(url);
  };
  await assert.rejects(loadContent(f, 'content/'));
  fail = false;
  const c = await loadContent(f, 'content/');
  assert.equal(c.music.length, 11);
});
