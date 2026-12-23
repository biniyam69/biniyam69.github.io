// Hand-rolled 3D for the FORJ case file: a generic abstract board (not a real design),
// projected onto a Canvas 2D by hand. project() and boardModel() are pure.

export function project(p, rot, fov, cx, cy) {
  const cy1 = Math.cos(rot.y), sy1 = Math.sin(rot.y);
  const x1 = p.x * cy1 + p.z * sy1;
  const z1 = -p.x * sy1 + p.z * cy1;
  const cx1 = Math.cos(rot.x), sx1 = Math.sin(rot.x);
  const y2 = p.y * cx1 - z1 * sx1;
  const z2 = p.y * sx1 + z1 * cx1;
  const scale = fov / (fov + z2);
  return { x: cx + x1 * scale, y: cy + y2 * scale, scale };
}

// edge kinds: 0 board, 1 chip, 2 trace
export function boardModel() {
  const vertices = [];
  const edges = [];
  const box = (x0, y0, z0, x1, y1, z1, k) => {
    const o = vertices.length;
    for (const z of [z0, z1]) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) vertices.push({ x, y, z });
    for (let i = 0; i < 4; i++) edges.push([o + i, o + (i + 1) % 4, k], [o + 4 + i, o + 4 + (i + 1) % 4, k], [o + i, o + 4 + i, k]);
  };
  const line = (pts, z, k) => {
    const o = vertices.length;
    pts.forEach(([x, y]) => vertices.push({ x, y, z }));
    for (let i = 1; i < pts.length; i++) edges.push([o + i - 1, o + i, k]);
  };
  box(-80, -50, -3, 80, 50, 3, 0);
  for (const [x, y] of [[-70, -40], [70, -40], [70, 40], [-70, 40]]) line([[x - 3, y], [x, y - 3], [x + 3, y], [x, y + 3], [x - 3, y]], 3, 0);
  box(-22, -18, 3, 22, 18, 11, 1);
  box(40, -34, 3, 62, -14, 8, 1);
  box(-66, 22, 3, -40, 40, 8, 1);
  line([[22, -8], [44, -8], [56, 4], [74, 4]], 3, 2);
  line([[22, 0], [36, 0], [48, 12], [48, 36], [74, 36]], 3, 2);
  line([[22, 8], [30, 8], [40, 18], [40, 44]], 3, 2);
  line([[-22, -8], [-44, -8], [-54, -18], [-54, -44]], 3, 2);
  line([[-22, 0], [-74, 0]], 3, 2);
  line([[-22, 8], [-34, 8], [-44, 18], [-44, 22]], 3, 2);
  line([[40, -24], [0, -24], [0, -18]], 3, 2);
  line([[62, -24], [74, -24]], 3, 2);
  return { vertices, edges };
}

export const WIRE_W = 400;
export const WIRE_H = 200;
const FOV = 620;
const SCALE = 1.28;
const COLORS = ['#3D7BFF', '#D4FF3A', '#8fb0ff'];
const model = boardModel();

// Draws into a context whose transform maps WIRE_W x WIRE_H to the canvas.
// The shared loop in lab.js calls draw(g, dt); drag and arrow keys call onInput so a paused view still updates.
export function createWireframe(canvas, { spin = true, onInput = () => {} } = {}) {
  const rot = { x: 0.95, y: -0.6 };
  let dragging = null;
  let idle = 0;

  const bump = (dy, dx) => {
    rot.y += dy;
    rot.x = Math.max(-1.45, Math.min(1.45, rot.x + dx));
    idle = 1.4;
    onInput();
  };
  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-drag');
  };
  const move = (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.x;
    const dy = e.clientY - dragging.y;
    dragging = { x: e.clientX, y: e.clientY };
    bump(dx * 0.012, dy * 0.012);
  };
  const up = (e) => {
    if (!dragging) return;
    dragging = null;
    canvas.classList.remove('is-drag');
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  const key = (e) => {
    const k = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] }[e.key];
    if (!k) return;
    e.preventDefault();
    bump(k[0], k[1]);
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', key);

  return {
    rot,
    draw(g, dt = 0) {
      if (idle > 0) idle -= dt;
      else if (spin && !dragging) rot.y += dt * 0.32;
      g.clearRect(0, 0, WIRE_W, WIRE_H);
      const pts = model.vertices.map((v) => project({ x: v.x * SCALE, y: v.y * SCALE, z: v.z * SCALE }, rot, FOV, WIRE_W / 2, WIRE_H / 2));
      g.lineWidth = 1.4;
      g.lineJoin = 'round';
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = COLORS[k];
        for (const [a, b, kind] of model.edges) {
          if (kind !== k) continue;
          const p = pts[a], q = pts[b];
          g.globalAlpha = Math.max(0.22, Math.min(1, ((p.scale + q.scale) / 2 - 0.62) * 2.2));
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(q.x, q.y);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    },
    destroy() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('keydown', key);
    },
  };
}
