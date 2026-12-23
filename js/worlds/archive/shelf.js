// Pure helpers for the archive: text matching and deterministic sleeve art. No DOM, safe in Node.

// local fold on purpose: the shared search module is lazy-loaded by the shell, the archive stays self-contained
export function fold(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// every word of the query must appear in the title, artist or featuring line
export function matches(track, query) {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = fold([track.title, track.artist, track.featuring].filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
}

export function hashStr(s) { // FNV-1a
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// warm browns, cream and amber, with lime and blue accents. never pink.
// bg + a/b/c paint the art; band + ink are the title strip.
export const PALETTES = {
  'Classical': { bg: '#3b2a1d', a: '#e9dcc0', b: '#b98a4a', c: '#6e4a2a', band: '#efe3c8', ink: '#1c130d' },
  'Electronic': { bg: '#101a38', a: '#3D7BFF', b: '#D4FF3A', c: '#8fb3ff', band: '#0b1228', ink: '#eef3ff' },
  'Synth-pop': { bg: '#e0872e', a: '#1c130d', b: '#f6e7c1', c: '#D4FF3A', band: '#1c130d', ink: '#f6e7c1' },
  'Ethiopian music': { bg: '#1f4a35', a: '#e3b23c', b: '#b5472a', c: '#f1e4c3', band: '#efe3c8', ink: '#1c130d' },
  'Soundtracks': { bg: '#26262e', a: '#efe3c8', b: '#3D7BFF', c: '#8a6a43', band: '#efe3c8', ink: '#1c130d' },
  'Ambient': { bg: '#1d4350', a: '#bfe3d6', b: '#D4FF3A', c: '#3D7BFF', band: '#0f2630', ink: '#dff1ea' },
  'Experimental': { bg: '#D4FF3A', a: '#1c130d', b: '#3D7BFF', c: '#efe3c8', band: '#1c130d', ink: '#D4FF3A' },
  'Personal discoveries': { bg: '#efe3c8', a: '#b5472a', b: '#3D7BFF', c: '#1c130d', band: '#1c130d', ink: '#efe3c8' },
  'Hip-hop': { bg: '#1c130d', a: '#D4FF3A', b: '#e3b23c', c: '#efe3c8', band: '#D4FF3A', ink: '#1c130d' },
  'R&B & soul': { bg: '#5a2a1c', a: '#e3b23c', b: '#efe3c8', c: '#3D7BFF', band: '#efe3c8', ink: '#2a140c' },
  'African music': { bg: '#b5472a', a: '#e3b23c', b: '#1f4a35', c: '#f1e4c3', band: '#1f4a35', ink: '#f1e4c3' },
};
const FALLBACK = { bg: '#4a3220', a: '#efe3c8', b: '#D4FF3A', c: '#8a6a43', band: '#efe3c8', ink: '#1c130d' };
export const paletteFor = (category) => PALETTES[category] || FALLBACK;

const MOTIFS = ['rings', 'stripes', 'blocks', 'arcs', 'sun'];
const QUARTER = 'M0 0H50A50 50 0 0 1 0 50Z';
const r1 = (n) => Math.round(n * 10) / 10;

// the same id always draws the same sleeve: shapes are plain data, archive.js turns them into SVG
export function sleeveArt(id, category) {
  const palette = paletteFor(category);
  const rnd = makeRng(hashStr(String(id)));
  const motif = MOTIFS[Math.floor(rnd() * MOTIFS.length)];
  const cols = [palette.a, palette.b, palette.c];
  const pick = () => cols[Math.floor(rnd() * cols.length)];
  const shapes = [];
  const circle = (cx, cy, r, fill) => shapes.push({ t: 'circle', a: { cx: r1(cx), cy: r1(cy), r: r1(r), fill } });
  const rect = (x, y, width, height, fill, rot) => {
    const a = { x: r1(x), y: r1(y), width: r1(width), height: r1(height), fill };
    if (rot) a.transform = `rotate(${rot} 50 50)`;
    shapes.push({ t: 'rect', a });
  };

  if (motif === 'rings') {
    const cx = 30 + rnd() * 40;
    const cy = 22 + rnd() * 30;
    [46, 36, 26, 16, 7].forEach((r, i) => circle(cx, cy, r, i % 2 ? pick() : cols[i % 3]));
  } else if (motif === 'stripes') {
    const rot = r1(20 + rnd() * 50);
    let x = -30;
    while (x < 130) {
      const w = 6 + rnd() * 9;
      rect(x, -40, w, 180, pick(), rot);
      x += w + 3 + rnd() * 8;
    }
  } else if (motif === 'blocks') {
    const hot = Math.floor(rnd() * 9);
    for (let i = 0; i < 9; i++) {
      const x = (i % 3) * 33.4;
      const y = Math.floor(i / 3) * 33.4;
      if (i === hot) circle(x + 16.7, y + 16.7, 15, palette.a);
      else if (rnd() > 0.25) rect(x, y, 33.4, 33.4, pick());
    }
    rect(0, 0, 33.4, 33.4, palette.b);
  } else if (motif === 'arcs') {
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 50;
      const y = Math.floor(i / 2) * 50;
      const rot = Math.floor(rnd() * 4) * 90;
      shapes.push({ t: 'path', a: { d: QUARTER, fill: pick(), transform: `translate(${x} ${y}) rotate(${rot} 25 25)` } });
    }
    circle(25 + Math.floor(rnd() * 2) * 50, 25 + Math.floor(rnd() * 2) * 50, 11, palette.c);
  } else {
    circle(50, 38 + rnd() * 10, 24 + rnd() * 10, palette.a);
    let y = 60;
    let h = 3;
    while (y < 100) {
      rect(0, y, 100, h, pick());
      y += h + 4;
      h += 1.6;
    }
  }
  return { palette, motif, shapes };
}
