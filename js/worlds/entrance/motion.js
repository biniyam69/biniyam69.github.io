// Pure motion for the entrance room: drag-to-turn with inertia, springs, and the monitor's terminal loop.

export const YAW_MAX = 0.42; // radians each way; any further and the room's open sides show

/* s = { yaw, vel, dragging }. While dragging the pointer sets yaw itself; otherwise the fling
   coasts and decays. Hitting the limit stops it dead. Mutates and returns s. */
export function stepYaw(s, dt) {
  const d = Math.min(dt, 0.05);
  if (s.dragging) return s;
  s.vel *= Math.exp(-d * 4.5);
  if (Math.abs(s.vel) < 1e-4) s.vel = 0;
  s.yaw += s.vel * d;
  if (s.yaw > YAW_MAX || s.yaw < -YAW_MAX) {
    s.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, s.yaw));
    s.vel = 0;
  }
  return s;
}

/* a damped spring step (semi-implicit Euler). Returns [x, v]. */
export function spring(x, v, target, dt, k = 170, c = 18) {
  const d = Math.min(dt, 0.05);
  const nv = v + (-k * (x - target) - c * v) * d;
  return [x + nv * d, nv];
}

/* ---------- the monitor: a terminal that types this out on repeat ---------- */

const SCRIPT = [
  ['$ python train.py --tiny', 0.5],
  ['epoch 1/5  loss 0.912  acc .61', 0.25],
  ['epoch 2/5  loss 0.534  acc .78', 0.25],
  ['epoch 3/5  loss 0.311  acc .88', 0.25],
  ['epoch 4/5  loss 0.198  acc .93', 0.25],
  ['epoch 5/5  loss 0.142  acc .95', 0.4],
  ['saved -> best.pt', 1],
  ['$ agent run "ship it"', 0.5],
  ['> plan: 3 steps', 0.3],
  ['> tool search_docs   ok', 0.3],
  ['> tool write_code    ok', 0.3],
  ['> tool run_tests     14 passed', 0.4],
  ['> done. too easy', 2.2],
];
const CPS = 34; // typed characters per second
export const TERM_LINES = 9;

const TIMELINE = [];
let clock = 0;
for (const [text, pause] of SCRIPT) {
  const typed = text.startsWith('$') ? text.length / CPS : 0.12; // commands are typed, output just appears
  TIMELINE.push({ text, start: clock, typed });
  clock += typed + pause;
}
export const TERM_PERIOD = clock;

/* the lines on screen at time t (seconds), newest last, the current one part-typed */
export function terminalFrame(t) {
  const u = ((t % TERM_PERIOD) + TERM_PERIOD) % TERM_PERIOD;
  const lines = [];
  for (const l of TIMELINE) {
    if (l.start > u) break;
    const k = l.typed ? Math.min(1, (u - l.start) / l.typed) : 1;
    lines.push(l.text.slice(0, Math.ceil(l.text.length * k)));
  }
  return lines.slice(-TERM_LINES);
}
