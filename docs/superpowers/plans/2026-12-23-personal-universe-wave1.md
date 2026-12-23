# Personal Universe — Wave 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the one-pager with an app shell + lazy-loaded worlds: Entrance, Laboratory, Archive, Playground (Origins and Mind as "still being built" portals), on branch `universe`.

**Architecture:** One `index.html` shell (nav, universe map, search, persistent music player, say-hi). A hash router lazy-imports `js/worlds/<world>.js` and injects `css/worlds/<world>.css` on first visit. All content lives in `content/*.json`; pure logic (router, prefs, search, validators, particle/wireframe math, game) is tested with `node --test`; DOM/canvas is verified in headless Edge.

**Tech Stack:** HTML, CSS, vanilla ES modules, Canvas 2D, WebAudio, YouTube IFrame API (only third-party script, loaded on first play). Node 22 test runner. No dependencies, no build.

**Spec:** `docs/superpowers/specs/2026-12-23-personal-universe-design.md`

## Global Constraints

- Zero runtime dependencies; no CDN scripts except YouTube IFrame API, injected only after the first play tap.
- Budget: shell + Entrance ≤ 80 KB uncompressed (HTML+CSS+JS); each world module + its CSS ≤ 40 KB; no world imports another world.
- Lime `#D4FF3A` is the signature in every world; blue `#3D7BFF`; **no pink/magenta**. Mind (wave 2) is the light world.
- Never invent personal facts. Missing → neutral "coming soon" for visitors + a line in `docs/owner-questions.md`.
- Case files are **abstract**: 2–4 line gist, a concept animation, status tag, broad tech words. No internals, client data, metrics, or code links for private repos.
- Named clients only: BLK, Addition. a former client, a former client, a former client never appear.
- No copy like "passionate about innovation", "building the future", "welcome to my portfolio".
- Sound is opt-in: no audio until a user gesture; mute always reachable; pref `sound` defaults `false`.
- Every canvas/rAF loop stops on `document.hidden`, on leaving its world (`unmount`), and when offscreen.
- `prefers-reduced-motion` (or pref `motion: "reduced"`): no particles/warp/marquee; content still fully usable.
- Work on branch `universe`; push the branch; **never merge to `main` without the owner's explicit go**.

## Review Focus

- Cold load straight into `/#/lab` or `/#/archive?entry=...` renders that world with the right title. → Task 3 browser check `deep link`.
- Browser back/forward between worlds swaps worlds and never stacks two mounted worlds. → Task 3 browser check `history`.
- Music keeps playing across world switches (player iframe is outside the world mount and never re-created). → Task 6 browser check `player survives navigation`.
- Search ignores case and accents ("elle la" finds "Ella, elle l'a"; "voyage" finds "Voyage, Voyage"), and an empty or no-hit query shows a friendly state. → Task 2 tests `search folds accents` / `empty query returns no groups`.
- `content/*.json` fails to load (offline/404): the world shows a friendly error with a retry, not a blank screen. → Task 3 browser check `content failure`.

---

### Task 1: Content layer + validators

**Files:**
- Create: `content/projects.json`, `content/music.json`, `content/books.json`, `content/films.json`, `content/essays.json`, `js/core/content.js`, `tests/content.test.mjs`, `docs/owner-questions.md`

**Interfaces:**
- Produces:
  - `validateProject(p) -> string[]` (errors), `validateTrack(t) -> string[]`, `validateBook(b)`, `validateFilm(f)`, `validateEssay(e)`
  - `loadContent(fetchFn = fetch, base = 'content/') -> Promise<{ projects, music, books, films, essays }>` (caches; rejects with `ContentError` naming the file)
  - Project: `{ id, title, tier: 'main'|'catalog', status: 'idea'|'prototype'|'shipped', year, gist, tags: string[], concept?: 'forj'|'blk'|'mindbridge'|'deepframe', link?: string }` (`link` only for public repos)
  - Track: `{ id, title, artist, featuring?, category, year?, language?, country?, youtubeId?: string, searchUrl: string, annotation: string|null, story: string|null }`
  - Categories (music): `Classical, Electronic, Synth-pop, Ethiopian music, Soundtracks, Ambient, Experimental, Personal discoveries`

