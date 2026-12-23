// "ship it" renderer + input. All rules live in logic.js.
import { createGame, step, resize } from './logic.js';

const LIME = '#D4FF3A';
const BLUE = '#3D7BFF';
const GAME_OVER_LINES = [
  'skill issue. run it back?',
  'the bugs won this round fr',
  'ngl that was kinda close',
];
const BEST_KEY = 'shipit-best';

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode: ignore */ }
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{play:HTMLButtonElement, score:Element, best:Element, lives:Element, msg:Element, overlay:Element, screen:Element}} ui
 * @param {{getBest:()=>number, setBest:(v:number)=>void}} [opts] best-score store; falls back to localStorage
 */
export function initGame(canvas, ui, opts) {
  const getBest = opts ? opts.getBest : loadBest;
  const setBest = opts ? opts.setBest : saveBest;
  const ctx = canvas.getContext('2d');
  let dpr = 1, W = 0, H = 0;
  let state = null;
  let raf = 0, last = 0;
  let mode = 'idle'; // idle | playing | paused | over
  let inView = false;
  let best = Number(getBest()) || 0;
  let dead = false;
  const keys = new Set();
  let targetX;
  const sparks = [];
  const stars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() * 0.8 + 0.2 }));

  ui.best.textContent = best;

  function measure() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state) resize(state, W, H);
    draw(0);
  }

  function drawStars(dt) {
    ctx.fillStyle = '#fff';
    for (const s of stars) {
      s.y += dt * 0.05 * s.z * (state ? state.speed : 1) * (mode === 'playing' ? 3 : 1);
      if (s.y > 1) { s.y = 0; s.x = Math.random(); }
      ctx.globalAlpha = 0.15 + s.z * 0.5;
      ctx.fillRect(s.x * W, s.y * H, 1.5 * s.z + 0.5, 1.5 * s.z + 0.5);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(p, t) {
    const cx = p.x + p.w / 2;
    const flick = 0.6 + Math.sin(t * 40) * 0.2 + Math.random() * 0.2;
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.moveTo(cx - p.w * 0.18, p.y + p.h * 0.85);
    ctx.lineTo(cx, p.y + p.h * (0.85 + 0.45 * flick));
    ctx.lineTo(cx + p.w * 0.18, p.y + p.h * 0.85);
    ctx.fill();
    ctx.fillStyle = LIME;
    ctx.beginPath();
    ctx.moveTo(cx, p.y);
    ctx.quadraticCurveTo(p.x + p.w * 0.9, p.y + p.h * 0.35, p.x + p.w * 0.78, p.y + p.h * 0.88);
    ctx.lineTo(p.x + p.w * 0.22, p.y + p.h * 0.88);
    ctx.quadraticCurveTo(p.x + p.w * 0.1, p.y + p.h * 0.35, cx, p.y);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x + p.w * 0.22, p.y + p.h * 0.55);
    ctx.lineTo(p.x, p.y + p.h * 0.95);
    ctx.lineTo(p.x + p.w * 0.25, p.y + p.h * 0.88);
    ctx.moveTo(p.x + p.w * 0.78, p.y + p.h * 0.55);
    ctx.lineTo(p.x + p.w, p.y + p.h * 0.95);
    ctx.lineTo(p.x + p.w * 0.75, p.y + p.h * 0.88);
    ctx.fill();
    ctx.fillStyle = '#07070A';
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h * 0.42, p.w * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBug(it, t) {
    const { x, y, r } = it;
    const wig = Math.sin(t * 18 + x) * r * 0.25;
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (const k of [-0.5, 0, 0.5]) {
        ctx.moveTo(x + side * r * 0.6, y + k * r);
        ctx.lineTo(x + side * r * 1.35, y + k * r + (k === 0 ? wig : -wig));
      }
    }
    ctx.moveTo(x - r * 0.3, y - r * 0.8); ctx.lineTo(x - r * 0.6, y - r * 1.4);
    ctx.moveTo(x + r * 0.3, y - r * 0.8); ctx.lineTo(x + r * 0.6, y - r * 1.4);
    ctx.stroke();
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.75, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F2F2F2';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.arc(x + r * 0.28, y - r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCoffee(it, t) {
    const { x, y, r } = it;
    ctx.strokeStyle = 'rgba(242,242,242,.5)';
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.beginPath();
    for (const dx of [-0.3, 0.3]) {
      const sx = x + dx * r;
      ctx.moveTo(sx, y - r * 0.8);
      ctx.quadraticCurveTo(sx + Math.sin(t * 6 + dx * 9) * r * 0.4, y - r * 1.2, sx, y - r * 1.6);
    }
    ctx.stroke();
    ctx.strokeStyle = LIME;
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.beginPath();
    ctx.arc(x + r * 0.75, y, r * 0.38, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = LIME;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y - r * 0.7);
    ctx.lineTo(x + r * 0.8, y - r * 0.7);
    ctx.lineTo(x + r * 0.6, y + r * 0.8);
    ctx.lineTo(x - r * 0.6, y + r * 0.8);
    ctx.fill();
  }

  function addSparks(x, y, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 160;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color });
    }
  }

  function drawSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt;
      ctx.globalAlpha = s.life * 2;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    const t = performance.now() / 1000;
    ctx.clearRect(0, 0, W, H);
    drawStars(dt);
    if (!state) return;
    for (const it of state.items) (it.kind === 'bug' ? drawBug : drawCoffee)(it, t);
    drawPlayer(state.player, t);
    drawSparks(dt);
  }

  function inputNow() {
    const dir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    if (dir) targetX = undefined;
    return targetX !== undefined ? { dir: 0, targetX } : { dir };
  }

  function frame(now) {
    if (dead) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (mode === 'playing') {
      const prevScore = state.score;
      const prevLives = state.lives;
      step(state, dt, inputNow());
      const p = state.player;
      if (state.score !== prevScore) addSparks(p.x + p.w / 2, p.y, LIME);
      if (state.lives !== prevLives) {
        addSparks(p.x + p.w / 2, p.y + p.h / 2, BLUE, 22);
        ui.screen.classList.remove('shake');
        void ui.screen.offsetWidth;
        ui.screen.classList.add('shake');
      }
      updateHud();
      if (state.over) gameOver();
    }
    draw(Math.min(dt, 0.05));
    if (mode === 'playing' || sparks.length) raf = requestAnimationFrame(frame);
    else raf = 0;
  }

  function run() {
    if (raf || dead) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function halt() { cancelAnimationFrame(raf); raf = 0; }

  function updateHud() {
    ui.score.textContent = state.score;
    ui.lives.textContent = '♥'.repeat(state.lives) + '♡'.repeat(3 - state.lives);
  }

  function showOverlay(msg, label) {
    ui.msg.textContent = msg;
    ui.play.textContent = label;
    ui.overlay.classList.remove('hidden');
    ui.overlay.inert = false;
    if (inView) ui.play.focus({ preventScroll: true });
  }

  function start() {
    if (mode === 'playing') return; // never restart a live run
    if (mode === 'paused') {
      mode = 'playing';
    } else {
      state = createGame({ width: W, height: H });
      sparks.length = 0;
      mode = 'playing';
      updateHud();
    }
    ui.play.blur();
    ui.overlay.classList.add('hidden');
    ui.overlay.inert = true; // hidden button can't be focused or pressed mid-run
    run();
  }

  function pause() {
    if (mode !== 'playing') return;
    mode = 'paused';
    keys.clear();
    showOverlay('paused. take a breather.', 'resume');
  }

  function gameOver() {
    mode = 'over';
    keys.clear();
    const isNew = state.score > best; // a tie is not a new best
    if (isNew) {
      best = state.score;
      setBest(best);
      ui.best.textContent = best;
    }
    const line = GAME_OVER_LINES[(Math.random() * GAME_OVER_LINES.length) | 0];
    const newBest = isNew ? ' new best 🔥' : '';
    showOverlay(`${line} score: ${state.score}.${newBest}`, 'run it back');
  }

  const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  const onKeyDown = (e) => {
    const k = KEYMAP[e.key];
    if (!k || mode !== 'playing') return;
    if (e.key.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  };
  const onKeyUp = (e) => {
    const k = KEYMAP[e.key];
    if (k) keys.delete(k);
  };

  function setTarget(e) {
    const r = canvas.getBoundingClientRect();
    targetX = ((e.clientX - r.left) / r.width) * W;
  }
  const onDown = (e) => { if (mode === 'playing') setTarget(e); };
  const onMove = (e) => {
    if (mode !== 'playing') return;
    if (e.pointerType === 'mouse' || e.buttons) setTarget(e);
  };
  const onLeave = () => { targetX = undefined; };
  const onUp = (e) => { if (e.pointerType !== 'mouse') targetX = undefined; };
  const onHide = () => { if (document.hidden) pause(); };
  const POINTER = [['pointerdown', onDown], ['pointermove', onMove], ['pointerleave', onLeave], ['pointerup', onUp], ['pointercancel', onUp]];

  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  for (const [t, f] of POINTER) ui.screen.addEventListener(t, f);
  ui.play.addEventListener('click', start);

  document.addEventListener('visibilitychange', onHide);
  addEventListener('blur', pause);
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!inView) pause();
  }, { threshold: 0.35 });
  io.observe(ui.screen);
  const ro = new ResizeObserver(measure);
  ro.observe(canvas);

  function destroy() {
    dead = true;
    halt();
    io.disconnect();
    ro.disconnect();
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    removeEventListener('blur', pause);
    document.removeEventListener('visibilitychange', onHide);
    for (const [t, f] of POINTER) ui.screen.removeEventListener(t, f);
    ui.play.removeEventListener('click', start);
    keys.clear();
    sparks.length = 0;
  }

  measure();
  return { start, pause, destroy, get mode() { return mode; }, get state() { return state; } };
}
