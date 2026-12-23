# Personal Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tiny, heavily animated, Gen Z one-page site with an original arcade mini-game, hosted on GitHub Pages.

**Architecture:** Static files served from repo root. Native ES modules (`<script type="module">`). Pure logic (tagline cycling, konami detection, game state) lives in side-effect-free modules tested with `node --test`; DOM/canvas modules are thin wrappers verified in a browser.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), Node 22 built-in test runner. Zero dependencies.

**Spec:** `docs/superpowers/specs/2026-12-23-personal-site-design.md`

## Global Constraints

- Zero runtime dependencies, no CDN scripts, no web fonts (system font stack).
- Total shipped size (index.html + css + js) < 100 KB.
- Palette: bg `#0B0B0F`, lime `#D4FF3A`, blue `#3D7BFF`, text `#F2F2F2`. No pink/magenta anywhere.
- Copy lowercase, relaxed Gen Z voice, no forced slang. Placeholder content wrapped in `<!-- EDIT: ... -->` comments.
- Every `requestAnimationFrame` loop stops when `document.hidden` or its canvas is offscreen (IntersectionObserver).
- `prefers-reduced-motion: reduce` → no canvas blobs, no marquee, no tilt/magnet; reveals become instant.
- Repo: `biniyam69/biniyam69.github.io`, public, branch `main`. Ask user before creating/pushing.

## Review Focus

- Mobile (≤ 480px wide, touch only): layout doesn't overflow horizontally; game playable by drag. → Task 4 browser check.
- Window resize mid-game: canvas rescales, player stays inside bounds. → Task 3 test `clamps player after resize`.
- Tab hidden mid-game: game pauses instead of the player dying from a huge `dt`. → Task 3 test `caps dt`.
- Konami keys mixed with wrong keys / restarted sequence. → Task 2 test `recovers after a wrong key`.
- High score when `localStorage` is unavailable (private mode): game still runs. → Task 4 wraps storage in try/catch.

---

### Task 1: Page skeleton, styles, content

**Files:**
- Create: `index.html`, `css/style.css`, `.nojekyll`, `README.md`

**Interfaces:**
- Produces DOM hooks used by later tasks: `#bg` (canvas), `[data-split]` (hero name), `#tagline`,
  `.reveal` (scroll-in elements), `[data-tilt]` (project cards), `[data-magnetic]` (contact button),
  `.sticker` (hover pop), `#game` (canvas), `#game-play` (button), `#game-score`, `#game-best`, `#game-msg`.

- [ ] **Step 1:** Write `index.html` with sections in order: hero, ticker, what-i-do (4 skill cards with inline SVG icons using `stroke-dasharray` draw-on), projects (3 tilt cards with badges), arcade, lore (blob avatar), hmu (links + magnetic button), footer hint "psst… ↑↑↓↓←→←→ba". Load `js/main.js` as module.
- [ ] **Step 2:** Write `css/style.css`: tokens from Global Constraints, fluid type with `clamp()`, keyframes for marquee, blob morph (`border-radius` keyframes), sticker pop, wiggle, draw-on (`.reveal.in svg path { stroke-dashoffset:0 }`), and a `@media (prefers-reduced-motion: reduce)` block that disables them.
- [ ] **Step 3:** Open the page in a browser; confirm all sections render statically with no console errors and no horizontal scroll at 375px.
- [ ] **Step 4:** Commit `feat: page skeleton, styles and placeholder copy`.

### Task 2: Pure helpers + tests (tagline, konami)

**Files:**
- Create: `js/lib/cycle.js`, `js/lib/konami.js`, `tests/lib.test.mjs`

**Interfaces:**
- Produces: `nextIndex(i: number, len: number) -> number` (wraps); `createKonami(onMatch: () => void) -> (key: string) => void` (sequence `ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a`, case-insensitive letters).

- [ ] **Step 1:** Tests: `nextIndex(2,3)===0`, `nextIndex(0,3)===1`; konami fires once on full sequence; `recovers after a wrong key` (feed `ArrowUp, x, <full sequence>` → fires once); fires again on a second full sequence.
- [ ] **Step 2:** Run `node --test tests/` → FAIL (modules missing).
- [ ] **Step 3:** Implement both modules (konami: on mismatch, reset progress and re-check the key against position 0).
- [ ] **Step 4:** Run `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: tagline cycler and konami detector`.

