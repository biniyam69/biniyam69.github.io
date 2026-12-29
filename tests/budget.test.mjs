import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measure, THREE_LIMIT } from '../scripts/budget.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const report = measure(root);

test('budget: the shell group and every world group are present', () => {
  const names = report.groups.map((g) => g.name);
  assert.deepEqual(names, ['shell+entrance', 'archive', 'lab', 'playground', 'secret', 'soon', 'room', 'three']);
});

test('budget: every group is under its limit', () => {
  for (const g of report.groups) {
    assert.ok(g.bytes > 0, `${g.name} measured no bytes`);
    assert.ok(g.bytes <= g.limit, `${g.name} is ${g.bytes} B, limit ${g.limit} B`);
  }
});

test('budget: no world statically imports another world', () => {
  assert.deepEqual(report.crossWorld, []);
});

test('budget: dynamic imports stay out of the cold-load set', () => {
  const shell = report.groups[0].files;
  assert.ok(shell.includes('js/app.js'));
  assert.ok(shell.includes('js/worlds/entrance.js'));
  assert.ok(shell.includes('css/worlds/entrance.css'));
  assert.ok(!shell.includes('js/shell/search-ui.js'), 'search-ui is lazy');
  assert.ok(!shell.includes('js/confetti.js'), 'confetti is lazy');
  assert.ok(!shell.includes('js/shell/theme.js'), 'theme controller is lazy');
  assert.ok(!shell.includes('js/shell/pulse.js'), 'beat pulse is lazy');
  assert.ok(!shell.includes('js/worlds/entrance/room.js'), 'the 3d room is lazy');
  assert.ok(!shell.includes('vendor/three.min.js'), 'three.js is lazy');
});

test('budget: the room and three.js are measured as their own lazy groups', () => {
  const by = Object.fromEntries(report.groups.map((g) => [g.name, g]));
  assert.ok(by.room.files.includes('js/worlds/entrance/room.js'));
  assert.ok(by.room.files.every((f) => !f.startsWith('vendor/')), 'three is counted in its own group');
  assert.deepEqual(by.three.files, ['vendor/three.min.js']);
  assert.equal(by.three.limit, THREE_LIMIT);
});

/* ---------- import-regex fixtures: a tiny fake repo in a temp dir ---------- */

const FIXTURE = {
  'index.html': '<!doctype html><title>t</title>',
  'css/base.css': 'body{margin:0}',
  'css/worlds/entrance.css': '.ent{color:red}',
  'css/worlds/archive.css': '.arc{color:blue}',
  'css/worlds/lab.css': '.lab{color:green}',
  'js/app.js': [
    "// import './nope.js'",
    'import {',
    '  alpha,',
    '  beta,',
    "} from './core/multi.js';",
    "export { x } from './core/reexport.js';",
    "export * from './core/star.js';",
    "import './core/side.js';",
    '/*',
    "import './nope-block.js'",
    '*/',
    "const lazy = () => import('./core/lazy.js');",
    '',
  ].join('\n'),
  'js/nope.js': 'export const nope = 1;',
  'js/nope-block.js': 'export const nopeBlock = 1;',
  'js/core/multi.js': 'export const alpha = 1, beta = 2;',
  'js/core/reexport.js': 'export const x = 1;',
  'js/core/star.js': 'export const s = 1;',
  'js/core/side.js': 'globalThis.side = true;',
  'js/core/lazy.js': 'export const lazy = "this is lazy and must stay out of the cold-load set";',
  'js/worlds/entrance.js': "import { p } from './entrance/p.js';\nexport const mount = () => p;\n",
  'js/worlds/entrance/p.js': 'export const p = 1;',
  'js/worlds/archive.js': "import { alpha } from '../core/multi.js';\nimport { h } from './archive/helper.js';\nexport const mount = () => [alpha, h];\n",
  'js/worlds/archive/helper.js': 'export const h = 1;',
  'js/worlds/lab.js': 'export const mount = () => 1;\n',
};

function makeRepo(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'budget-fixture-'));
  for (const [rel, body] of Object.entries({ ...FIXTURE, ...extra })) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  return dir;
}
const bytesOf = (files, extra = {}) => files.reduce((n, f) => n + Buffer.byteLength({ ...FIXTURE, ...extra }[f]), 0);

