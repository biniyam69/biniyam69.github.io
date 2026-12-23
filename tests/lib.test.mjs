import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextIndex } from '../js/lib/cycle.js';
import { createKonami } from '../js/lib/konami.js';

const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

test('nextIndex wraps at the end', () => {
  assert.equal(nextIndex(2, 3), 0);
});

test('nextIndex advances', () => {
  assert.equal(nextIndex(0, 3), 1);
});

test('konami fires once on the full sequence', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  SEQ.forEach(feed);
  assert.equal(hits, 1);
});

test('konami letters are case-insensitive', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  [...SEQ.slice(0, 8), 'B', 'A'].forEach(feed);
  assert.equal(hits, 1);
});

test('konami recovers after a wrong key', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  ['ArrowUp', 'x', ...SEQ].forEach(feed);
  assert.equal(hits, 1);
});

test('konami recovers when a wrong key is itself a sequence start', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  ['ArrowUp', 'ArrowUp', ...SEQ].forEach(feed);
  assert.equal(hits, 1);
});

test('konami fires again on a second full sequence', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  [...SEQ, ...SEQ].forEach(feed);
  assert.equal(hits, 2);
});

test('konami fires with an extra leading ArrowUp (up x3)', () => {
  let hits = 0;
  const feed = createKonami(() => hits++);
  ['ArrowUp', ...SEQ].forEach(feed);
  assert.equal(hits, 1);
});
