import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { initGame } from '../js/game/game.js';

// just enough DOM for initGame: window key listeners, a frame queue we step by hand, and an optional open <dialog>
const noop = () => {};
const ctx2d = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
const el = () => ({
  textContent: '', inert: false, offsetWidth: 0, blur: noop, focus: noop, addEventListener: noop, removeEventListener: noop,
  classList: { add: noop, remove: noop },
});

let win; // window-level listeners
let frames;
let dialogOpen;
let saved;
const KEYS = ['addEventListener', 'removeEventListener', 'requestAnimationFrame', 'cancelAnimationFrame', 'IntersectionObserver', 'ResizeObserver', 'document', 'devicePixelRatio'];

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  win = {};
  frames = [];
  dialogOpen = false;
  Object.assign(globalThis, {
    addEventListener: (t, f) => { (win[t] ||= new Set()).add(f); },
    removeEventListener: (t, f) => { win[t]?.delete(f); },
    requestAnimationFrame: (f) => frames.push(f),
    cancelAnimationFrame: noop,
    IntersectionObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    devicePixelRatio: 1,
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { hidden: false, addEventListener: noop, removeEventListener: noop, querySelector: (s) => (s === 'dialog[open]' && dialogOpen ? {} : null) },
  });
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k];
  }
});

function boot() {
  const canvas = {
    getContext: () => ctx2d, width: 0, height: 0,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
  };
  const ui = { play: el(), score: el(), best: el(), lives: el(), msg: el(), overlay: el(), screen: el() };
  const game = initGame(canvas, ui, { getBest: () => 0, setBest: noop });
  return { game, ui };
}
const press = (key, target = {}) => { for (const f of win.keydown) f({ key, target, preventDefault: noop }); };
const release = (key) => { for (const f of win.keyup) f({ key }); };
let now = 0;
const tick = (n = 1) => { for (let i = 0; i < n; i++) { now += 16; const f = frames.shift(); if (f) f(now); } };

test('a held key steers the ship (control for the cases below)', () => {
  const { game } = boot();
  game.start();
  tick(2);
  const x0 = game.state.player.x;
  press('d');
  tick(10);
  assert.ok(game.state.player.x > x0);
  release('d');
  game.destroy();
});

test('keys typed into an input never steer the ship', () => {
  const { game } = boot();
  game.start();
  tick(2);
  const x0 = game.state.player.x;
  for (const target of [{ tagName: 'INPUT' }, { tagName: 'TEXTAREA' }, { tagName: 'DIV', isContentEditable: true }]) {
    press('d', target);
    tick(10);
    assert.equal(game.state.player.x, x0, target.tagName);
    release('d');
  }
  game.destroy();
});

test('keys are ignored while a dialog is open', () => {
  const { game } = boot();
  game.start();
  tick(2);
  const x0 = game.state.player.x;
  dialogOpen = true;
  press('d');
  assert.equal(game.mode, 'playing', 'still playing until the next frame notices the dialog');
  tick(1);
  assert.equal(game.state.player.x, x0);
  game.destroy();
});

test('opening a dialog mid-run pauses the game, and the ship stops taking hits', () => {
  const { game, ui } = boot();
  game.start();
  tick(5);
  dialogOpen = true;
  tick(1);
  assert.equal(game.mode, 'paused');
  assert.equal(ui.msg.textContent, 'paused. take a breather.');
  const before = JSON.stringify([game.state.lives, game.state.score, game.state.items.length]);
  tick(200); // many frames with the dialog open: the world must not advance
  assert.equal(JSON.stringify([game.state.lives, game.state.score, game.state.items.length]), before);
  dialogOpen = false;
  game.start(); // resume
  assert.equal(game.mode, 'playing');
  game.destroy();
});
