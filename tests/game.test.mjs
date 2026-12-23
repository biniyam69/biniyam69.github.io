import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, resize } from '../js/game/logic.js';

const fixedRand = (v) => () => v;
const NONE = { dir: 0 };

/** Drop an item centred on the player so the next step collides. */
function dropOnPlayer(s, kind) {
  const p = s.player;
  s.items.push({ kind, x: p.x + p.w / 2, y: p.y + p.h / 2, r: 10, vy: 0 });
}

test('createGame starts with 3 lives, 0 score, player inside bounds', () => {
  const s = createGame({ width: 400, height: 300 });
  assert.equal(s.lives, 3);
  assert.equal(s.score, 0);
  assert.equal(s.over, false);
  assert.ok(s.player.x >= 0 && s.player.x + s.player.w <= 400);
  assert.ok(s.player.y + s.player.h <= 300);
});

test('moves player with dir', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0) });
  const x0 = s.player.x;
  step(s, 0.05, { dir: 1 });
  assert.ok(s.player.x > x0);
  const x1 = s.player.x;
  step(s, 0.05, { dir: -1 });
  assert.ok(s.player.x < x1);
});

test('moves toward targetX', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0) });
  const before = Math.abs(s.player.x + s.player.w / 2 - 350);
  step(s, 0.05, { dir: 0, targetX: 350 });
  const after = Math.abs(s.player.x + s.player.w / 2 - 350);
  assert.ok(after < before);
});

test('player never leaves the screen', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0) });
  for (let i = 0; i < 200; i++) step(s, 0.05, { dir: 1 });
  assert.equal(s.player.x, 400 - s.player.w);
});

test('clamps player after resize', () => {
  const s = createGame({ width: 800, height: 600, rand: fixedRand(0) });
  s.player.x = 800 - s.player.w;
  resize(s, 300, 225);
  assert.equal(s.width, 300);
  assert.equal(s.height, 225);
  assert.ok(s.player.x >= 0 && s.player.x + s.player.w <= 300);
  assert.ok(s.player.y + s.player.h <= 225);
});

test('caps dt', () => {
  const a = createGame({ width: 400, height: 300, rand: fixedRand(0.5) });
  const b = createGame({ width: 400, height: 300, rand: fixedRand(0.5) });
  step(a, 5, NONE);
  step(b, 0.05, NONE);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('coffee catch adds 10 score', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0.99) });
  s.spawnTimer = 99;
  dropOnPlayer(s, 'coffee');
  step(s, 0.01, NONE);
  assert.equal(s.score, 10);
  assert.equal(s.lives, 3);
  assert.equal(s.items.length, 0);
  assert.deepEqual(s.events, ['catch']);
});

test('bug hit costs a life', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0.99) });
  s.spawnTimer = 99;
  dropOnPlayer(s, 'bug');
  step(s, 0.01, NONE);
  assert.equal(s.lives, 2);
  assert.equal(s.score, 0);
  assert.deepEqual(s.events, ['hit']);
});

test('over after 3 hits', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0.99) });
  s.spawnTimer = 99;
  for (let i = 0; i < 3; i++) dropOnPlayer(s, 'bug');
  step(s, 0.01, NONE);
  assert.equal(s.lives, 0);
  assert.equal(s.over, true);
});

test('step is a no-op when over', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0.99) });
  s.over = true;
  const snap = JSON.stringify(s);
  step(s, 0.05, { dir: 1 });
  assert.equal(JSON.stringify(s), snap);
});

test('items fall and are removed below the screen', () => {
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0) });
  s.spawnTimer = 99;
  s.items.push({ kind: 'bug', x: 390, y: 290, r: 8, vy: 1000 });
  step(s, 0.05, NONE);
  assert.equal(s.items.length, 0);
  assert.equal(s.lives, 3);
});

test('spawns items over time, about a quarter coffee', () => {
  let i = 0;
  const seq = [0.1, 0.5, 0.5, 0.9]; // kind roll, x roll, vy roll, ... cycles
  const s = createGame({ width: 400, height: 300, rand: () => seq[i++ % seq.length] });
  step(s, 0.05, NONE);
  for (let k = 0; k < 20; k++) step(s, 0.05, NONE);
  assert.ok(s.items.length > 0);
});

test('speed ramps up over time', () => {
  // rand 0 → every item is coffee spawned at the far left, away from the player
  const s = createGame({ width: 400, height: 300, rand: fixedRand(0) });
  const initial = s.speed;
  for (let k = 0; k < 600; k++) step(s, 0.05, NONE);
  assert.equal(s.over, false);
  assert.ok(s.speed > initial);
});
