import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../js/shell/player.js';
import { createPrefs } from '../js/core/prefs.js';

// a tiny DOM: just enough surface for createPlayer
function el(id) {
  return {
    id, dataset: {}, hidden: false, textContent: '', children: [], handlers: {},
    addEventListener(t, f) { (this.handlers[t] ||= []).push(f); },
    click() { for (const f of this.handlers.click || []) f({ target: this }); },
    setAttribute() {}, focus() {}, append() {}, querySelectorAll: () => [],
    replaceChildren(...c) { this.children = c; },
  };
}
function makeDock() {
  const nodes = {
    '.player-stage': el(), '#yt-slot': el('yt-slot'), '.player-title': el(), '.player-artist': el(), '#player-note': el(),
    '#player-disc': el(), '#player-list': el(), '[data-act="toggle"]': el(), '[data-act="next"]': el(), '[data-act="open"]': el(),
  };
  const dock = { ...el(), querySelector: (s) => nodes[s] };
  return { dock, nodes };
}

const TRACKS = [
  { id: 'a', title: 'A', youtubeId: 'aaa', searchUrl: 'https://x.test/a' },
  { id: 'b', title: 'B', youtubeId: 'bbb', searchUrl: 'https://x.test/b' },
];

let made; // every fake YT.Player, in creation order
let opened;
beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  made = [];
  opened = [];
  globalThis.location = { origin: 'http://127.0.0.1' };
  globalThis.document = { createElement: () => el(), head: { append() {} } };
  globalThis.window = {
    open: (...a) => opened.push(a),
    YT: {
      PlayerState: { PLAYING: 1, PAUSED: 2, BUFFERING: 3, ENDED: 0 },
      Player: class {
        constructor(slot, cfg) {
          this.slot = slot; this.cfg = cfg; this.calls = []; made.push(this);
        }
        loadVideoById(id) { this.calls.push(['load', id]); }
        mute() { this.calls.push(['mute']); }
        unMute() { this.calls.push(['unMute']); }
        destroy() { this.calls.push(['destroy']); }
        pauseVideo() { this.calls.push(['pause']); }
        playVideo() {}
      },
    },
  };
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.window; delete globalThis.document; delete globalThis.location;
});

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

function setup(sound = false) {
  const prefs = createPrefs(null);
  prefs.set('sound', sound);
  const { dock, nodes } = makeDock();
  const player = createPlayer({ dock, prefs });
  player.setTracks(TRACKS);
  return { prefs, player, nodes };
}

test('a tap on play turns sound on', async () => {
  const { prefs, player } = setup(false);
  player.play('a', true);
  await settle();
  assert.equal(prefs.get('sound'), true);
  made[0].cfg.events.onReady();
  await settle();
  assert.deepEqual(made[0].calls.at(-1), ['load', 'aaa']);
});

test('auto-advance after ENDED never turns muted sound back on', async () => {
  const { prefs, player } = setup(false);
  player.play('a'); // no gesture
  await settle();
  made[0].cfg.events.onReady();
  await settle();
  assert.equal(prefs.get('sound'), false);
  made[0].calls.length = 0;
  made[0].cfg.events.onStateChange({ data: 0 }); // ENDED -> next()
  await settle();
  assert.equal(player.current().id, 'b');
  assert.equal(prefs.get('sound'), false, 'sound stays off');
  assert.ok(!made[0].calls.some((c) => c[0] === 'unMute'), 'never unmuted');
  assert.deepEqual(made[0].calls.filter((c) => c[0] !== 'mute'), [['load', 'bbb']]);
  assert.ok(made[0].calls.some((c) => c[0] === 'mute'), 'muted before loading');
});

test('auto-advance keeps sound on when the visitor already opted in', async () => {
  const { prefs, player } = setup(true);
  player.play('a');
  await settle();
  made[0].cfg.events.onReady();
  await settle();
  made[0].cfg.events.onStateChange({ data: 0 });
  await settle();
  assert.equal(prefs.get('sound'), true);
  assert.ok(made[0].calls.some((c) => c[0] === 'unMute'));
});

test('the toggle, next and track-list taps are gestures', async () => {
  const taps = [
    (n) => n['[data-act="toggle"]'].click(),
    (n) => n['[data-act="next"]'].click(),
    (n) => n['#player-list'].handlers.click[0]({ target: { closest: () => ({ dataset: { id: 'b' } }) } }),
  ];
  for (const tap of taps) {
    const { prefs, nodes } = setup(false);
    tap(nodes);
    await settle();
    assert.equal(prefs.get('sound'), true);
  }
});

