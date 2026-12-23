// The playground: a sticker board of loud, dumb toys. One shared rAF drives the visualizer and the letters.
// No AudioContext until a key press while sound is on (the sound button is the opt-in); it is closed on unmount.
import { initGame } from '../game/game.js';
import { createSynth } from './playground/synth.js';

const LIME = '#D4FF3A';
const BLUE = '#3D7BFF';
const KEYS = 'awsedftgyhujk'; // C4..C5: white keys a s d f g h j k, black keys on the row above
const NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
const WORD = 'yeet me';
const MARQUEE = 'lime ✦ blue ✦ chaos ✦ no rules ✦ no case files ✦ '.repeat(4);
const STAGES = [
  ['bro.', 'i said do not press'],
  ['the button is scared now. look what you did.', 'ok but why'],
  ['rude. flipping the whole panel.', 'put it back'],
  ['deleting the internet...', '...'],
  ['ok you win. the internet is fine, i checked. have some confetti.', 'again?'],
];
const R = Math.random;
const at = (n, o) => { for (const k in o) n.setAttribute(k, o[k]); return n; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  if (tag === 'button') n.type = 'button';
  return n;
}
function sticker(cls, title, sub) {
  const s = h('section', `pg-st ${cls}`);
  const t = h('h2', 'pg-tag', title);
  t.id = `${cls}-h`;
  s.setAttribute('aria-labelledby', t.id);
  s.append(t, h('p', 'pg-sub', sub));
  return s;
}

