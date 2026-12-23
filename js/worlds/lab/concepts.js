// Abstract concept animations, one per case file. Each is a pure function of t (seconds)
// drawn in a fixed 320x180 space; the caller scales the context. No state, so they pause for free.

export const CONCEPT_W = 320;
export const CONCEPT_H = 180;
export const REST_T = 4.5; // a finished frame, used when motion is reduced

const BLUE = '#3D7BFF';
const LIME = '#D4FF3A';
const DIM = 'rgba(143,176,255,.4)';
const PERIOD = 6;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const noise = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

// 0 -> 1 over the first 70% of the loop, held, with a short fade at both ends
function beat(t) {
  const p = (t % PERIOD) / PERIOD;
  return { p, k: ease(p / 0.7), a: Math.min(1, p / 0.05, (1 - p) / 0.07) };
}

function path(g, pts, f) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let left = total * clamp(f);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const u = Math.min(1, left / len);
    g.lineTo(lerp(x0, x1, u), lerp(y0, y1, u));
    left -= len;
  }
  g.stroke();
}

function circle(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, 6.2832);
  if (fill) g.fill(); else g.stroke();
}

function setup(g, a) {
  g.clearRect(0, 0, CONCEPT_W, CONCEPT_H);
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.globalAlpha = a;
}

const TRACES = [
  [[190, 78], [214, 78], [224, 68], [250, 68], [250, 52]],
  [[190, 90], [250, 90], [262, 102], [292, 102]],
  [[190, 102], [208, 102], [218, 114], [218, 130]],
  [[250, 112], [250, 130], [276, 130]],
];

function forj(g, t) {
  const { k, a } = beat(t);
  setup(g, a);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  // the idea: a bulb outline with rays
  g.strokeStyle = LIME;
  circle(g, 44, 80, 17, false);
  g.beginPath();
  g.moveTo(37, 100); g.lineTo(51, 100);
  g.moveTo(39, 106); g.lineTo(49, 106);
  g.moveTo(44, 80); g.lineTo(44, 92);
  g.stroke();
  g.globalAlpha = a * (0.35 + 0.4 * pulse);
  for (let i = 0; i < 8; i++) {
    const an = i * 0.7854 + t * 0.5;
    g.beginPath();
    g.moveTo(44 + Math.cos(an) * 25, 80 + Math.sin(an) * 25);
    g.lineTo(44 + Math.cos(an) * 31, 80 + Math.sin(an) * 31);
    g.stroke();
  }
  g.globalAlpha = a;
  // the flow in
  g.fillStyle = LIME;
  for (let i = 0; i < 6; i++) {
    const f = (t * 0.45 + i / 6) % 1;
    g.globalAlpha = a * Math.sin(f * 3.1416);
    circle(g, lerp(72, 172, f), 90 + Math.sin(f * 12 + i) * 4, 2.2, true);
  }
  g.globalAlpha = a;
  // the board that comes out
  g.strokeStyle = DIM;
  g.strokeRect(184, 40, 116, 100);
  g.strokeStyle = BLUE;
  TRACES.forEach((tr, i) => path(g, tr, clamp(k * 1.5 - i * 0.2)));
  g.strokeStyle = LIME;
  g.fillStyle = 'rgba(212,255,58,.18)';
  g.globalAlpha = a * k;
  g.strokeRect(222, 74, 24, 32);
  g.fillRect(222, 74, 24, 32);
  g.fillStyle = BLUE;
  for (const [x, y] of [[250, 52], [292, 102], [218, 130], [276, 130]]) circle(g, x, y, 2.6, true);
}

const SHEETS = [ // x, y, rotation of the scattered state
  [56, 52, -0.5], [262, 46, 0.45], [78, 134, 0.35], [250, 132, -0.4], [166, 36, 0.18], [168, 144, -0.25],
];

function blk(g, t) {
  const { k, a } = beat(t);
  setup(g, a);
  SHEETS.forEach(([sx, sy, sr], i) => {
    const kk = ease(k * 1.3 - i * 0.06);
    const x = lerp(sx, 160 + (i - 2.5) * 2.4, kk);
    const y = lerp(sy + Math.sin(t * 1.3 + i * 2) * 3 * (1 - kk), 88 + (i - 2.5) * -3, kk);
    g.save();
    g.translate(x, y);
    g.rotate(lerp(sr, 0, kk));
    g.fillStyle = '#0d1a35';
    g.fillRect(-28, -36, 56, 72);
    g.strokeStyle = i === 5 ? LIME : BLUE;
    g.strokeRect(-28, -36, 56, 72);
    g.strokeStyle = DIM;
    g.beginPath();
    for (let r = 0; r < 4; r++) { g.moveTo(-19, -22 + r * 10); g.lineTo(r % 2 ? 6 : 19, -22 + r * 10); }
    g.stroke();
    g.restore();
  });
  // approved
  const c = ease((k - 0.72) / 0.28);
  if (c > 0) {
    g.globalAlpha = a * c;
    g.fillStyle = LIME;
    circle(g, 196, 60, 14, true);
    g.strokeStyle = '#0a1224';
    g.lineWidth = 3;
    path(g, [[189, 60], [194, 66], [203, 54]], c);
  }
}

