import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteFrequency, createSynth } from '../js/worlds/playground/synth.js';

const close = (a, b, eps = 0.001) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

/** Minimal fake AudioContext: records every node it hands out. */
function fakeCtx() {
  const made = { osc: [], gain: [], filter: [], analyser: [] };
  const param = (value = 0) => {
    const p = { value, calls: [] };
    for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) {
      p[m] = (...args) => { p.calls.push([m, ...args]); return p; };
    }
    return p;
  };
  const node = () => ({
    out: [],
    connect(n) { this.out.push(n); return n; },
    disconnect() { this.out = []; this.gone = true; },
  });
  const ctx = {
    currentTime: 1,
    state: 'running',
    destination: { name: 'destination' },
    createOscillator() {
      const o = Object.assign(node(), {
        type: 'sine', frequency: param(), detune: param(), startedAt: null, stoppedAt: null, onended: null,
        start(t) { this.startedAt = t; },
        stop(t) { this.stoppedAt = t; },
      });
      made.osc.push(o);
      return o;
    },
    createGain() { const g = Object.assign(node(), { gain: param(1) }); made.gain.push(g); return g; },
    createBiquadFilter() {
      const f = Object.assign(node(), { type: 'allpass', frequency: param(350), Q: param(1) });
      made.filter.push(f);
      return f;
    },
    createAnalyser() {
      const a = Object.assign(node(), { fftSize: 2048, frequencyBinCount: 1024, getByteFrequencyData() {} });
      made.analyser.push(a);
      return a;
    },
    made,
  };
  return ctx;
}

test('noteFrequency is equal-tempered around A4 = 440', () => {
  close(noteFrequency(0), 440);
  close(noteFrequency(12), 880);
  close(noteFrequency(-12), 220);
  close(noteFrequency(-9), 261.626, 0.01); // middle C
  close(noteFrequency(3), 523.251, 0.01); // C5
});

test('createSynth exposes an analyser wired to the destination', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  assert.equal(s.analyser, ac.made.analyser[0]);
  assert.ok(s.analyser.out.includes(ac.destination));
  assert.equal(s.active, 0);
});

test('press makes a saw plus a slightly detuned square at the right pitch', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(0);
  assert.equal(ac.made.osc.length, 2);
  const types = ac.made.osc.map((o) => o.type).sort();
  assert.deepEqual(types, ['sawtooth', 'square']);
  for (const o of ac.made.osc) {
    close(o.frequency.value, 440);
    assert.ok(Math.abs(o.detune.value) > 3 && Math.abs(o.detune.value) < 12, `detune ${o.detune.value}`);
    assert.equal(o.startedAt, ac.currentTime);
    assert.equal(o.stoppedAt, null);
  }
  const [a, b] = ac.made.osc;
  assert.ok(a.detune.value * b.detune.value < 0, 'the two oscillators detune in opposite directions');
  assert.equal(ac.made.filter.length, 1, 'one lowpass filter per voice');
  assert.equal(ac.made.filter[0].type, 'lowpass');
  assert.equal(s.active, 1);
});

test('release stops both oscillators after the release time', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(-9);
  ac.currentTime = 2;
  s.release(-9);
  for (const o of ac.made.osc) {
    assert.ok(o.stoppedAt >= 2.25, `stops at ${o.stoppedAt}, expected at least 250 ms after release`);
    assert.ok(o.stoppedAt < 2.6, `stops at ${o.stoppedAt}, expected well under a second`);
  }
  assert.equal(s.active, 0);
});

test('pressing the same semitone twice does not leak voices', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(4);
  s.press(4); // key auto-repeat
  assert.equal(ac.made.osc.length, 2);
  assert.equal(s.active, 1);
  s.release(4);
  assert.equal(s.active, 0);
  assert.ok(ac.made.osc.every((o) => o.stoppedAt !== null));
});

test('polyphonic: several keys at once, each released on its own', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(0); s.press(4); s.press(7);
  assert.equal(ac.made.osc.length, 6);
  assert.equal(s.active, 3);
  s.release(4);
  assert.equal(s.active, 2);
  assert.equal(ac.made.osc.filter((o) => o.stoppedAt !== null).length, 2);
});

test('releasing a key that is not held does nothing', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.release(5);
  assert.equal(ac.made.osc.length, 0);
  assert.equal(s.active, 0);
});

test('a key can be pressed again after release', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(2); s.release(2); s.press(2);
  assert.equal(ac.made.osc.length, 4);
  assert.equal(s.active, 1);
});

test('finished oscillators disconnect themselves', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(0); s.release(0);
  const osc = ac.made.osc[0];
  assert.equal(typeof osc.onended, 'function');
  osc.onended();
  assert.equal(osc.gone, true);
});

test('setMuted silences the master gain and restores it', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  const master = ac.made.gain[0];
  assert.ok(master.gain.value > 0);
  s.setMuted(true);
  assert.equal(master.gain.value, 0);
  s.setMuted(false);
  assert.ok(master.gain.value > 0);
});

test('allOff releases every held key', () => {
  const ac = fakeCtx();
  const s = createSynth(ac);
  s.press(0); s.press(3); s.press(7);
  s.allOff();
  assert.equal(s.active, 0);
  assert.ok(ac.made.osc.every((o) => o.stoppedAt !== null));
});