- [ ] **Step 1:** Research YouTube IDs for the 4 tracks (web search), and keep only IDs whose oEmbed (`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json`) title contains the song title. Unverified → omit `youtubeId`, keep `searchUrl`. Record which were verified in the ledger.
- [ ] **Step 2:** Write `tests/content.test.mjs`: each validator rejects a missing `id`/`title` and a bad enum; **every entry in the real `content/*.json` validates with zero errors**; project ids are unique; exactly 4 projects have `tier:'main'` with ids `forj, blk, mindbridge, deepframe`; no entry anywhere mentions `a former client|a former client|a former client` (case-insensitive); no private-repo project has `link`; books/films/essays are `[]`; `loadContent` rejects with the failing file name when `fetchFn` 404s.
- [ ] **Step 3:** `node --test "tests/*.test.mjs"` → new tests FAIL (module missing).
- [ ] **Step 4:** Write `js/core/content.js` and the JSON files. Main gists are abstract (spec). Catalog: GymLock, Sentry Copilot, BirrWatch, Intrinsic Volatility, CrowdGrid, Bid Intel, Equity Bundle Generator, multi-chain payment agents, CreditNexus, Amharic LLM fine-tuning, Human Experience Taste, Formula One app, Investment app, Clipforge, Cat3D, AERIS — one line each, status honest, `year` from repo dates. Music `annotation`/`story` are `null`. `owner-questions.md` lists every placeholder (Nin Deema context, track stories, Origins, Mind, AERIS details, Addition vs Addition Plus naming, photos).
- [ ] **Step 5:** Tests PASS. Commit `feat: content layer and validators`.

### Task 2: Core logic — router, prefs, search

**Files:**
- Create: `js/core/router.js`, `js/core/prefs.js`, `js/core/search.js`, `tests/core.test.mjs`

**Interfaces:**
- Produces:
  - `WORLDS = { entrance, archive, lab, origins, playground, mind, secret }` each `{ id, title, description, ready: boolean, theme }` (`origins`, `mind` have `ready:false`; `secret` hidden from map)
  - `parseHash(hash: string) -> { world: string, entry: string|null }` (`''`/`'#/'` → entrance; unknown → entrance; `#/archive?entry=nin-deema` → archive + entry)
  - `toHash(world, entry?) -> string`
  - `createPrefs(storage = localStorage) -> { get(key), set(key, value), all() }` defaults `{ sound:false, motion:'auto', lastWorld:'entrance', shipitBest:0 }`; survives a throwing storage
  - `buildIndex(content) -> Index`; `search(index, q, limit = 20) -> Array<{ world, items: Array<{ id, title, subtitle, world, kind }> }>`

