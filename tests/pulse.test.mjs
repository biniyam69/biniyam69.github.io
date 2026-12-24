import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatEnvelope, tapOffset, createClock, DISC_CSS } from '../js/shell/pulse.js';

const BPM = 107.3;
const SPB = 60 / BPM;

test('beatEnvelope peaks at 1 on the offset and on every beat after it', () => {
  for (const offset of [0, 0.25, 3.1]) {
    for (const k of [0, 1, 2, 7, 100, 1000]) {
      assert.equal(beatEnvelope(offset + k * SPB, BPM, offset), 1, `offset ${offset}, beat ${k}`);
    }
  }
});

test('beatEnvelope decays monotonically within a beat, to near 0 before the next', () => {
  for (const k of [0, 3, 250]) {
    let prev = Infinity;
    for (let i = 0; i < 100; i++) {
      const v = beatEnvelope(k * SPB + (i / 100) * SPB, BPM, 0);
      assert.ok(v >= 0 && v <= 1, `in range at ${i}`);
      assert.ok(v < prev, `strictly falling at step ${i} of beat ${k}`);
      prev = v;
    }
    assert.ok(beatEnvelope(k * SPB + SPB * 0.999, BPM, 0) < 0.01, 'near 0 just before the next beat');
  }
});

test('beatEnvelope is 0 before the offset', () => {
  assert.equal(beatEnvelope(0, BPM, 2), 0);
  assert.equal(beatEnvelope(1.999, BPM, 2), 0);
  assert.equal(beatEnvelope(-5, BPM, 0), 0);
  assert.equal(beatEnvelope(2, BPM, 2), 1);
});

test('beatEnvelope gives 0 for junk instead of NaN', () => {
  for (const [t, bpm, offset] of [[NaN, BPM, 0], [1, NaN, 0], [1, 0, 0], [1, -60, 0], [Infinity, BPM, 0], [1, BPM, NaN]]) {
    assert.equal(beatEnvelope(t, bpm, offset), 0, JSON.stringify([t, bpm, offset]));
  }
});

test('beatEnvelope repeats every 60/bpm seconds', () => {
  for (const t of [0.05, 0.2, 0.41, 12.345]) {
    assert.ok(Math.abs(beatEnvelope(t, BPM, 0) - beatEnvelope(t + 5 * SPB, BPM, 0)) < 1e-9, String(t));
  }
});

test('tapOffset finds the beat phase from taps, wrapping around the beat boundary', () => {
  const phase = 0.2;
  const taps = Array.from({ length: 8 }, (_, i) => 30 + phase + i * SPB + (i % 2 ? 0.01 : -0.01));
  const off = tapOffset(taps, BPM);
  assert.ok(Math.abs(off - ((30 + phase) % SPB)) < 0.005, `got ${off}`);
  // taps straddling a beat (half a hair early, half late) must not average to half a beat off
  const edge = Array.from({ length: 8 }, (_, i) => 10 * SPB + i * SPB + (i % 2 ? 0.01 : -0.01));
  const e = tapOffset(edge, BPM);
  assert.ok(e < 0.005 || SPB - e < 0.005, `edge got ${e}`);
  assert.ok(off >= 0 && off < SPB);
  assert.equal(tapOffset([], BPM), null);
});

/* ---------- createClock: player time between getCurrentTime() reports ---------- */

// frames at a jittery 8-41 ms, like a busy (or headless) browser
function frameTimes(ms, seed = 7) {
  const out = [];
  let x = seed;
  for (let t = 1000; t < 1000 + ms;) {
    x = (x * 16807) % 2147483647;
    t += 8 + (x % 34);
    out.push(t);
  }
  return out;
}

test('createClock follows a fine-grained clock exactly', () => {
  let truth = 0;
  const c = createClock(() => truth);
  for (const now of frameTimes(3000)) {
    truth = (now - 1000) / 1000;
    assert.ok(Math.abs(c(now) - truth) < 1e-9);
  }
});

test('createClock on a coarse 0.25 s clock never runs ahead and soon lags by under a frame', () => {
  let truth = 0;
  const c = createClock(() => Math.floor(truth / 0.25) * 0.25);
  let worst = 0;
  for (const now of frameTimes(6000)) {
    truth = 5 + (now - 1000) / 1000;
    const est = c(now);
    assert.ok(est <= truth + 1e-9, `ahead of the real clock at ${truth}`);
    if (truth > 7) worst = Math.max(worst, truth - est);
  }
  assert.ok(worst < 0.017, `lag ${worst}`);
});

test('createClock follows seeks both ways and holds a stalled clock', () => {
  let raw = 10;
  const c = createClock(() => raw);
  assert.equal(c(1000), 10);
  assert.ok(Math.abs(c(1100) - 10.1) < 1e-9, 'extrapolates between reports');
  raw = 2; // seek back
  assert.equal(c(1116), 2);
  raw = 40; // seek forward
  assert.equal(c(1132), 40);
  assert.ok(Math.abs(c(4000) - 40.35) < 1e-9, 'a stalled clock is held 0.35 s past its last report');
  assert.equal(c(9000), c(4000), 'and stays held, however long the stall');
});

test('createClock.reset re-anchors on the next report', () => {
  let raw = 3;
  const c = createClock(() => raw);
  c(1000);
  c.reset();
  raw = 3; // same value after a pause: must not extrapolate from the old anchor
  assert.equal(c(9000), 3);
});

test('the dock disc rule follows --beat (default 0), stays small, goes static under reduced motion, and is lime', () => {
  assert.match(DISC_CSS, /var\(--beat,0\)/);
  const scale = /scale:calc\(1 \+ var\(--beat,0\)\*([\d.]+)\)/.exec(DISC_CSS);
  assert.ok(scale && 1 + Number(scale[1]) <= 1.06 + 1e-9, 'scale stays at or under 1.06');
  assert.match(DISC_CSS, /html\[data-motion=reduced\] \.disc\{scale:none;box-shadow:none\}/);
  assert.match(DISC_CSS, /212,255,58/);
});
