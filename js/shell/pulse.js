// Beat pulse: turns the playing track's tempo grid (music.json `beat: { bpm, offset }`) into
// :root --beat (1 on each beat, decaying to ~0 before the next) and --spb (seconds per beat),
// mirrored to window.__beat. Loaded lazily by the theme controller. YouTube audio can't be
// analysed, so the phase comes from the player's own clock: seeks and pauses stay in sync.

const DECAY = 6; // exp(-6) ~ 0.0025 by the next beat
const EPS = 1e-9; // float slop: offset + k * 60 / bpm must land exactly on a beat
const MAX_EXTRAPOLATE = 0.35; // s: never run ahead of a stalled clock for longer than this
const RESYNC = 0.1; // s: a report this far behind our estimate is a seek or a stall, not coarseness
const TAP_GAP = 2; // s of player time between taps that starts a fresh calibration
const TAP_COUNT = 8;

// the dock disc is shell CSS, but its beat rule lives here so it stays out of the cold load
export const DISC_CSS = '.player[data-state=playing] .disc{scale:calc(1 + var(--beat,0)*.06);'
  + 'box-shadow:0 0 calc(var(--beat,0)*10px) rgba(212,255,58,calc(var(--beat,0)*.55))}'
  + 'html[data-motion=reduced] .disc{scale:none;box-shadow:none}';

export function beatEnvelope(t, bpm, offset = 0) {
  if (!(bpm > 0) || !(t >= offset)) return 0;
  const b = ((t - offset) * bpm) / 60;
  let phase = b - Math.floor(b);
  if (phase < EPS || phase > 1 - EPS) phase = 0;
  return Math.exp(-DECAY * phase) || 0; // NaN (infinite t) -> 0
}

// circular mean of the taps' phase within a beat, in [0, 60 / bpm). null without taps.
export function tapOffset(taps, bpm) {
  if (!taps.length) return null;
  const spb = 60 / bpm;
  let x = 0;
  let y = 0;
  for (const t of taps) {
    const a = ((t % spb) / spb) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  const a = Math.atan2(y, x);
  return (((a < 0 ? a + 2 * Math.PI : a) / (2 * Math.PI)) * spb) % spb;
}

// Player time at performance.now() `now` (ms), extrapolated between getCurrentTime() reports.
// A coarse clock's fresh report already trails the truth by up to a frame (we only see it on
// the next frame), so the anchor moves only forward, or on a real jump (seek, stall, restart).
export function createClock(read) {
  let seen = NaN; // last report and when we saw it
  let seenAt = 0;
  let base = NaN; // extrapolation anchor
  let baseAt = 0;
  const clock = (now) => {
    const t = read();
    if (t !== seen) {
      seen = t;
      seenAt = now;
      const est = base + (now - baseAt) / 1000;
      if (!(t <= est && est - t < RESYNC)) { base = t; baseAt = now; }
    }
    return base + (Math.min(now, seenAt + MAX_EXTRAPOLATE * 1000) - baseAt) / 1000;
  };
  clock.reset = () => { seen = NaN; base = NaN; };
  return clock;
}

let api = null;

export function attach(player) {
  if (api) return api;
  const root = document.documentElement;
  document.head.append(Object.assign(document.createElement('style'), { textContent: DISC_CSS }));
  let raf = 0;
  let ticks = 0;
  let shown = '';
  let spbFor = null;
  const clock = createClock(() => player.time());
  let taps = [];

  const beatTrack = () => {
    const t = player.current();
    return t && t.beat ? t : null;
  };
  const wanted = () => (player.state() === 'playing' && !document.hidden
    && root.dataset.motion !== 'reduced' ? beatTrack() : null);

  function write(v) {
    if (v === shown) return;
    shown = v;
    root.style.setProperty('--beat', v);
    window.__beat = Number(v);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clock.reset(); // re-anchor on the next start: the clock may have jumped while stopped
    write('0');
  }

  function frame(now) {
    raf = 0;
    const t = wanted();
    if (!t) return stop();
    ticks++;
    write(beatEnvelope(clock(now), t.beat.bpm, t.beat.offset).toFixed(3));
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    const t = wanted();
    if (!t) return stop();
    if (t !== spbFor) {
      spbFor = t;
      root.style.setProperty('--spb', `${+(60 / t.beat.bpm).toFixed(4)}s`);
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // console helper: tap along ~8 times, paste the printed offset into content/music.json
  function tap() {
    const t = beatTrack();
    if (!t || player.state() !== 'playing') {
      console.log('universe.tap(): play a track that has a beat first.');
      return null;
    }
    const now = clock(performance.now());
    if (taps.length && (now - taps[taps.length - 1] > TAP_GAP || now < taps[taps.length - 1])) taps = [];
    taps.push(now);
    const offset = Number(tapOffset(taps, t.beat.bpm).toFixed(3));
    const done = taps.length >= TAP_COUNT;
    console.log(done
      ? `universe.tap(): ${t.id} -> "beat": { "bpm": ${t.beat.bpm}, "offset": ${offset} }  (paste into content/music.json)`
      : `universe.tap(): ${taps.length}/${TAP_COUNT}, offset so far ${offset}`);
    if (done) taps = [];
    return offset;
  }

  player.on('change', sync);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  window.universe = Object.assign(window.universe || {}, {
    tap,
    // read-only debug view: is the loop live, frames run so far, the player clock
    pulse: { get running() { return raf !== 0; }, get ticks() { return ticks; }, get time() { return player.time(); } },
  });
  sync();
  api = { sync, stop };
  return api;
}