- [ ] **Step 1:** Tests: parseHash cases above + `toHash` round-trip; prefs defaults, persistence through a fake storage, `survives a throwing storage`, ignores unknown keys; `search folds accents`, `search ranks title prefix above substring`, `empty query returns no groups`, `no-hit query returns []`, results grouped by world (tracks→archive, projects→lab).
- [ ] **Step 2:** FAIL. **Step 3:** Implement (accent folding via `normalize('NFD').replace(/\p{M}/gu,'')`, lowercase, strip punctuation). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: router, prefs, search`.

### Task 3: App shell

**Files:**
- Replace: `index.html`, `css/style.css` → `css/base.css` (delete old `style.css`, `js/main.js`, `js/fx.js`, `js/bg.js` once nothing imports them)
- Create: `js/app.js`, `js/shell/transition.js`, `js/shell/map.js`, `js/shell/search-ui.js`, `js/shell/player.js`, `js/worlds/soon.js`, `css/worlds/soon.css`

**Interfaces:**
- Consumes: Task 1 `loadContent`; Task 2 `WORLDS`, `parseHash`, `toHash`, `createPrefs`, `buildIndex`, `search`.
- Produces the world contract every world module implements:
  `export async function mount(root: HTMLElement, ctx) -> { unmount(): void, focusEntry?(id: string): void }`
  where `ctx = { content, prefs, player, navigate(world, entry?), reduced: boolean, entry: string|null }`.
- Produces `player` API: `player.play(track)`, `player.toggle()`, `player.next()`, `player.current()`, event `player.on('change', fn)`.
- `app.js` behavior: one mount at a time (`unmount` before next `mount`); per-world CSS injected once via `<link data-world>`; sets `document.title` + meta description from `WORLDS`; focuses world `<h1>` after mount; `aria-live` announces world name; saves `lastWorld`; prints a short dev-joke console message once.

- [ ] **Step 1:** Build shell markup (top bar: logo → entrance, map button `M`, search button `⌘K`/`/`, sound toggle), map overlay (5 public worlds as constellation + say-hi links), search dialog, player dock, `#world` mount, OG/Twitter meta. `soon.js` renders the "still being built" world for `ready:false` worlds with a playful animation. Warp transition: full-screen overlay in the target world's theme color (instant under reduced motion).
- [ ] **Step 2:** Player: list from `content.music`; tracks with `youtubeId` load the IFrame API on first play into a visible ≥200×200 panel; paused → collapses to spinning disc; tracks without `youtubeId` open `searchUrl`. Never autoplays.
- [ ] **Step 3:** Browser checks (headless Edge, 1280 and 375): `deep link` (`/#/lab` cold load → lab mounted, title "the laboratory …"); `history` (entrance→lab→archive, back twice → entrance, exactly one `[data-world-root]`); `content failure` (block `content/*` → friendly error + retry button); map + search open/close by keyboard, Esc closes, focus returns; no console errors; no horizontal overflow.
- [ ] **Step 4:** All node tests still PASS. Commit `feat: app shell, router, map, search, player`.

### Task 4: Entrance world

**Files:**
- Create: `js/worlds/entrance.js`, `js/worlds/entrance/particles.js`, `css/worlds/entrance.css`, `tests/particles.test.mjs`

**Interfaces:**
- Produces: `sampleText(alphaMask: Uint8ClampedArray, w, h, step) -> Array<{x,y}>`; `stepParticle(p:{x,y,vx,vy,hx,hy}, pointer:{x,y,r}|null, dt) -> p` (spring to home, repel inside `r`).

- [ ] **Step 1:** Tests: `sampleText` returns points only where alpha > 128 and respects `step`; `stepParticle` moves toward home with no pointer; is pushed away when within `r`; comes to rest (|v| < 0.01 after 300 steps of 1/60); dt capped at 0.05.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Entrance: name as particles (≈2400 desktop / ≈900 mobile, half-res canvas), orbiting skill chips (`ai agents`, `voice ai`, `hardware automation`, `backend`, `dashboards`, `mobile`), one line of copy in his voice ("ai & backend engineer. engineering, classical music and gym."), "pick a world" + 5 portals (keys 1–5) that pull toward the pointer, a hidden extra door → `secret`, say-hi links. Reduced motion: static name, portals still work.
- [ ] **Step 4:** Browser check: particles render and react to a synthetic pointer; portal click warps to the world; 375px no overflow; budget shell+entrance ≤ 80 KB. Commit `feat: entrance world`.

### Task 5: Laboratory world

**Files:**
- Create: `js/worlds/lab.js`, `js/worlds/lab/wireframe.js`, `js/worlds/lab/concepts.js`, `css/worlds/lab.css`, `tests/wireframe.test.mjs`

**Interfaces:**
- Consumes: `ctx.content.projects`, `ctx.entry`.
- Produces: `project(point:{x,y,z}, rot:{x,y}, fov, cx, cy) -> {x,y,scale}`; `boardModel() -> { vertices, edges }` (abstract board: outline, chip blocks, traces); `drawConcept(kind, ctx2d, t)` for `forj|blk|mindbridge|deepframe`.