function mindbridge(g, t) {
  setup(g, 1);
  const mid = 90;
  g.strokeStyle = 'rgba(143,176,255,.14)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= CONCEPT_W; x += 40) { g.moveTo(x, 20); g.lineTo(x, 160); }
  for (let y = 20; y <= 160; y += 35) { g.moveTo(0, y); g.lineTo(CONCEPT_W, y); }
  g.stroke();
  // the cleaner: a dashed gate the signal passes through
  g.strokeStyle = LIME;
  g.lineWidth = 1.4;
  g.beginPath();
  for (let y = 24; y < 156; y += 10) { g.moveTo(164, y); g.lineTo(164, y + 5); }
  g.stroke();
  const grad = g.createLinearGradient(0, 0, CONCEPT_W, 0);
  grad.addColorStop(0, BLUE);
  grad.addColorStop(0.45, BLUE);
  grad.addColorStop(0.65, LIME);
  grad.addColorStop(1, LIME);
  g.strokeStyle = grad;
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (let x = 0; x <= CONCEPT_W; x += 4) {
    const wx = x - t * 46;
    const dirty = 1 - ease((x - 128) / 70);
    const y = mid + Math.sin(wx * 0.045) * 30 + Math.sin(wx * 0.011) * 8 + noise(Math.round(wx / 4)) * 26 * dirty;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
}

function deepframe(g, t) {
  const { a } = beat(t);
  setup(g, a);
  // the research: lines of text, read top to bottom
  const reading = (t * 1.2) % 7;
  const LENS = [78, 64, 82, 50, 74, 60, 70];
  for (let i = 0; i < 7; i++) {
    const hot = Math.abs(i - reading) < 0.8;
    g.strokeStyle = hot ? LIME : DIM;
    g.lineWidth = hot ? 2.4 : 1.8;
    g.beginPath();
    g.moveTo(26, 38 + i * 17);
    g.lineTo(26 + LENS[i], 38 + i * 17);
    g.stroke();
  }
  // the hand-off
  g.strokeStyle = BLUE;
  g.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const f = (t * 0.6 + i / 3) % 1;
    const x = lerp(122, 172, f);
    g.globalAlpha = a * Math.sin(f * 3.1416);
    g.beginPath();
    g.moveTo(x - 4, 82); g.lineTo(x + 2, 90); g.lineTo(x - 4, 98);
    g.stroke();
  }
  g.globalAlpha = a;
  // the film: a strip of frames, rolling
  const x0 = 196, pitch = 46, roll = (t * 14) % pitch;
  g.strokeStyle = BLUE;
  g.lineWidth = 1.6;
  g.strokeRect(x0, 16, 88, 148);
  for (let i = -1; i < 4; i++) {
    const y = 26 + i * pitch + roll;
    const top = Math.max(y, 18), bot = Math.min(y + 36, 162);
    if (bot <= top) continue;
    g.fillStyle = 'rgba(61,123,255,.14)';
    g.fillRect(x0 + 14, top, 60, bot - top);
    g.strokeStyle = bot - top > 30 ? LIME : DIM;
    g.strokeRect(x0 + 14, top, 60, bot - top);
    if (bot - top > 30) { // a tiny picture: sun and ridge
      g.strokeStyle = LIME;
      circle(g, x0 + 56, y + 11, 4, false);
      path(g, [[x0 + 20, y + 30], [x0 + 34, y + 16], [x0 + 44, y + 25], [x0 + 54, y + 19], [x0 + 68, y + 30]], 1);
    }
    g.fillStyle = DIM;
    g.fillRect(x0 + 4, y + 6, 5, 6);
    g.fillRect(x0 + 79, y + 6, 5, 6);
    g.fillRect(x0 + 4, y + 22, 5, 6);
    g.fillRect(x0 + 79, y + 22, 5, 6);
  }
}

const KINDS = { forj, blk, mindbridge, deepframe };

export function drawConcept(kind, g, t) {
  const fn = KINDS[kind];
  if (fn) {
    g.save();
    fn(g, t);
    g.restore();
  }
}
