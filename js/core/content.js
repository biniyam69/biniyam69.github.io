// Content layer: schemas (as validators) and the loader for content/*.json.
// Validators return an array of error strings; an empty array means valid.

export const TIERS = ['main', 'catalog'];
export const STATUSES = ['idea', 'prototype', 'shipped'];
export const CONCEPTS = ['forj', 'blk', 'mindbridge', 'deepframe'];
export const REPOS = ['public', 'private', 'none'];
export const MUSIC_CATEGORIES = [
  'Classical', 'Electronic', 'Synth-pop', 'Ethiopian music',
  'Soundtracks', 'Ambient', 'Experimental', 'Personal discoveries',
  'Hip-hop', 'R&B & soul', 'African music',
];
export const BOOK_STATUSES = ['want', 'reading', 'read'];
export const FILM_STATUSES = ['want', 'watched'];
export const ESSAY_STATUSES = ['draft', 'public'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isYear = (v) => Number.isInteger(v) && v >= 1000 && v <= 3000;
const isHttpUrl = (v) => {
  if (typeof v !== 'string') return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

function base(e, allowed) {
  if (!isObj(e)) return { errors: ['entry must be an object'], ok: false };
  const errors = [];
  for (const key of Object.keys(e)) {
    if (!allowed.includes(key)) errors.push(`unknown key "${key}"`);
  }
  if (!isStr(e.id)) errors.push('id is required (non-empty string)');
  if (!isStr(e.title)) errors.push('title is required (non-empty string)');
  return { errors, ok: true };
}

function checkEnum(errors, e, key, allowed, { required = false } = {}) {
  if (e[key] === undefined) {
    if (required) errors.push(`${key} is required (one of ${allowed.join(', ')})`);
  } else if (!allowed.includes(e[key])) {
    errors.push(`${key} must be one of ${allowed.join(', ')}`);
  }
}

function checkOptionalStr(errors, e, key) {
  if (e[key] !== undefined && !isStr(e[key])) errors.push(`${key} must be a non-empty string when present`);
}

function checkOptionalYear(errors, e) {
  if (e.year !== undefined && !isYear(e.year)) errors.push('year must be an integer year when present');
}

function checkTags(errors, e, { required = false } = {}) {
  if (e.tags === undefined) {
    if (required) errors.push('tags is required (array of strings)');
  } else if (!Array.isArray(e.tags) || !e.tags.every(isStr)) {
    errors.push('tags must be an array of non-empty strings');
  }
}

const PROJECT_KEYS = ['id', 'title', 'tier', 'status', 'year', 'gist', 'tags', 'concept', 'repo', 'link'];
const TRACK_KEYS = [
  'id', 'title', 'artist', 'featuring', 'category', 'year', 'language', 'country',
  'youtubeId', 'searchUrl', 'annotation', 'story', 'theme', 'beat',
];
const BOOK_KEYS = ['id', 'title', 'author', 'year', 'status', 'note'];
const FILM_KEYS = ['id', 'title', 'director', 'year', 'status', 'note'];
const ESSAY_KEYS = ['id', 'title', 'date', 'tags', 'body', 'status'];

export function validateProject(p) {
  const { errors, ok } = base(p, PROJECT_KEYS);
  if (!ok) return errors;
  checkEnum(errors, p, 'tier', TIERS, { required: true });
  checkEnum(errors, p, 'status', STATUSES, { required: true });
  checkEnum(errors, p, 'repo', REPOS, { required: true });
  checkEnum(errors, p, 'concept', CONCEPTS);
  if (!isYear(p.year)) errors.push('year is required (integer)');
  if (!isStr(p.gist)) errors.push('gist is required (non-empty string)');
  checkTags(errors, p, { required: true });
  if (p.link !== undefined) {
    if (p.repo !== 'public') errors.push('link is only allowed when repo is "public"');
    else if (!isHttpUrl(p.link)) errors.push('link must be an http(s) URL');
  }
  return errors;
}

const inRange = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;

export function validateTrack(t) {
  const { errors, ok } = base(t, TRACK_KEYS);
  if (!ok) return errors;
  if (!isStr(t.artist)) errors.push('artist is required (non-empty string)');
  checkEnum(errors, t, 'category', MUSIC_CATEGORIES, { required: true });
  checkOptionalStr(errors, t, 'featuring');
  checkOptionalStr(errors, t, 'language');
  checkOptionalStr(errors, t, 'country');
  checkOptionalYear(errors, t);
  if (t.youtubeId !== undefined && !(typeof t.youtubeId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(t.youtubeId))) {
    errors.push('youtubeId must be an 11-character YouTube video id when present');
  }
  if (!isHttpUrl(t.searchUrl)) errors.push('searchUrl is required (http(s) URL)');
  for (const key of ['annotation', 'story']) {
    if (t[key] === undefined) errors.push(`${key} is required (string or null)`);
    else if (t[key] !== null && typeof t[key] !== 'string') errors.push(`${key} must be a string or null`);
  }
  if (t.theme !== undefined && t.theme !== true) errors.push('theme must be true when present');
  const b = t.beat;
  if (b !== undefined && !(isObj(b) && Object.keys(b).every((k) => k === 'bpm' || k === 'offset')
    && inRange(b.bpm, 40, 220) && inRange(b.offset, 0, 1e9))) {
    errors.push('beat must be { bpm: 40 to 220, offset: seconds, 0 or more } and nothing else');
  }
  return errors;
}

export function validateBook(b) {
  const { errors, ok } = base(b, BOOK_KEYS);
  if (!ok) return errors;
  checkOptionalStr(errors, b, 'author');
  checkOptionalYear(errors, b);
  checkEnum(errors, b, 'status', BOOK_STATUSES);
  checkOptionalStr(errors, b, 'note');
  return errors;
}

export function validateFilm(f) {
  const { errors, ok } = base(f, FILM_KEYS);
  if (!ok) return errors;
  checkOptionalStr(errors, f, 'director');
  checkOptionalYear(errors, f);
  checkEnum(errors, f, 'status', FILM_STATUSES);
  checkOptionalStr(errors, f, 'note');
  return errors;
}

export function validateEssay(e) {
  const { errors, ok } = base(e, ESSAY_KEYS);
  if (!ok) return errors;
  checkEnum(errors, e, 'status', ESSAY_STATUSES, { required: true });
  checkTags(errors, e);
  if (e.date !== undefined && !(typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date))) {
    errors.push('date must be YYYY-MM-DD when present');
  }
  if (typeof e.body !== 'string') errors.push('body is required (Markdown-lite string)');
  return errors;
}

export class ContentError extends Error {
  constructor(file, detail) {
    super(`content/${file}: ${detail}`);
    this.name = 'ContentError';
    this.file = file;
  }
}

const SOURCES = [
  ['projects', validateProject],
  ['music', validateTrack],
  ['books', validateBook],
  ['films', validateFilm],
  ['essays', validateEssay],
];

async function loadFile(fetchFn, base, key, validate) {
  const file = `${key}.json`;
  let res;
  try {
    res = await fetchFn(`${base}${file}`);
  } catch (err) {
    throw new ContentError(file, `could not fetch (${err && err.message ? err.message : err})`);
  }
  if (!res || !res.ok) throw new ContentError(file, `HTTP ${res ? res.status : 'no response'}`);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new ContentError(file, 'not valid JSON');
  }
  if (!Array.isArray(data)) throw new ContentError(file, 'expected a JSON array');
  const seen = new Set();
  for (const [i, entry] of data.entries()) {
    const errs = validate(entry);
    if (errs.length) throw new ContentError(file, `entry ${i} (${entry && entry.id}): ${errs.join('; ')}`);
    if (seen.has(entry.id)) throw new ContentError(file, `duplicate id "${entry.id}"`);
    seen.add(entry.id);
  }
  if (key === 'music' && data.filter((t) => t.theme).length > 1) throw new ContentError(file, 'at most one track may have theme: true');
  return data;
}

// Cached per (fetchFn, base) so tests with fake fetches never share state.
const cache = new WeakMap();

export function loadContent(fetchFn = fetch, base = 'content/') {
  let perFetch = cache.get(fetchFn);
  if (!perFetch) {
    perFetch = new Map();
    cache.set(fetchFn, perFetch);
  }
  if (perFetch.has(base)) return perFetch.get(base);
  const pending = Promise.all(SOURCES.map(([key, validate]) => loadFile(fetchFn, base, key, validate)))
    .then((lists) => Object.fromEntries(SOURCES.map(([key], i) => [key, lists[i]])));
  perFetch.set(base, pending);
  pending.catch(() => perFetch.delete(base));
  return pending;
}
