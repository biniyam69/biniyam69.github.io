import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fold, matches, hashStr, makeRng, paletteFor, PALETTES, sleeveArt } from '../js/worlds/archive/shelf.js';
import { MUSIC_CATEGORIES } from '../js/core/content.js';

const voyage = { id: 'voyage-voyage', title: 'Voyage, Voyage', artist: 'Desireless', category: 'Synth-pop' };
const ella = { id: 'ella-elle-la', title: "Ella, elle l'a", artist: 'France Gall', category: 'Synth-pop' };
const nin = { id: 'nin-deema', title: 'Nin Deema', artist: 'Ali Birraa', featuring: 'Magi Harun', category: 'Ethiopian music' };
const nuit = { id: 'nuit-de-folie', title: 'Nuit de folie', artist: 'Début de Soirée', category: 'Synth-pop' };

test('fold lowercases, strips accents and apostrophes, collapses punctuation', () => {
  assert.equal(fold('Début de Soirée'), 'debut de soiree');
  assert.equal(fold("Ella, elle l'a"), 'ella elle la');
  assert.equal(fold('  VOYAGE!! '), 'voyage');
  assert.equal(fold(undefined), '');
  assert.equal(fold(null), '');
});

test('matches is case- and accent-insensitive across title, artist and featuring', () => {
  assert.ok(matches(voyage, 'VOYAGE'));
  assert.ok(matches(voyage, 'desireless'));
  assert.ok(matches(nuit, 'debut'));
  assert.ok(matches(nuit, 'DÉBUT DE SOIRÉE'));
  assert.ok(matches(nin, 'magi'));
  assert.ok(matches(ella, 'elle la'));
  assert.ok(matches(ella, "elle l'a"));
});

test('matches needs every word; an empty query matches everything', () => {
  assert.ok(matches(voyage, 'voyage desireless'));
  assert.ok(!matches(voyage, 'voyage gall'));
  assert.ok(!matches(voyage, 'zzz'));
  assert.ok(matches(voyage, ''));
  assert.ok(matches(voyage, '   '));
  assert.ok(matches(voyage, '!!!')); // punctuation-only folds to empty, so it filters nothing
});

test('matches does not search category or other fields', () => {
  assert.ok(!matches(voyage, 'synth'));
});

test('hashStr is stable and spreads different ids', () => {
  assert.equal(hashStr('nin-deema'), hashStr('nin-deema'));
  const hs = new Set(['voyage-voyage', 'nuit-de-folie', 'ella-elle-la', 'nin-deema'].map(hashStr));
  assert.equal(hs.size, 4);
  assert.ok(Number.isInteger(hashStr('x')) && hashStr('x') >= 0);
});

test('makeRng is deterministic and stays in [0, 1)', () => {
  const a = makeRng(42);
  const b = makeRng(42);
  for (let i = 0; i < 50; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test('every music category has a palette, and unknown ones fall back', () => {
  for (const c of MUSIC_CATEGORIES) assert.ok(PALETTES[c], `palette for ${c}`);
  assert.ok(paletteFor('Made up'));
  assert.equal(paletteFor('Made up'), paletteFor(undefined));
});

function hue(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return { h: 0, s: 0 };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d / max };
}

test('no palette color is pink or magenta', () => {
  const all = [...Object.values(PALETTES), paletteFor('?')];
  for (const p of all) {
    for (const c of [p.bg, p.a, p.b, p.c, p.band, p.ink]) {
      assert.match(c, /^#[0-9a-f]{6}$/i);
      const { h, s } = hue(c);
      assert.ok(!(s > 0.2 && h >= 285 && h <= 345), `${c} looks pink/magenta`);
    }
  }
});

test('sleeveArt is deterministic from the id', () => {
  assert.deepEqual(sleeveArt('nin-deema', 'Ethiopian music'), sleeveArt('nin-deema', 'Ethiopian music'));
});

test('different ids give different art, and the palette follows the category', () => {
  const ids = ['voyage-voyage', 'nuit-de-folie', 'ella-elle-la', 'nin-deema'];
  const arts = ids.map((id) => JSON.stringify(sleeveArt(id, 'Synth-pop').shapes));
  assert.equal(new Set(arts).size, ids.length);
  assert.equal(sleeveArt('voyage-voyage', 'Synth-pop').palette, PALETTES['Synth-pop']);
  assert.equal(sleeveArt('nin-deema', 'Ethiopian music').palette, PALETTES['Ethiopian music']);
});

test('sleeveArt returns drawable shapes that stay on the 100x100 sleeve', () => {
  const motifs = new Set();
  for (let i = 0; i < 80; i++) {
    const art = sleeveArt(`record-${i}`, MUSIC_CATEGORIES[i % MUSIC_CATEGORIES.length]);
    motifs.add(art.motif);
    assert.ok(art.shapes.length >= 3, 'has shapes');
    for (const s of art.shapes) {
      assert.ok(['circle', 'rect', 'path'].includes(s.t), s.t);
      assert.ok(s.a && typeof s.a.fill === 'string' && /^#[0-9a-f]{6}$/i.test(s.a.fill), 'fill is a palette color');
      if (s.t === 'circle') {
        assert.ok(s.a.cx >= 0 && s.a.cx <= 100 && s.a.cy >= 0 && s.a.cy <= 100 && s.a.r > 0);
      }
    }
  }
  assert.ok(motifs.size >= 4, `several motifs appear (${[...motifs]})`);
});