test('budget fixture: the cold-load closure follows every static form and skips lazy/commented ones', (t) => {
  const dir = makeRepo();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = measure(dir, ['archive', 'lab']);
  const shellFiles = [
    'css/base.css', 'css/worlds/entrance.css', 'index.html', 'js/app.js',
    'js/core/multi.js', 'js/core/reexport.js', 'js/core/side.js', 'js/core/star.js',
    'js/worlds/entrance.js', 'js/worlds/entrance/p.js',
  ];
  assert.deepEqual(r.groups[0].files, shellFiles);
  assert.equal(r.groups[0].bytes, bytesOf(shellFiles));
  assert.deepEqual(r.crossWorld, []);
});

test('budget fixture: a world group holds only what the shell does not already carry', (t) => {
  const dir = makeRepo();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = measure(dir, ['archive', 'lab']);
  assert.deepEqual(r.groups.map((g) => g.name), ['shell+entrance', 'archive', 'lab']);
  const byName = Object.fromEntries(r.groups.map((g) => [g.name, g]));
  const archive = ['css/worlds/archive.css', 'js/worlds/archive.js', 'js/worlds/archive/helper.js'];
  const lab = ['css/worlds/lab.css', 'js/worlds/lab.js'];
  assert.deepEqual(byName.archive.files, archive);
  assert.equal(byName.archive.bytes, bytesOf(archive));
  assert.deepEqual(byName.lab.files, lab);
  assert.equal(byName.lab.bytes, bytesOf(lab));
});

test('budget fixture: a static import of another world is reported', (t) => {
  const extra = { 'js/worlds/lab.js': "import { h } from './archive/helper.js';\nexport const mount = () => h;\n" };
  const dir = makeRepo(extra);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = measure(dir, ['archive', 'lab']);
  assert.deepEqual(r.crossWorld, [{ world: 'lab', imports: 'js/worlds/archive/helper.js' }]);
  assert.equal(r.ok, false);
});

test('budget fixture: a lazy import of another world is not a cross-world violation', (t) => {
  const extra = { 'js/worlds/lab.js': "export const mount = () => import('./archive/helper.js');\n" };
  const dir = makeRepo(extra);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = measure(dir, ['archive', 'lab']);
  assert.deepEqual(r.crossWorld, []);
});

test('budget fixture: CRLF files are measured as LF (what GitHub Pages serves)', (t) => {
  const lf = { 'css/base.css': 'a{b:c}\nd{e:f}\ng{h:i}\n' };
  const crlf = { 'css/base.css': lf['css/base.css'].replace(/\n/g, '\r\n') };
  const dirLf = makeRepo(lf);
  const dirCrlf = makeRepo(crlf);
  t.after(() => { rmSync(dirLf, { recursive: true, force: true }); rmSync(dirCrlf, { recursive: true, force: true }); });
  const a = measure(dirLf, ['archive', 'lab']).groups[0].bytes;
  const b = measure(dirCrlf, ['archive', 'lab']).groups[0].bytes;
  assert.equal(b, a);
  assert.equal(b, bytesOf(['css/base.css', 'css/worlds/entrance.css', 'index.html', 'js/app.js', 'js/core/multi.js', 'js/core/reexport.js', 'js/core/side.js', 'js/core/star.js', 'js/worlds/entrance.js', 'js/worlds/entrance/p.js'], lf));
});

test('budget fixture: a lazy room splits into a room group and a three group', (t) => {
  const extra = {
    'js/worlds/entrance/room.js': "import * as T from '../../../vendor/three.min.js';\nimport { m } from './motion.js';\nexport const r = [T, m];\n",
    'js/worlds/entrance/motion.js': 'export const m = 1;',
    'vendor/three.min.js': 'export const Scene = 1;',
  };
  const dir = makeRepo(extra);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = measure(dir, ['archive', 'lab']);
  const by = Object.fromEntries(r.groups.map((g) => [g.name, g]));
  assert.deepEqual(by.room.files, ['js/worlds/entrance/motion.js', 'js/worlds/entrance/room.js']);
  assert.deepEqual(by.three.files, ['vendor/three.min.js']);
  assert.equal(by.three.bytes, bytesOf(['vendor/three.min.js'], extra));
  assert.ok(!r.groups[0].files.includes('js/worlds/entrance/room.js'));
});