export async function mount(root, ctx) {
  const html = document.documentElement;
  const reducedNow = () => (html.dataset.motion ? html.dataset.motion === 'reduced' : ctx.reduced);
  let alive = true;
  const timers = new Set();
  const later = (fn, ms, every) => {
    const id = (every ? setInterval : setTimeout)(fn, ms);
    timers.add(id);
    return id;
  };
  const unlater = (id) => { clearTimeout(id); clearInterval(id); timers.delete(id); };

  // skeleton
  const section = h('section', 'pg');
  section.dataset.worldRoot = '';
  const head = h('header', 'pg-head');
  head.append(
    h('p', 'pg-kick', 'play / 4 toys / zero deadlines'),
    h('h1', '', ctx.world.title),
    h('p', 'pg-lede', 'no case files, no lessons. just toys. loud ones.'),
    h('p', 'pg-psst', 'psst: ↑ ↑ ↓ ↓ ← → ← → b a'),
  );
  const marq = at(h('div', 'pg-marq'), { 'aria-hidden': 'true' });
  marq.append(h('span', '', MARQUEE), h('span', '', MARQUEE));
  const board = h('div', 'pg-board');
  const colA = h('div', 'pg-col');
  const colB = h('div', 'pg-col');
  board.append(colA, colB);
  section.append(at(h('span', 'pg-deco'), { 'aria-hidden': 'true' }), head, marq, board);

  // ship it
  const gp = sticker('pg-game', 'ship it', 'dodge the bugs, catch the coffee, ship the thing. arrows or drag.');
  const [score, best] = [h('b', '', '0'), h('b', '', '0')];
  const lives = at(h('span', 'pg-lives', '♥♥♥'), { 'aria-label': 'lives' });
  const hud = h('div', 'pg-hud');
  hud.append(h('span', '', 'score '), lives, h('span', '', 'best '));
  hud.firstChild.append(score);
  hud.lastChild.append(best);
  const screen = h('div', 'pg-screen');
  const canvas = at(h('canvas', 'pg-cv'), { role: 'img', 'aria-label': 'ship it mini game' });
  const overlay = h('div', 'pg-ov');
  const msg = h('p', 'pg-msg', '←/→ or drag to move. catch ☕, dodge 🐛.');
  const play = h('button', 'pg-btn', 'play');
  overlay.append(h('p', 'pg-ovt', 'ship it'), msg, play);
  screen.append(canvas, overlay);
  gp.append(hud, screen);

  // synth
  const sp = sticker('pg-synth', 'synth', 'tap the keys, or hit a w s e d f t g y h u j k while this panel is hovered or focused.');
  const vizC = at(h('canvas', 'pg-viz'), { 'aria-hidden': 'true' });
  const kb = at(h('div', 'pg-kb'), { role: 'group', 'aria-label': 'synth keys, C4 to C5' });
  let whites = 0;
  [...KEYS].forEach((k, i) => {
    const black = [1, 3, 6, 8, 10].includes(i);
    const b = h('button', `pg-key ${black ? 'b' : 'w'}`);
    b.dataset.k = k;
    b.dataset.n = i - 9; // semitones from A4
    at(b, { 'aria-label': `${NAMES[i % 12]}${i < 12 ? 4 : 5}` });
    if (black) b.style.setProperty('--i', whites); else whites++;
    kb.append(b);
  });
  const soundNote = at(h('p', 'pg-snote'), { role: 'status' });
  sp.append(vizC, kb, soundNote);
  colA.append(gp, sp);

  // do not press
  const dp = sticker('pg-dnp', 'do not press', 'it is a button. it does nothing. probably.');
  const say = at(h('p', 'pg-say'), { role: 'status' });
  const dbtn = h('button', 'pg-big', 'do not press');
  const bar = at(h('div', 'pg-bar'), { hidden: '', 'aria-hidden': 'true' });
  const fill = h('i');
  bar.append(fill);
  dp.append(say, dbtn, bar);

  // gravity letters
  const lp = sticker('pg-ltr', 'yeet me', 'grab a letter and throw it. gravity is real in here.');
  const stage = at(h('div', 'pg-stage'), { role: 'group', 'aria-label': 'letters spelling yeet me that you can drag and throw. the shake button does the same without a pointer' });
  const letters = [];
  for (const ch of WORD) {
    if (ch === ' ') { letters[letters.length - 1].gap = true; continue; }
    const el = at(h('span', 'pg-l', ch), { 'aria-hidden': 'true' });
    stage.append(el);
    letters.push({ el, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, w: 0, h: 0, held: false, rest: true, gap: false });
  }
  const row = h('div', 'pg-row');
  const shakeBtn = h('button', 'pg-btn pg-shake', 'shake');
  const resetBtn = h('button', 'pg-btn pg-alt', 'reset');
  row.append(shakeBtn, resetBtn);
  lp.append(stage, row);
  colB.append(dp, lp);
  root.append(section);

  // game (a returning visitor's best from the old standalone page moves into prefs once)
  try {
    const old = Number(localStorage.getItem('shipit-best'));
    if (!ctx.prefs.get('shipitBest') && old > 0) ctx.prefs.set('shipitBest', old);
  } catch { /* storage blocked: start fresh */ }
  const game = initGame(canvas, { play, score, best, lives, msg, overlay, screen }, {
    getBest: () => ctx.prefs.get('shipitBest'),
    setBest: (v) => ctx.prefs.set('shipitBest', v),
  });

  // shared loop
  let raf = 0;
  let last = 0;
  let vizOn = false;
  let stageOn = false;
  const canGo = () => alive && !document.hidden;
  function frame(now) {
    raf = 0;
    if (!canGo() || reducedNow()) return; // calm mode never loops: it redraws on events
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    const a = vizOn && vizTick();
    const b = stageOn && physTick(dt);
    if (a || b) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (raf || !canGo()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  // synth: audio
  let ac = null;
  let synth = null;
  const held = new Set();
  const noteMsg = (text) => { soundNote.textContent = text; };
  const sound = () => ctx.player.sound();
  const OFF_NOTE = 'sound is off — turn it on up top';
  function syncMute() {
    if (sound() && soundNote.textContent === OFF_NOTE) noteMsg('');
    if (!synth) return;
    synth.setMuted(!sound());
    if (!sound()) synth.allOff();
  }
  function ensureAudio() {
    if (synth) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { noteMsg('no webaudio in this browser. sorry.'); return false; }
    ac = new AC(); // created by a key press while sound is on: that press is the user gesture
    synth = createSynth(ac);
    return true;
  }
  const offSound = ctx.player.on('change', syncMute);
  function afterKey() {
    if (reducedNow()) later(drawViz, 90); // static meter: one snapshot per key event
    else kick();
  }
  function noteOn(n) {
    if (held.has(n)) return;
    if (!sound()) { noteMsg(OFF_NOTE); return; } // never flip the global sound pref from here
    if (!ensureAudio()) return;
    if (ac.state === 'suspended') ac.resume();
    held.add(n);
    synth.press(n);
    kb.children[n + 9].classList.add('on');
    afterKey();
  }
  function noteOff(n) {
    if (!held.delete(n)) return;
    synth.release(n);
    kb.children[n + 9].classList.remove('on');
    afterKey();
  }
  const releaseAll = () => { for (const n of [...held]) noteOff(n); };

  // synth: visualizer
  const vg = vizC.getContext('2d');
  const bins = new Uint8Array(64);
  let vw = 0;
  let vh = 0;
  let grad = null;
  function drawViz() {
    if (!alive || !vw) return 0;
    if (synth) synth.analyser.getByteFrequencyData(bins); else bins.fill(0);
    vg.clearRect(0, 0, vw, vh);
    vg.fillStyle = grad;
    const bw = vw / 28;
    let peak = 0;
    for (let i = 0; i < 28; i++) {
      peak = Math.max(peak, bins[i]);
      const bh = Math.max(3, (bins[i] / 255) ** 0.85 * (vh - 4));
      vg.fillRect(i * bw + 2, vh - bh, bw - 4, bh);
    }
    return peak;
  }
  const vizTick = () => drawViz() > 3 || Boolean(synth && synth.active);
  function fitViz() {
    const r = vizC.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = r.width;
    vh = r.height;
    vizC.width = Math.round(vw * dpr);
    vizC.height = Math.round(vh * dpr);
    vg.setTransform(dpr, 0, 0, dpr, 0, 0);
    grad = vg.createLinearGradient(0, vh, 0, 0);
    grad.addColorStop(0, BLUE);
    grad.addColorStop(1, LIME);
    drawViz();
  }

  // synth: input (keys only count while the panel is hovered or focused)
  const keyIndex = (e) => (e.key.length === 1 ? KEYS.indexOf(e.key.toLowerCase()) : -1);
  const onKeyDown = (e) => {
    const i = keyIndex(e);
    if (i < 0 || e.ctrlKey || e.metaKey || e.altKey || e.repeat || game.mode === 'playing') return;
    if (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    if (!sp.matches(':hover') && !sp.contains(document.activeElement)) return;
    e.preventDefault();
    noteOn(i - 9);
  };
  const onKeyUp = (e) => { const i = keyIndex(e); if (i >= 0) noteOff(i - 9); };
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', releaseAll);
  const semi = (e) => { const k = e.target.closest('.pg-key'); return k ? Number(k.dataset.n) : NaN; };
  kb.addEventListener('pointerdown', (e) => { const n = semi(e); if (!isNaN(n)) noteOn(n); });
  for (const t of ['pointerup', 'pointerout', 'pointercancel']) {
    kb.addEventListener(t, (e) => { const n = semi(e); if (!isNaN(n)) noteOff(n); });
  }
  kb.addEventListener('click', (e) => { // space/enter on a focused key: a short tap
    const n = semi(e);
    if (isNaN(n) || e.detail !== 0) return;
    noteOn(n);
    later(() => noteOff(n), 260);
  });

  // do not press
  let step = 0;
  let busy = false;
  dbtn.addEventListener('click', () => {
    if (busy) return;
    const i = step;
    step = (step + 1) % STAGES.length;
    const calm = reducedNow();
    [say.textContent, dbtn.textContent] = STAGES[i];
    if (i === 1 && !calm) dbtn.classList.add('shook');
    if (i === 2 && !calm) dp.classList.add('flip');
    if (i >= 3) dp.classList.remove('flip');
    if (i === 3) {
      busy = true;
      bar.hidden = false;
      fill.style.width = '0%';
      let p = 0;
      const id = later(() => {
        p = Math.min(100, p + 9 + R() * 16);
        fill.style.width = `${p}%`;
        if (p < 100) return;
        unlater(id);
        busy = false;
        say.textContent = 'deleting the internet... done. jk. it grew back.';
      }, 280, true);
    }
    if (i === 4) {
      dbtn.classList.remove('shook');
      bar.hidden = true;
      if (calm) return;
      const r = dbtn.getBoundingClientRect();
      import('../confetti.js').then((m) => { if (alive) m.burst(r.left + r.width / 2, r.top, 90); }).catch(() => {});
    }
  });

  // gravity letters
  let sw = 0;
  let sh = 0;
  const maxX = (l) => Math.max(0, sw - l.w);
  const floor = (l) => Math.max(0, sh - l.h - 4);
  const paint = (l) => { l.el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) rotate(${l.r.toFixed(1)}deg)`; };
  function fitStage() {
    sw = stage.clientWidth;
    sh = stage.clientHeight;
    for (const l of letters) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
  }
  function deal() {
    fitStage();
    const calm = reducedNow();
    const adv = (l) => l.w + (l.gap ? 26 : 4);
    let x = Math.max(6, (sw - letters.reduce((s, l) => s + adv(l), 0)) / 2);
    for (const l of letters) {
      Object.assign(l, {
        x, y: calm ? floor(l) : 8 + R() * 30, r: calm ? 0 : (R() - 0.5) * 50,
        vx: calm ? 0 : (R() - 0.5) * 240, vy: 0, vr: calm ? 0 : (R() - 0.5) * 160, held: false, rest: calm,
      });
      l.el.classList.remove('held');
      x += adv(l);
      paint(l);
    }
    kick();
  }
  function physTick(dt) {
    let awake = false;
    for (const l of letters) {
      if (l.held || l.rest) continue;
      awake = true;
      l.vy += 2200 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.r += l.vr * dt;
      if (l.x < 0 || l.x > maxX(l)) { l.x = clamp(l.x, 0, maxX(l)); l.vx *= -0.6; l.vr *= -0.6; }
      if (l.y >= floor(l)) {
        l.y = floor(l);
        if (Math.abs(l.vy) > 90) {
          l.vy *= -0.5; l.vx *= 0.85; l.vr = l.vr * 0.7 + (R() - 0.5) * 120;
        } else {
          const f = Math.max(0, 1 - 7 * dt);
          l.vy = 0; l.vx *= f; l.vr *= f;
          if (Math.abs(l.vx) < 8 && Math.abs(l.vr) < 20) { l.vx = l.vr = 0; l.rest = true; }
        }
      }
      paint(l);
    }
    return awake;
  }
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    const l = letters.find((x) => x.el === e.target);
    if (!l || drag) return;
    const r = stage.getBoundingClientRect();
    l.el.setPointerCapture(e.pointerId);
    Object.assign(l, { held: true, rest: false, vx: 0, vy: 0, vr: 0 });
    l.el.classList.add('held');
    drag = { l, id: e.pointerId, r, ox: e.clientX - r.left - l.x, oy: e.clientY - r.top - l.y, px: e.clientX, py: e.clientY, t: e.timeStamp };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { l } = drag;
    const dt = Math.max((e.timeStamp - drag.t) / 1000, 0.008);
    l.x = clamp(e.clientX - drag.r.left - drag.ox, 0, maxX(l));
    l.y = clamp(e.clientY - drag.r.top - drag.oy, 0, floor(l));
    l.vx = l.vx * 0.5 + ((e.clientX - drag.px) / dt) * 0.5;
    l.vy = l.vy * 0.5 + ((e.clientY - drag.py) / dt) * 0.5;
    l.r = clamp(l.vx * 0.02, -25, 25);
    Object.assign(drag, { px: e.clientX, py: e.clientY, t: e.timeStamp });
    paint(l);
  });
  const letGo = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { l, t } = drag;
    drag = null;
    l.held = false;
    l.el.classList.remove('held');
    if (e.timeStamp - t > 90 || reducedNow()) l.vx = l.vy = 0; // stopped before letting go, or calm: just drop it
    l.vx = clamp(l.vx, -2400, 2400);
    l.vy = clamp(l.vy, -2400, 2400);
    l.vr = l.vx * 0.12;
    l.rest = reducedNow(); // calm: letters only go where you put them
    kick();
  };
  stage.addEventListener('pointerup', letGo);
  stage.addEventListener('pointercancel', letGo);
  shakeBtn.addEventListener('click', () => {
    for (const l of letters) {
      if (l.held) continue;
      Object.assign(l, { vy: -(600 + R() * 800), vx: (R() - 0.5) * 900, vr: (R() - 0.5) * 600, rest: false });
    }
    kick();
  });
  resetBtn.addEventListener('click', deal);

  // observers + lifecycle
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (e.target === vizC) { vizOn = e.isIntersecting; if (vizOn) drawViz(); } else stageOn = e.isIntersecting;
    }
    kick();
  });
  const ro = new ResizeObserver((es) => {
    for (const e of es) {
      if (e.target === vizC) { fitViz(); continue; }
      fitStage();
      for (const l of letters) {
        l.x = clamp(l.x, 0, maxX(l));
        l.y = Math.min(l.y, floor(l));
        if (!l.held && !reducedNow()) l.rest = false;
        paint(l);
      }
      kick();
    }
  });
  for (const el of [vizC, stage]) { io.observe(el); ro.observe(el); }
  const onVis = () => { if (document.hidden) { stop(); releaseAll(); } else kick(); };
  document.addEventListener('visibilitychange', onVis);
  fitViz();
  deal();

  return {
    unmount() {
      alive = false;
      stop();
      for (const id of timers) { clearTimeout(id); clearInterval(id); }
      io.disconnect();
      ro.disconnect();
      removeEventListener('keydown', onKeyDown);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVis);
      offSound();
      game.destroy();
      if (synth) synth.allOff();
      if (ac) ac.close().catch(() => {});
      section.remove();
    },
  };
}