- [ ] **Step 1:** Tests: `project` of origin with rot 0 maps to `(cx, cy)`; a point with larger z has smaller scale; rotating y by π mirrors x; every `boardModel` edge references existing vertices.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Lab: blueprint grid backdrop; 4 case files (gist, concept animation canvas, status, broad tags; FORJ also gets the drag-to-rotate wireframe); catalog grid with status filter chips; timeline by year (horizontal, scrubbable, keyboard arrows). `focusEntry(id)` scrolls to and highlights a project (used by search).
- [ ] **Step 4:** Browser check: 4 case files + all catalog items render; search result → lab highlights entry; animations stop on unmount (no rAF after leaving); 375px no overflow; ≤ 40 KB. Commit `feat: laboratory world`.

### Task 6: Archive world

**Files:**
- Create: `js/worlds/archive.js`, `css/worlds/archive.css`

**Interfaces:**
- Consumes: `ctx.content.{music,books,films}`, `ctx.player`, `ctx.entry`.

- [ ] **Step 1:** Record-store look (warm dark, cream type, lime highlights). Music shelf: vinyl sleeves (generated CSS/SVG art per track, no images), category filter, in-shelf text filter, "pull a random record". Tap sleeve → record slides out and spins → `ctx.player.play(track)`. Track detail shows artist/year/language; `annotation`/`story` null → neutral "notes coming soon".
- [ ] **Step 2:** Books and films shelves render a styled empty state ("shelf's empty for now").
- [ ] **Step 3:** Browser checks: `player survives navigation` (play a verified track → navigate archive→lab→archive; the same player iframe element still exists and was not re-created); random button picks a sleeve; `focusEntry('nin-deema')` highlights it; 375px; ≤ 40 KB. Commit `feat: archive world`.

### Task 7: Playground + secret room

**Files:**
- Create: `js/worlds/playground.js`, `js/worlds/playground/synth.js`, `js/worlds/secret.js`, `css/worlds/playground.css`, `tests/synth.test.mjs`
- Modify: `js/game/game.js` (accept `best` get/set from prefs instead of its own localStorage key; keep `logic.js` untouched)

**Interfaces:**
- Consumes: Task 3 `ctx.prefs` (`shipitBest`, `sound`), existing `initGame`, `burst`, `createKonami`.
- Produces: `noteFrequency(semitoneFromA4: number) -> number`; `createSynth(audioCtx) -> { press(semitone), release(semitone), analyser }`.

- [ ] **Step 1:** Tests: `noteFrequency(0) === 440`, `noteFrequency(12) === 880`, `noteFrequency(-12) === 220` (±0.001); existing game tests still pass.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Playground: ship it (game) panel; 80s synth (13 keys, keyboard row `a`–`k`, saw+square detune, filter) whose analyser drives a visualizer — AudioContext created only on first key press, mute respects `sound` pref; "do not press" button with 5 escalating absurd outcomes; gravity letters toy. Konami → confetti (global, in `app.js`). `secret.js`: a small hidden room with a dev-joke and a link back.
- [ ] **Step 4:** Browser check: game playable (keyboard), no AudioContext before a gesture, synth key press creates one, loops stop on unmount; 375px; ≤ 40 KB. Commit `feat: playground and secret room`.

### Task 8: Ship the branch

- [ ] **Step 1:** Full suite PASS; budget script prints sizes per world (shell+entrance ≤ 80 KB, worlds ≤ 40 KB).
- [ ] **Step 2:** Full browser sweep (every world × 1280/375 × normal/reduced): no console errors, no overflow. Screenshots of each world to the scratchpad.
- [ ] **Step 3:** Update `README.md` (how to add a track/project/book/film; `npm test`).
- [ ] **Step 4:** `git push -u origin universe`. Do **not** merge to `main`; hand previews to the owner and wait for "go".