### Task 3: Game logic + tests

**Files:**
- Create: `js/game/logic.js`, `tests/game.test.mjs`

**Interfaces:**
- Produces:
  - `createGame({ width, height, rand = Math.random }) -> state` where state = `{ width, height, player:{x,y,w,h}, items:[], score, lives:3, speed, spawnTimer, over:false, t:0 }`
  - `step(state, dt: number /*seconds*/, input: { dir: -1|0|1, targetX?: number }) -> state` (mutates & returns)
  - `resize(state, width, height) -> state`
  - Item: `{ kind: 'bug'|'coffee', x, y, r, vy }`

- [ ] **Step 1:** Tests (inject deterministic `rand`):
  - `moves player with dir` and `moves toward targetX`;
  - `clamps player after resize` (player x stays within `[0, width - w]`);
  - `caps dt` (`step(s, 5, …)` behaves like dt = 0.05);
  - `coffee catch adds 10 score`; `bug hit costs a life`; `over after 3 hits`; `step is a no-op when over`;
  - `speed ramps up over time` (speed after 30s simulated > initial).
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Implement. Circle-vs-rect collision; items spawn every `0.6 → 0.25s` (ramping), 25% coffee; items removed when below `height`.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: ship-it game logic`.

### Task 4: Animations + game renderer wiring

**Files:**
- Create: `js/bg.js`, `js/fx.js`, `js/game/game.js`, `js/confetti.js`, `js/main.js`

**Interfaces:**
- Consumes: Task 1 DOM hooks, Task 2 `nextIndex`/`createKonami`, Task 3 `createGame`/`step`/`resize`.
- Produces: `initBg(canvas)`, `initFx(root)`, `initGame(canvas, ui)`, `burst(x, y)`; `main.js` calls them, skipping motion ones under reduced motion.

- [ ] **Step 1:** `bg.js`: 5 blurred lime/blue blobs drifting on a canvas at ½ device resolution; loop gated by visibility + IntersectionObserver.
- [ ] **Step 2:** `fx.js`: split `[data-split]` text into spans with staggered snap-in; tagline cycles every 2.2s with glitch-swap; `.reveal` via IntersectionObserver adds `.in`; `[data-tilt]` pointer tilt (±10°); `[data-magnetic]` follows pointer within 12px.
- [ ] **Step 3:** `game/game.js`: draws rocket (triangle + flame flicker), bugs (blue circle + legs), coffee (lime cup); keyboard ←/→/A/D, pointer drag sets `targetX`; play button starts; game over shows random line from `["skill issue. run it back?", "the bugs won this round fr", "ngl that was kinda close"]`; best score in `localStorage` key `shipit-best` inside try/catch; prevents page scroll on arrow keys only while playing.
- [ ] **Step 4:** `confetti.js` + konami → `burst()` with 120 lime/blue particles, self-removing canvas.
- [ ] **Step 5:** Browser check: all animations run; game playable with keyboard and with touch emulation at 375px; hiding tab pauses game; reduced-motion emulation shows calm page; console clean. Check size: total < 100 KB.
- [ ] **Step 6:** `node --test tests/` still PASS. Commit `feat: animations, arcade game, konami confetti`.

### Task 5: Publish to GitHub Pages

- [ ] **Step 1:** Ask the user to confirm creating the **public** repo and pushing.
- [ ] **Step 2:** `gh repo create biniyam69.github.io --public --source . --push`
- [ ] **Step 3:** Enable Pages from `main` / root: `gh api -X POST repos/biniyam69/biniyam69.github.io/pages -f "source[branch]=main" -f "source[path]=/"` (ignore "already exists").
- [ ] **Step 4:** Poll `gh api repos/biniyam69/biniyam69.github.io/pages/builds/latest --jq .status` until `built`; `curl -sI https://biniyam69.github.io` → `200`.
