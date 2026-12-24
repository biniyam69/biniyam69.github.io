import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoStart, endedAction, needsCue, start, SETTLE_MS, CUE_MS } from '../js/shell/theme.js';
import { createPrefs } from '../js/core/prefs.js';

const ANGEL = { id: 'angel', title: 'Angel', youtubeId: 'TzW6ZsH2JUE', theme: true, beat: { bpm: 107.3, offset: 0 } };
const OTHER = { id: 'voyage', title: 'Voyage', youtubeId: 'NlgmH5q9uNk' };

/* ---------- pure decisions ---------- */

test('shouldAutoStart: only an untouched, unmuted player with a theme track', () => {
  const base = { theme: ANGEL, muted: false, state: 'idle', current: null };
  assert.equal(shouldAutoStart(base), true);
  assert.equal(shouldAutoStart({ ...base, muted: true }), false, 'muted');
  assert.equal(shouldAutoStart({ ...base, theme: null }), false, 'no theme track');
  for (const state of ['loading', 'playing', 'paused']) {
    assert.equal(shouldAutoStart({ ...base, state }), false, state);
  }
  assert.equal(shouldAutoStart({ ...base, current: OTHER }), false, 'the gesture already picked a track');
});

test('endedAction: theme mode replays the theme, otherwise the old next()', () => {
  assert.equal(endedAction({ theme: ANGEL, muted: false }), 'theme');
  assert.equal(endedAction({ theme: ANGEL, muted: true }), 'next');
  assert.equal(endedAction({ theme: null, muted: false }), 'next');
});

/* ---------- start(): the first-gesture controller, against a fake player ---------- */

let listeners;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  listeners = {};
  globalThis.addEventListener = (t, f) => { (listeners[t] ||= new Set()).add(f); };
  globalThis.removeEventListener = (t, f) => { listeners[t]?.delete(f); };
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.addEventListener;
  delete globalThis.removeEventListener;
});

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const fire = (t) => { for (const f of [...(listeners[t] || [])]) f({ type: t }); };

function fakePlayer() {
  const changes = new Set();
  const p = {
    st: 'idle', cur: null, snd: false, plays: [], nexts: 0, ended: null,
    state: () => p.st, current: () => p.cur, sound: () => p.snd,
    play(t, gesture) { p.plays.push([t.id, Boolean(gesture)]); p.cur = t; p.st = 'loading'; },
    next() { p.nexts++; },
    onEnded(fn) { p.ended = fn; },
    on(ev, fn) { changes.add(fn); return () => changes.delete(fn); },
    emit() { for (const fn of changes) fn({ track: p.cur, state: p.st, playing: p.st === 'playing', sound: p.snd }); },
  };
  return p;
}
const content = (music = [OTHER, ANGEL]) => () => Promise.resolve({ music });

async function begin({ muted = false, music } = {}) {
  const prefs = createPrefs(null);
  prefs.set('muted', muted);
  const player = fakePlayer();
  const done = start(player, prefs, content(music));
  await settle();
  return { prefs, player, done };
}

test('start: plays the theme as a gesture once the tap has settled', async () => {
  const { player, done } = await begin();
  assert.deepEqual(player.plays, [], 'not before the tap settles');
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, [['angel', true]]);
});

test('start: a persisted mute means nothing plays', async () => {
  const { player, done } = await begin({ muted: true });
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, []);
});

test('start: the tap\'s own click runs first, so a sleeve or play tap wins over the theme', async () => {
  const { player, done } = await begin();
  fire('click'); // capture-phase listener sees the click first...
  player.play(OTHER, true); // ...then the sleeve's own handler plays its track
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, [['voyage', true]], 'the theme stayed out of it');
  assert.equal(listeners.click.size, 0, 'click listener removed');
});

test('start: a click decides right away instead of waiting out the settle timer', async () => {
  const { player, done } = await begin();
  fire('click');
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, [['angel', true]]);
});

test('start: ENDED replays the theme, and returns to it after another track, without next()', async () => {
  const { player, done } = await begin();
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  player.plays.length = 0;
  player.ended(); // angel ended
  player.cur = OTHER;
  player.ended(); // another track ended
  assert.deepEqual(player.plays, [['angel', false], ['angel', false]], 'not a gesture: sound left alone');
  assert.equal(player.nexts, 0);
});

test('start: once muted, ENDED falls back to next()', async () => {
  const { prefs, player, done } = await begin();
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  player.plays.length = 0;
  prefs.set('muted', true);
  player.ended();
  assert.equal(player.nexts, 1);
  assert.deepEqual(player.plays, []);
});

test('start: turning sound on with nothing playing starts the theme; with a paused track it does not', async () => {
  const { prefs, player, done } = await begin({ muted: true });
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, []);
  prefs.set('muted', false); // what player.setSound(true) does
  player.snd = true;
  player.emit();
  assert.deepEqual(player.plays, [['angel', true]]);

  const b = await begin({ muted: true });
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await b.done;
  b.player.cur = OTHER;
  b.player.st = 'paused';
  b.prefs.set('muted', false);
  b.player.snd = true;
  b.player.emit();
  assert.deepEqual(b.player.plays, []);
});

test('start: with no theme track it changes nothing', async () => {
  const { player, done } = await begin({ music: [OTHER] });
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, []);
  assert.equal(player.ended, null, 'ENDED keeps the old next()');
});

/* ---------- "tap to play" cue: autoplay blocked, the dock sits in `loading` ---------- */

test('needsCue: only while the theme we auto-started is still loading', () => {
  assert.equal(needsCue({ state: 'loading', current: ANGEL, theme: ANGEL }), true);
  for (const state of ['idle', 'playing', 'paused']) {
    assert.equal(needsCue({ state, current: ANGEL, theme: ANGEL }), false, state);
  }
  assert.equal(needsCue({ state: 'loading', current: OTHER, theme: ANGEL }), false, 'a track the visitor picked');
  assert.equal(needsCue({ state: 'loading', current: ANGEL, theme: null }), false);
});

async function autoStart(cue) {
  const prefs = createPrefs(null);
  const player = fakePlayer();
  const done = start(player, prefs, content(), cue);
  await settle();
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  assert.deepEqual(player.plays, [['angel', true]]);
  return player;
}

test('start: still loading 3 s after the auto-start shows the cue once', async () => {
  const shown = [];
  const player = await autoStart((p, t) => shown.push([p, t.id]));
  assert.equal(CUE_MS, 3000);
  mock.timers.tick(CUE_MS - 1);
  assert.deepEqual(shown, [], 'not before 3 s');
  mock.timers.tick(1);
  assert.deepEqual(shown, [[player, 'angel']]);
  mock.timers.tick(10000);
  assert.equal(shown.length, 1, 'once');
});

test('start: no cue when playback began within 3 s', async () => {
  const shown = [];
  const player = await autoStart((p) => shown.push(p));
  player.st = 'playing';
  mock.timers.tick(CUE_MS + 1);
  assert.deepEqual(shown, []);
});

test('start: no cue when the visitor is muted, so the theme never started', async () => {
  const shown = [];
  const prefs = createPrefs(null);
  prefs.set('muted', true);
  const player = fakePlayer();
  const done = start(player, prefs, content(), (p) => shown.push(p));
  await settle();
  mock.timers.tick(SETTLE_MS);
  mock.timers.tick(0);
  await done;
  mock.timers.tick(CUE_MS * 2);
  assert.deepEqual(player.plays, []);
  assert.deepEqual(shown, []);
});