test('a player that never becomes ready is replaced by a fresh slot, and a retry builds on it', async () => {
  const { player, nodes } = setup(false);
  const stage = nodes['.player-stage'];
  const firstSlot = nodes['#yt-slot'];
  player.play('a', true);
  await settle();
  assert.equal(made.length, 1);
  assert.equal(made[0].slot, firstSlot);
  mock.timers.tick(10000);
  await settle();
  assert.ok(made[0].calls.some((c) => c[0] === 'destroy'), 'half-built player destroyed');
  assert.equal(stage.children.length, 1);
  const fresh = stage.children[0];
  assert.notEqual(fresh, firstSlot);
  assert.equal(fresh.id, 'yt-slot');
  assert.equal(player.state(), 'idle');
  player.play('a', true); // retry
  await settle();
  assert.equal(made.length, 2);
  assert.equal(made[1].slot, fresh);
});

test('the ready timeout is cleared once the player is ready', async () => {
  const { player, nodes } = setup(false);
  player.play('a', true);
  await settle();
  made[0].cfg.events.onReady();
  await settle();
  mock.timers.tick(10000);
  await settle();
  assert.ok(!made[0].calls.some((c) => c[0] === 'destroy'));
  assert.equal(nodes['.player-stage'].children.length, 0);
  assert.equal(player.state(), 'loading');
});

test('time() is the youtube clock, or 0 before there is a player', async () => {
  const { player } = setup(false);
  assert.equal(player.time(), 0);
  player.play('a', true);
  await settle();
  assert.equal(player.time(), 0, 'no clock on the fake yet');
  made[0].getCurrentTime = () => 12.5;
  assert.equal(player.time(), 12.5);
  made[0].getCurrentTime = () => undefined;
  assert.equal(player.time(), 0);
});

test('an onEnded hook replaces next() on ENDED', async () => {
  const { player } = setup(false);
  const seen = [];
  player.onEnded(() => seen.push(player.current().id));
  player.play('a');
  await settle();
  made[0].cfg.events.onReady();
  await settle();
  made[0].calls.length = 0;
  made[0].cfg.events.onStateChange({ data: 0 });
  await settle();
  assert.deepEqual(seen, ['a']);
  assert.equal(player.current().id, 'a', 'next() was not called');
  assert.ok(!made[0].calls.some((c) => c[0] === 'load'));
});

test('sound off persists muted; sound on (button or a tap on play) clears it', async () => {
  const { prefs, player } = setup(true);
  player.setSound(false);
  assert.equal(prefs.get('muted'), true);
  player.setSound(true);
  assert.equal(prefs.get('muted'), false);
  player.setSound(false);
  player.play('a', true);
  await settle();
  assert.equal(prefs.get('muted'), false);
});

/* ---------- a search-only pick while the video is still loading ---------- */

async function loadingA() {
  const s = setup(true);
  s.player.setTracks([...TRACKS, { id: 's', title: 'S', searchUrl: 'https://x.test/s' }]);
  s.player.play('a', true);
  await settle();
  made[0].cfg.events.onReady();
  await settle();
  made[0].calls.length = 0;
  assert.equal(s.player.state(), 'loading');
  return s;
}

test('picking a search-only track while a video is loading pauses that video', async () => {
  const { player } = await loadingA();
  player.play('s', true);
  assert.deepEqual(made[0].calls, [['pause']]);
  assert.equal(player.state(), 'idle');
  assert.equal(player.current().id, 's');
  assert.equal(opened.length, 1);
});

test('a late PLAYING, PAUSED or ENDED from the old video cannot relabel a search-only pick', async () => {
  const { player, nodes } = await loadingA();
  player.play('s', true);
  for (const data of [1, 3, 2, 0]) {
    made[0].cfg.events.onStateChange({ data });
    await settle();
    assert.equal(player.state(), 'idle', `state after ${data}`);
    assert.equal(player.current().id, 's');
  }
  assert.equal(nodes['.player-title'].textContent, 'S');
  assert.equal(opened.length, 1, 'ENDED did not advance to the next track');
  made[0].cfg.events.onError({ data: 150 });
  assert.equal(nodes['#player-note'].textContent, '', 'no embed-error note for a track we never embedded');
});

test('pausing for a search-only pick copes with a player that is not ready yet', async () => {
  const { player } = setup(true);
  player.setTracks([...TRACKS, { id: 's', title: 'S', searchUrl: 'https://x.test/s' }]);
  player.play('a', true);
  await settle();
  made[0].pauseVideo = undefined; // the real iframe API has no methods before onReady
  player.play('s', true);
  assert.equal(player.state(), 'idle');
  made[0].cfg.events.onReady();
  await settle();
  assert.ok(!made[0].calls.some((c) => c[0] === 'load'), 'the superseded track never loads');
});

test('a track that is still current keeps its state events', async () => {
  const { player } = await loadingA();
  made[0].cfg.events.onStateChange({ data: 1 });
  assert.equal(player.state(), 'playing');
  made[0].cfg.events.onStateChange({ data: 2 });
  assert.equal(player.state(), 'paused');
});
