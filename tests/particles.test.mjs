import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleText, stepParticle } from '../js/worlds/entrance/particles.js';

// alpha masks are one byte per pixel, row-major (w*h)
function mask(w, h, on) {
  const m = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) m[y * w + x] = 255;
  return m;
}

test('sampleText returns points only where alpha > 128', () => {
  const m = mask(10, 10, (x) => x >= 5);
  const pts = sampleText(m, 10, 10, 1);
  assert.equal(pts.length, 50);
  assert.ok(pts.every((p) => p.x >= 5));
});

test('sampleText treats alpha 128 as empty and 129 as filled', () => {
  const m = new Uint8ClampedArray(2);
  m[0] = 128;
  m[1] = 129;
  assert.deepEqual(sampleText(m, 2, 1, 1), [{ x: 1, y: 0 }]);
});

test('sampleText respects step', () => {
  const full = mask(12, 12, () => true);
  const pts = sampleText(full, 12, 12, 3);
  assert.equal(pts.length, 16);
  assert.ok(pts.every((p) => p.x % 3 === 0 && p.y % 3 === 0));
});

test('sampleText on an empty mask returns nothing', () => {
  assert.deepEqual(sampleText(new Uint8ClampedArray(25), 5, 5, 1), []);
});

test('stepParticle springs toward home with no pointer', () => {
  const p = { x: 0, y: 0, vx: 0, vy: 0, hx: 100, hy: 50 };
  const before = Math.hypot(p.hx - p.x, p.hy - p.y);
  for (let i = 0; i < 10; i++) stepParticle(p, null, 1 / 60);
  assert.ok(Math.hypot(p.hx - p.x, p.hy - p.y) < before);
  assert.ok(p.vx > 0 && p.vy > 0);
});

test('stepParticle returns the same particle', () => {
  const p = { x: 1, y: 1, vx: 0, vy: 0, hx: 0, hy: 0 };
  assert.equal(stepParticle(p, null, 1 / 60), p);
});

test('stepParticle is pushed away from a pointer inside r', () => {
  const p = { x: 100, y: 100, vx: 0, vy: 0, hx: 100, hy: 100 };
  stepParticle(p, { x: 90, y: 100, r: 50 }, 1 / 60);
  assert.ok(p.vx > 0, 'pushed away along +x');
  assert.ok(Math.abs(p.vy) < 1e-9);
});

test('stepParticle ignores a pointer outside r', () => {
  const p = { x: 100, y: 100, vx: 0, vy: 0, hx: 100, hy: 100 };
  stepParticle(p, { x: 10, y: 100, r: 50 }, 1 / 60);
  assert.equal(p.vx, 0);
  assert.equal(p.x, 100);
});

test('stepParticle survives a pointer exactly on the particle', () => {
  const p = { x: 5, y: 5, vx: 0, vy: 0, hx: 5, hy: 5 };
  stepParticle(p, { x: 5, y: 5, r: 40 }, 1 / 60);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.vx));
});

test('stepParticle comes to rest at home (|v| < 0.01 after 300 steps)', () => {
  const p = { x: 10, y: 200, vx: 0, vy: 0, hx: 120, hy: 80 };
  for (let i = 0; i < 300; i++) stepParticle(p, null, 1 / 60);
  assert.ok(Math.hypot(p.vx, p.vy) < 0.01, `speed ${Math.hypot(p.vx, p.vy)}`);
  assert.ok(Math.hypot(p.hx - p.x, p.hy - p.y) < 0.5);
});

test('stepParticle settles after being scattered by a pointer', () => {
  const p = { x: 100, y: 100, vx: 0, vy: 0, hx: 100, hy: 100 };
  for (let i = 0; i < 20; i++) stepParticle(p, { x: 95, y: 100, r: 60 }, 1 / 60);
  assert.ok(Math.abs(p.x - 100) > 1, 'got displaced');
  for (let i = 0; i < 300; i++) stepParticle(p, null, 1 / 60);
  assert.ok(Math.hypot(p.vx, p.vy) < 0.01);
});

test('stepParticle caps dt at 0.05', () => {
  const a = { x: 0, y: 0, vx: 0, vy: 0, hx: 100, hy: 0 };
  const b = { ...a };
  stepParticle(a, null, 5);
  stepParticle(b, null, 0.05);
  assert.deepEqual(a, b);
});
