import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YAW_MAX, stepYaw, spring, terminalFrame, TERM_PERIOD, TERM_LINES } from '../js/worlds/entrance/motion.js';

test('stepYaw: a fling coasts, slows down and comes to rest', () => {
  const s = { yaw: 0, vel: 1.2, dragging: false };
  stepYaw(s, 0.016);
  assert.ok(s.yaw > 0, 'it moved');
  for (let i = 0; i < 600; i++) stepYaw(s, 0.016);
  assert.ok(Math.abs(s.vel) < 1e-3, `still moving at ${s.vel}`);
  assert.ok(Math.abs(s.yaw) <= YAW_MAX);
});

test('stepYaw: never turns past YAW_MAX either way, so the open sides stay hidden', () => {
  for (const vel of [40, -40]) {
    const s = { yaw: 0, vel, dragging: false };
    for (let i = 0; i < 200; i++) {
      stepYaw(s, 0.016);
      assert.ok(Math.abs(s.yaw) <= YAW_MAX + 1e-12, `yaw ${s.yaw}`);
    }
  }
});

test('stepYaw: while dragging, the pointer owns the yaw and inertia does not move it', () => {
  const s = { yaw: 0.2, vel: 5, dragging: true };
  stepYaw(s, 0.016);
  assert.equal(s.yaw, 0.2);
});

test('stepYaw: a huge frame gap does not teleport the room', () => {
  const s = { yaw: 0, vel: 1, dragging: false };
  stepYaw(s, 5);
  assert.ok(Math.abs(s.yaw) < 0.1, `jumped to ${s.yaw}`);
});

test('spring: settles on its target', () => {
  let x = 0, v = 0;
  for (let i = 0; i < 300; i++) [x, v] = spring(x, v, 1, 0.016);
  assert.ok(Math.abs(x - 1) < 1e-3, `x = ${x}`);
  assert.ok(Math.abs(v) < 1e-2, `v = ${v}`);
});

test('terminalFrame: a few lines of text that loop every TERM_PERIOD seconds', () => {
  for (const t of [0, 1.3, 4.2, 9.9, TERM_PERIOD - 0.01]) {
    const a = terminalFrame(t);
    assert.ok(Array.isArray(a) && a.length >= 1 && a.length <= TERM_LINES, `${a.length} lines at ${t}`);
    assert.ok(a.every((l) => typeof l === 'string' && l.length <= 34), 'lines fit the screen');
    assert.deepEqual(terminalFrame(t + TERM_PERIOD), a);
  }
});

test('terminalFrame: text is typed out, so the screen changes over time', () => {
  const seen = new Set();
  for (let t = 0; t < TERM_PERIOD; t += 0.5) seen.add(terminalFrame(t).join('\n'));
  assert.ok(seen.size > 10, `only ${seen.size} distinct frames`);
});
