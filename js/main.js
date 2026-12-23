import { initBg } from './bg.js';
import { initFx } from './fx.js';
import { initGame } from './game/game.js';
import { burst } from './confetti.js';
import { createKonami } from './lib/konami.js';

// EDIT: hero taglines (they rotate)
const TAGLINES = [
  'i build stuff that goes hard',
  'lowkey a problem solver',
  'chronically online, professionally',
  'turning ideas into actual things',
  'clean code, no cap',
];

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

if (!reduced) initBg($('#bg'));
initFx(document, { reduced, taglines: TAGLINES });

initGame($('#game'), {
  play: $('#game-play'),
  score: $('#game-score'),
  best: $('#game-best'),
  lives: $('#game-lives'),
  msg: $('#game-msg'),
  overlay: $('#game-overlay'),
  screen: $('.arcade-screen'),
});

const konami = createKonami(() => {
  const psst = $('.psst');
  if (psst) psst.textContent = 'ok you found it. respect 🫡';
  if (!reduced) {
    burst(innerWidth * 0.3, innerHeight * 0.4);
    setTimeout(() => burst(innerWidth * 0.7, innerHeight * 0.35), 180);
  }
});
addEventListener('keydown', (e) => konami(e.key));

$('#year').textContent = new Date().getFullYear();

// tells the inline safety timer in index.html that animations are wired up
window.__siteReady = true;
