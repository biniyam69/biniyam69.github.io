// Pure helpers for the entrance name particles (no DOM).

const SPRING = 60;
const DAMP = 11;
const PUSH = 9000; // pointer repulsion at the pointer's centre
const MAX_DT = 0.05;

// alphaMask: 1 byte per pixel (w*h). Grid points where alpha > 128.
export function sampleText(alphaMask, w, h, step) {
  const s = Math.max(1, Math.floor(step) || 1);
  const pts = [];
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      if (alphaMask[y * w + x] > 128) pts.push({ x, y });
    }
  }
  return pts;
}
// spring to home, repel inside pointer.r; mutates and returns p
export function stepParticle(p, pointer, dt) {
  const t = Math.min(dt, MAX_DT);
  let ax = (p.hx - p.x) * SPRING - p.vx * DAMP;
  let ay = (p.hy - p.y) * SPRING - p.vy * DAMP;
  if (pointer) {
    const dx = p.x - pointer.x;
    const dy = p.y - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d < pointer.r) { // d ~ 0 has no direction: push along +x
      const f = (1 - d / pointer.r) ** 2 * PUSH;
      const nx = d > 1e-6 ? dx / d : 1;
      const ny = d > 1e-6 ? dy / d : 0;
      ax += nx * f;
      ay += ny * f;
    }
  }
  p.vx += ax * t;
  p.vy += ay * t;
  p.x += p.vx * t;
  p.y += p.vy * t;
  return p;
}
