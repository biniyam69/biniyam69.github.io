import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, boardModel } from '../js/worlds/lab/wireframe.js';
import { drawConcept } from '../js/worlds/lab/concepts.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('project maps the origin to the screen centre at rot 0', () => {
  const p = project({ x: 0, y: 0, z: 0 }, { x: 0, y: 0 }, 400, 160, 90);
  close(p.x, 160);
  close(p.y, 90);
  close(p.scale, 1);
});

test('a point with larger z gets a smaller scale', () => {
  const near = project({ x: 10, y: 0, z: -50 }, { x: 0, y: 0 }, 400, 0, 0);
  const far = project({ x: 10, y: 0, z: 50 }, { x: 0, y: 0 }, 400, 0, 0);
  assert.ok(far.scale < near.scale);
  assert.ok(Math.abs(far.x) < Math.abs(near.x));
});

test('rotating y by pi mirrors x about the centre', () => {
  const a = project({ x: 30, y: 12, z: 0 }, { x: 0, y: 0 }, 400, 100, 100);
  const b = project({ x: 30, y: 12, z: 0 }, { x: 0, y: Math.PI }, 400, 100, 100);
  close(b.x - 100, -(a.x - 100), 1e-6);
  close(b.y, a.y, 1e-6);
});

test('rotating x by pi/2 swaps the y axis into depth', () => {
  const p = project({ x: 0, y: 40, z: 0 }, { x: Math.PI / 2, y: 0 }, 400, 0, 0);
  close(p.y, 0, 1e-6);
  assert.ok(p.scale !== 1);
});

test('boardModel is a non-trivial wire model whose edges reference real vertices', () => {
  const { vertices, edges } = boardModel();
  assert.ok(vertices.length >= 16);
  assert.ok(edges.length >= 16);
  for (const v of vertices) assert.ok([v.x, v.y, v.z].every(Number.isFinite));
  for (const [a, b] of edges) {
    assert.ok(Number.isInteger(a) && a >= 0 && a < vertices.length, `bad edge start ${a}`);
    assert.ok(Number.isInteger(b) && b >= 0 && b < vertices.length, `bad edge end ${b}`);
    assert.notEqual(a, b);
  }
});

test('boardModel is deterministic', () => {
  assert.deepEqual(boardModel(), boardModel());
});

/* ---- concept animations: stateless pure functions of t ---- */
const GRADIENT = { addColorStop() {} }; // one shared object, so call logs compare by value
function stubCtx() {
  const calls = [];
  const rec = (name) => (...args) => { calls.push([name, ...args]); };
  const target = {
    canvas: { width: 320, height: 180 },
    createLinearGradient: () => GRADIENT,
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : (k === 'calls' ? calls : rec(String(k)))),
    set: (t, k, v) => { calls.push(['set', String(k), v]); return true; },
  });
}

for (const kind of ['forj', 'blk', 'mindbridge', 'deepframe']) {
  test(`drawConcept(${kind}) draws without throwing across time`, () => {
    for (const t of [0, 0.37, 1.5, 4, 9.99, 123.456]) {
      const g = stubCtx();
      drawConcept(kind, g, t);
      const methods = g.calls.filter((c) => c[0] !== 'set').map((c) => c[0]);
      assert.ok(methods.length > 5, `${kind} drew ${methods.length} calls at t=${t}`);
      assert.ok(methods.includes('stroke') || methods.includes('fill') || methods.includes('fillRect') || methods.includes('strokeRect'));
    }
  });

  test(`drawConcept(${kind}) is deterministic for the same t`, () => {
    const a = stubCtx();
    const b = stubCtx();
    drawConcept(kind, a, 2.25);
    drawConcept(kind, b, 2.25);
    assert.deepEqual(a.calls, b.calls);
  });

  test(`drawConcept(${kind}) changes over time`, () => {
    const a = stubCtx();
    const b = stubCtx();
    drawConcept(kind, a, 0.5);
    drawConcept(kind, b, 3.1);
    assert.notDeepEqual(a.calls, b.calls);
  });
}

test('drawConcept ignores an unknown kind', () => {
  const g = stubCtx();
  assert.doesNotThrow(() => drawConcept('nope', g, 1));
});
