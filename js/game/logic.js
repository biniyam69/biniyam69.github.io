// "ship it" — pure game state. No DOM, no canvas: renderer lives in game.js.

const MAX_DT = 0.05;          // seconds; stops huge jumps after a tab switch
const START_LIVES = 3;
const COFFEE_CHANCE = 0.25;
const COFFEE_POINTS = 10;
const SPAWN_START = 0.6;      // seconds between spawns at t=0
const SPAWN_MIN = 0.25;       // fastest spawn interval
const SPAWN_RAMP = 0.01;      // interval shrinks this much per second
const SPEED_RAMP = 1 / 30;    // speed multiplier gains +1 every 30s

function sizePlayer(s) {
  const w = Math.max(28, Math.min(56, s.width * 0.1));
  s.player.w = w;
  s.player.h = w * 1.1;
  s.player.y = s.height - s.player.h - Math.max(8, s.height * 0.04);
  clampPlayer(s);
}

function clampPlayer(s) {
  s.player.x = Math.min(Math.max(s.player.x, 0), s.width - s.player.w);
}

function itemRadius(s) {
  return Math.max(8, s.width * 0.025);
}

function hits(item, p) {
  const cx = Math.min(Math.max(item.x, p.x), p.x + p.w);
  const cy = Math.min(Math.max(item.y, p.y), p.y + p.h);
  const dx = item.x - cx;
  const dy = item.y - cy;
  return dx * dx + dy * dy <= item.r * item.r;
}

export function createGame({ width, height, rand = Math.random }) {
  const s = {
    width, height,
    player: { x: 0, y: 0, w: 0, h: 0 },
    items: [],
    score: 0,
    lives: START_LIVES,
    speed: 1,
    spawnTimer: SPAWN_START,
    over: false,
    t: 0,
    events: [],
  };
  Object.defineProperty(s, 'rand', { value: rand, enumerable: false });
  sizePlayer(s);
  s.player.x = (width - s.player.w) / 2;
  return s;
}

export function step(s, dt, input = { dir: 0 }) {
  if (s.over) return s;
  dt = Math.min(dt, MAX_DT);
  s.events = [];
  s.t += dt;
  s.speed = 1 + s.t * SPEED_RAMP;

  // player
  const p = s.player;
  const playerSpeed = s.width * 0.9 * Math.min(s.speed, 1.6);
  if (input.targetX !== undefined) {
    const goal = input.targetX - p.w / 2;
    p.x += (goal - p.x) * Math.min(1, dt * 18);
  } else if (input.dir) {
    p.x += input.dir * playerSpeed * dt;
  }
  clampPlayer(s);

  // spawn
  s.spawnTimer -= dt;
  if (s.spawnTimer <= 0) {
    const r = itemRadius(s);
    const kind = s.rand() < COFFEE_CHANCE ? 'coffee' : 'bug';
    const x = r + s.rand() * (s.width - 2 * r);
    const vy = s.height * 0.35 * s.speed * (0.8 + s.rand() * 0.4);
    s.items.push({ kind, x, y: -r, r, vy });
    s.spawnTimer = Math.max(SPAWN_MIN, SPAWN_START - s.t * SPAWN_RAMP);
  }

  // move + collide
  const kept = [];
  for (const it of s.items) {
    it.y += it.vy * dt;
    if (hits(it, p)) {
      if (it.kind === 'coffee') {
        s.score += COFFEE_POINTS;
        s.events.push('catch');
      } else {
        s.lives -= 1;
        s.events.push('hit');
      }
    } else if (it.y - it.r <= s.height) {
      kept.push(it);
    }
  }
  s.items = kept;

  if (s.lives <= 0) {
    s.lives = 0;
    s.over = true;
  }
  return s;
}

export function resize(s, width, height) {
  const fx = width / s.width;
  const fy = height / s.height;
  s.player.x *= fx;
  for (const it of s.items) {
    it.x *= fx;
    it.y *= fy;
    it.vy *= fy;
  }
  s.width = width;
  s.height = height;
  sizePlayer(s);
  return s;
}
