import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, COVERS, BOOK, packShelf } from '../js/worlds/entrance/shelf.js';
import { LOGOS } from '../js/worlds/entrance/logos.js';

test('shelf: the skills are the approved list, hard ones first', () => {
  assert.deepEqual(SKILLS.map((s) => [s.name, s.size]), [
    ['PyTorch', 'big'], ['Hugging Face Transformers', 'big'], ['LangGraph', 'big'], ['OpenCV', 'big'],
    ['FastAPI', 'medium'], ['React', 'medium'], ['Next.js', 'medium'], ['React Native', 'medium'],
    ['Node/Express', 'medium'], ['LangChain', 'medium'], ['Blender', 'medium'],
    ['Python', 'small'], ['Pydantic', 'small'],
  ]);
});

test('shelf: every book has a logo path, a short spine label and a cover from the palette', () => {
  const ids = new Set();
  for (const s of SKILLS) {
    assert.match(s.id, /^[a-z0-9-]+$/);
    ids.add(s.id);
    assert.match(LOGOS[s.id], /^[Mm][\d.\s,MLHVCSQTAZmlhvcsqtaz-]+$/, `${s.name} has svg path data`);
    assert.ok(s.label.length > 0 && s.label.length <= 12, `${s.name} spine label fits`);
    assert.ok(COVERS.includes(s.cover), `${s.name} cover ${s.cover} is a palette colour`);
  }
  assert.equal(ids.size, SKILLS.length);
});

test('shelf: there is a logo for every book and no stray logos', () => {
  assert.deepEqual(Object.keys(LOGOS).sort(), SKILLS.map((s) => s.id).sort());
});

test('shelf: no pink cover, ever', () => {
  for (const c of COVERS) {
    const n = parseInt(c.slice(1), 16);
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
    assert.ok(!(r > 180 && b > 100 && g < r * 0.7), `${c} reads pink`);
  }
});

test('shelf: harder books are bigger', () => {
  assert.ok(BOOK.big.h > BOOK.medium.h && BOOK.medium.h > BOOK.small.h);
  assert.ok(BOOK.big.w > BOOK.medium.w && BOOK.medium.w > BOOK.small.w);
});

test('packShelf: every book is placed once, inside the shelf, with no overlaps', () => {
  const width = 1.5;
  const placed = packShelf(SKILLS, { width, rows: 3, gap: 0.012 });
  assert.equal(placed.length, SKILLS.length);
  assert.deepEqual(placed.map((p) => p.id).sort(), SKILLS.map((s) => s.id).sort());
  for (const p of placed) {
    assert.ok(p.row >= 0 && p.row < 3);
    assert.ok(p.x - p.w / 2 >= 0 - 1e-9 && p.x + p.w / 2 <= width + 1e-9, `${p.id} inside the shelf`);
  }
  for (let r = 0; r < 3; r++) {
    const row = placed.filter((p) => p.row === r).sort((a, b) => a.x - b.x);
    assert.ok(row.length > 0, `row ${r} is not empty`);
    for (let i = 1; i < row.length; i++) {
      assert.ok(row[i].x - row[i].w / 2 >= row[i - 1].x + row[i - 1].w / 2 - 1e-9, `${row[i].id} overlaps ${row[i - 1].id}`);
    }
  }
});

test('packShelf: a book too many for the shelf is left off rather than overflowing', () => {
  const placed = packShelf(SKILLS, { width: 0.3, rows: 1, gap: 0.01 });
  assert.ok(placed.length < SKILLS.length);
  for (const p of placed) assert.ok(p.x + p.w / 2 <= 0.3 + 1e-9);
});
