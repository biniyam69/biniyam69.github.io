// Angel theme: loaded by the shell on the visitor's first tap or key. It starts the theme track
// (music.json `theme: true`) unless they muted or that tap already started something, loops it,
// and brings it back whenever another track ends. It also wakes the beat pulse for beat tracks.

// a tap's click can trail its pointerup (touch taps arrive as a separate event); wait for it,
// or this long, so the tap's own handler (a sleeve, play, sound) always runs before we decide
export const SETTLE_MS = 300;

export const shouldAutoStart = ({ theme, muted, state, current }) =>
  Boolean(theme) && !muted && state === 'idle' && !current;

// iOS/Safari can refuse unmuted autoplay after the lazy import chain: the dock then sits in
// `loading` with no sound. After CUE_MS of that, offer a tap, which is a fresh gesture.
export const CUE_MS = 3000;
export const needsCue = ({ state, current, theme }) => Boolean(theme) && state === 'loading' && current === theme;

function showCue(player) {
  const bar = typeof document !== 'undefined' && document.querySelector('#player .player-bar');
  if (!bar) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'tap to play';
  b.style.cssText = 'display:block;width:100%;padding:8px 14px 0;border:0;background:none;color:var(--lime);'
    + 'font:700 13px/1.4 var(--mono);text-align:left;cursor:pointer';
  const off = player.on('change', (d) => { if (d.state !== 'loading') { b.remove(); off(); } });
  b.addEventListener('click', () => { b.remove(); off(); player.play(player.current(), true); });
  bar.before(b);
}

// failed: the theme errored once (embed refused, region block); never loop on it again
export const endedAction = ({ theme, muted, failed }) => (theme && !muted && !failed ? 'theme' : 'next');
// the dock fell to idle on the theme from loading/playing (play() emits idle once while picking it)
export const themeFailed = (d, theme, prev) => Boolean(theme) && d.track === theme && d.state === 'idle'
  && (prev === 'loading' || prev === 'playing');

export const announcement = (t) => `playing ${t.title} by ${t.artist}. the sound button turns it off.`;
const say = (text) => {
  const live = typeof document !== 'undefined' && document.querySelector('#announcer');
  if (live) live.textContent = text;
};

function settled() {
  return new Promise((resolve) => {
    const done = () => {
      removeEventListener('click', done, true);
      clearTimeout(timer);
      setTimeout(resolve, 0); // after every click handler, not just the capture-phase ones
    };
    const timer = setTimeout(done, SETTLE_MS);
    addEventListener('click', done, true);
  });
}

let pulse = null;
function wakePulse(player) {
  if (!pulse) {
    pulse = import('./pulse.js').then((m) => m.attach(player));
    pulse.catch((err) => { pulse = null; console.error('beat pulse failed to load', err); });
  }
}

export async function start(player, prefs, getContent, cue = showCue) {
  const tapDone = settled();
  const { music } = await getContent();
  const theme = music.find((t) => t.theme && t.youtubeId) || null;
  const view = () => ({ theme, muted: prefs.get('muted'), state: player.state(), current: player.current() });

  let sound = player.sound();
  let failed = false;
  let auto = false; // we (not the visitor) put the theme on after another track ended
  let last = null;
  const onChange = (d) => {
    const prev = last;
    last = d.state;
    if (!failed && themeFailed(d, theme, prev)) {
      failed = true;
      if (auto) player.next(); // the music was running; do not let it go quiet
    }
    // sound switched on with nothing going: that is a request for music
    if (d.sound && !sound && shouldAutoStart(view())) player.play(theme, true);
    sound = d.sound;
    if (d.playing && d.track && d.track.beat) wakePulse(player);
  };
  player.on('change', onChange);
  onChange({ track: player.current(), playing: player.state() === 'playing', sound });

  if (!theme) return;
  player.onEnded(() => {
    if (endedAction({ ...view(), failed }) !== 'theme') return player.next();
    auto = true;
    player.play(theme);
  });
  await tapDone;
  if (!shouldAutoStart(view())) return;
  player.play(theme, true);
  say(announcement(theme));
  setTimeout(() => { if (needsCue(view())) cue(player, theme); }, CUE_MS);
}
