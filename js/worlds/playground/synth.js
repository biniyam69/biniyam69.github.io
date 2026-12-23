// A tiny polyphonic 80s synth: per key a saw + a detuned square through a lowpass, into one master gain and an analyser.
// Pure WebAudio, no files. The caller owns the AudioContext (it must be created inside a user gesture).

export const noteFrequency = (n) => 440 * 2 ** (n / 12);

const ATTACK = 0.01;
const RELEASE = 0.25;
const LEVEL = 0.22;
const DETUNE = 7; // cents, in opposite directions

export function createSynth(ac) {
  const master = ac.createGain();
  master.gain.value = LEVEL;
  const analyser = ac.createAnalyser();
  analyser.fftSize = 128;
  master.connect(analyser);
  analyser.connect(ac.destination);
  const voices = new Map();

  function press(n) {
    if (voices.has(n)) return; // key auto-repeat: the note is already sounding
    const t = ac.currentTime;
    const env = ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + ATTACK);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2200;
    filter.Q.value = 3;
    filter.connect(env);
    env.connect(master);
    const oscs = [['sawtooth', -DETUNE], ['square', DETUNE]].map(([type, cents]) => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = noteFrequency(n);
      o.detune.value = cents;
      o.connect(filter);
      o.start(t);
      return o;
    });
    oscs[0].onended = () => { for (const x of [...oscs, filter, env]) x.disconnect(); };
    voices.set(n, { env, oscs });
  }

  function release(n) {
    const v = voices.get(n);
    if (!v) return;
    voices.delete(n);
    const t = ac.currentTime;
    v.env.gain.cancelScheduledValues(t);
    v.env.gain.setValueAtTime(v.env.gain.value, t);
    v.env.gain.linearRampToValueAtTime(0, t + RELEASE);
    for (const o of v.oscs) o.stop(t + RELEASE + 0.02);
  }

  return {
    press,
    release,
    analyser,
    allOff() { for (const n of [...voices.keys()]) release(n); },
    setMuted(m) { master.gain.value = m ? 0 : LEVEL; },
    get active() { return voices.size; },
  };
}
