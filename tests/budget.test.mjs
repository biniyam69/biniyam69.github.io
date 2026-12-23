import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { measure } from '../scripts/budget.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const report = measure(root);

test('budget: the shell group and every world group are present', () => {
  const names = report.groups.map((g) => g.name);
  assert.deepEqual(names, ['shell+entrance', 'archive', 'lab', 'playground', 'secret', 'soon']);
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
});
