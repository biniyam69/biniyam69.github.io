// Size budget: what a cold load of #/ costs, and what each lazy world costs on top.
// Zero dependencies. `node scripts/budget.mjs` prints a table and exits 1 if anything is over.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHELL_LIMIT = 80000;
export const WORLD_LIMIT = 40960;
export const WORLD_IDS = ['archive', 'lab', 'playground', 'secret', 'soon'];
// three.js is vendored as one tree-shaken file; it only loads behind the entrance's lazy 3d room
export const THREE_LIMIT = 570000;
const ROOM = 'js/worlds/entrance/room.js';
const VENDOR_THREE = 'vendor/three.min.js';

// static `import ... from '...'`, bare `import '...'` and `export ... from '...'`; never `import(...)`
const STATIC_IMPORT = /(?:^|[\n;])\s*(?:import|export)\s+(?:[^'"();]*?\s+from\s+)?['"]([^'"]+)['"]/g;

// strings are kept (specifiers live in them); comments are dropped so commented-out imports don't count
const STRINGS_OR_COMMENTS = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const stripComments = (src) => src.replace(STRINGS_OR_COMMENTS, (m, str) => str ?? ' ');

const toPosix = (p) => p.split(sep).join('/');

function staticImports(rootDir, rel) {
  const abs = join(rootDir, rel);
  const src = stripComments(readFileSync(abs, 'utf8'));
  const out = [];
  for (const m of src.matchAll(STATIC_IMPORT)) {
    const spec = m[1];
    if (!spec.startsWith('.')) continue; // bare or absolute URL specifiers cost nothing here
    out.push(toPosix(relative(rootDir, resolve(dirname(abs), spec))));
  }
  return out;
}

// every file reachable from `entries` through static imports (entries included)
function closure(rootDir, entries) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    if (rel.endsWith('.js')) stack.push(...staticImports(rootDir, rel));
  }
  return seen;
}

// LF-normalized (CRs dropped): GitHub Pages serves the committed LF bytes, so a CRLF checkout must not overcount
const size = (rootDir, rel) => readFileSync(join(rootDir, rel)).filter((b) => b !== 13).length;
const total = (rootDir, files) => files.reduce((n, f) => n + size(rootDir, f), 0);

// which world owns a js/worlds/ path: js/worlds/lab.js and js/worlds/lab/x.js both belong to "lab"
function worldOwner(rel) {
  const m = /^js\/worlds\/([^/]+?)(?:\.js|\/.*)?$/.exec(rel);
  return m ? m[1] : null;
}

export function measure(rootDir, worldIds = WORLD_IDS) {
  const shellSet = closure(rootDir, ['js/app.js', 'js/worlds/entrance.js']);
  const shellFiles = [...shellSet, 'index.html', 'css/base.css', 'css/worlds/entrance.css'].sort();
  const groups = [{ name: 'shell+entrance', files: shellFiles, bytes: total(rootDir, shellFiles), limit: SHELL_LIMIT }];

  const crossWorld = [];
  const owners = ['entrance', ...worldIds];
  for (const id of owners) {
    const mod = `js/worlds/${id}.js`;
    if (!existsSync(join(rootDir, mod))) continue;
    const reach = closure(rootDir, [mod]);
    for (const f of reach) {
      const owner = worldOwner(f);
      if (owner && owner !== id) crossWorld.push({ world: id, imports: f });
    }
    if (id === 'entrance') continue; // entrance is part of the shell group
    const css = `css/worlds/${id}.css`;
    const files = [...reach, ...(existsSync(join(rootDir, css)) ? [css] : [])]
      .filter((f) => !shellSet.has(f)).sort();
    groups.push({ name: id, files, bytes: total(rootDir, files), limit: WORLD_LIMIT });
  }

  // the entrance's 3d room: lazy, so not cold load. its own code is one group and three.js another
  if (existsSync(join(rootDir, ROOM))) {
    const files = [...closure(rootDir, [ROOM])].filter((f) => !shellSet.has(f) && !f.startsWith('vendor/')).sort();
    groups.push({ name: 'room', files, bytes: total(rootDir, files), limit: WORLD_LIMIT });
  }
  if (existsSync(join(rootDir, VENDOR_THREE))) {
    groups.push({ name: 'three', files: [VENDOR_THREE], bytes: total(rootDir, [VENDOR_THREE]), limit: THREE_LIMIT });
  }

  const ok = crossWorld.length === 0 && groups.every((g) => g.bytes <= g.limit);
  return { groups, crossWorld, ok };
}

function printReport(report) {
  const fmt = (n) => n.toLocaleString('en-US');
  const rows = report.groups.map((g) => ({
    name: g.name, bytes: fmt(g.bytes), limit: fmt(g.limit),
    left: fmt(g.limit - g.bytes), status: g.bytes <= g.limit ? 'ok' : 'OVER',
  }));
  const w = (k, head) => Math.max(head.length, ...rows.map((r) => r[k].length));
  const cols = [['name', 'group', 'l'], ['bytes', 'bytes', 'r'], ['limit', 'limit', 'r'], ['left', 'headroom', 'r'], ['status', '', 'l']];
  const pad = (s, n, a) => (a === 'r' ? s.padStart(n) : s.padEnd(n));
  const line = (get) => cols.map(([k, head, a]) => pad(get(k, head), w(k, head), a)).join('  ').trimEnd();
  console.log(line((k, head) => head));
  for (const r of rows) console.log(line((k) => r[k]));
  for (const g of report.groups) console.log(`\n${g.name}:\n  ${g.files.join('\n  ')}`);
  if (report.crossWorld.length) {
    console.log('\ncross-world static imports (not allowed):');
    for (const c of report.crossWorld) console.log(`  ${c.world} -> ${c.imports}`);
  }
  console.log(report.ok ? '\nbudget ok' : '\nbudget FAILED');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = measure(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  printReport(report);
  process.exit(report.ok ? 0 : 1);
}
