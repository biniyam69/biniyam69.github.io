# The Personal Universe — design

Supersedes `2026-12-23-personal-site-design.md` (the one-page site now live at https://biniyam69.github.io).
Source brief: the owner's "PROJECT: THE PERSONAL UNIVERSE" doc (pasted in conversation, 2026-12-23), plus his answers below.

## Intent and why

Turn the one-page portfolio into an explorable personal universe for Biniyam, an Ethiopian creative technologist and
engineer. Visitors should feel like they've entered someone's actual world — curious enough to wander for 20 minutes —
not like they're reading a résumé. Core principle from the brief: *make the internet feel interesting again.*

Personal philosophy (supplied): **engineering, classical music and gym.**

## Decisions the owner made

- **Look: keep the current lime energy and grow it into worlds** (option b). Acid lime `#D4FF3A` stays the signature
  across every world; each world adds its own backdrop, secondary color and type treatment on top. No pink, ever.
- **Structure: one app with lazy-loaded worlds** (option B). A persistent shell (nav, search, music player) stays
  mounted; each world's code loads only when entered; custom "warp" transitions between worlds; music keeps
  playing while exploring. Hash routes (`/#/lab`, `/#/archive`, …) so it works on GitHub Pages without a server.
- **Main projects (full case files): FORJ (MACH 1), BLK, MindBridge, DeepFrame.**
- **Everything else goes in a light "catalog" of cool projects / ideas** — one line each, no deep dives.
  AERIS (autonomous drone concept, from the brief) lives here as an idea.
- **Clients that may be named publicly: BLK (Tax Services) and Addition (Addition Plus / Addition LLC).**
  a former client, a former client and a former client are dropped entirely.
- **Music: start with his four tracks** (Voyage, Voyage — Desireless; Nuit de folie; Ella, elle l'a — France Gall;
  Nin Deema — Ali Birraa feat. Magi Harun). More will be added later.
- Voice: relaxed Gen Z humor + genuine intellectual curiosity, from the earlier round. Serious writing and absurd
  internet humor coexist.

## Goals

1. Six connected worlds, each a distinct environment (not six copies of one page template).
2. Content separated from presentation: projects, tracks, books, films, essays, origins entries live in JSON files
   under `content/`; adding an entry means editing one list, no code.
3. Search across the whole universe (projects, catalog, tracks, books, films, essays).
4. Persistent mini music player that survives world changes.
5. Fast and light: zero runtime dependencies, no frameworks, no 3D libraries.
6. Accessible: keyboard-navigable, focus moves sensibly on world change, `prefers-reduced-motion` respected,
   sound strictly opt-in.
7. Rewards exploration: hidden details, Easter eggs, a random-entry button, a project timeline.

## Non-goals

- No CMS/backend, no accounts, no comments, no analytics.
- No hosting of copyrighted audio/video files.
- No server-side rendering or build step.

## Anti-goals (would make it a failure even if it works)

- Generic SaaS/startup landing aesthetics or corporate copy ("passionate about innovation", "building the future",
  "welcome to my portfolio").
- **Invented personal facts**: favorites, opinions, memories, reading history, biography. Anything not supplied is an
  editable placeholder and a line in the owner-questions list. (The live site's "fueled by coffee + curiosity" /
  "based in earth" filler is removed.)
- Unexpected sound or autoplay.
- Heavy pages: blowing the performance budget for spectacle.
- Every world dark "because futuristic" — at least one world is light.

## Constraints

- Static hosting on GitHub Pages (repo `biniyam69/biniyam69.github.io`, branch `main`, root).
- Plain HTML/CSS/JS ES modules, no dependencies; Node's built-in test runner for logic tests.
- Performance budget: initial load (shell + Entrance) ≤ 80 KB uncompressed JS+CSS+HTML; each world module
  ≤ 40 KB; no world loads another world's code. Canvas loops stop when hidden/offscreen.
- Private repos: description + tech tags only, never a code link.
- Music plays via YouTube embeds that load **only after the visitor taps play** (privacy-enhanced
  `youtube-nocookie.com`). Video IDs must be verified real (YouTube oEmbed returns the expected title) — never guessed.
  If a track can't be verified, it gets a "find it on YouTube" search link instead.
- Cultural/historical claims (e.g. Nin Deema's recording context) are not written from memory: either sourced and
  cited, or left as a placeholder for the owner.

## The six worlds

Each world = one lazy-loaded module + its own stylesheet section, sharing the shell's design tokens.

### A. Entrance (`#/`) — near-black, lime
- **Hero**: his name rendered as a field of a few thousand particles (Canvas 2D). Particles scatter from the
  cursor/finger and spring back. Real skill chips orbit the name. A line of copy in his voice, then an invitation:
  "pick a world".
- **World portals**: five doors/planets (Archive, Lab, Origins, Playground, Mind — the Entrance is the hub), each previewing its world's palette and a micro-animation; hover/focus
  makes them pull toward the pointer. Choosing one triggers the warp transition (particles stream into the
  chosen world's color).
- Scroll/swipe or keyboard (1–5) also navigates.

### B. Archive (`#/archive`) — warm, record-store dark (deep brown/charcoal, cream type, lime highlights)
- **Music shelf**: tracks as vinyl sleeves; categories from the brief (Classical, Electronic, Synth-pop,
  Ethiopian music, Soundtracks, Ambient, Experimental, Personal discoveries). Tapping a sleeve pulls the record
  out, spins it, and sends the track to the persistent player. Each track supports artist, album, year,
  language/country, category, annotation, personal story (empty placeholders until he writes them).
- **Books shelf** and **Films shelf**: start **empty** with a clear "nothing here yet" state; schema supports
  (books) title/author/category/notes/quotes and (films) title/director/year/category/review/memorable scenes/
  favorite quotes/soundtrack references.
- Filter by category, text search within the shelf, "pull a random record" button.

### C. Laboratory (`#/lab`) — blueprint: dark navy grid, electric blue `#3D7BFF` + lime, monospace
- **Case files** for FORJ, BLK, MindBridge, DeepFrame — **abstract, not detailed** (owner's rule): the big idea in
  2–4 lines so people get the gist, one **abstract concept animation** (e.g. FORJ: "an idea goes in → a finished
  board comes out"; MindBridge: brain signal → clean wave; DeepFrame: research → film frames; BLK: paper chaos →
  organized, approved), a status tag, and a few broad tech words. **No** internals, architecture, client data,
  specs, metrics or code links.
- A **3D moment where it means something**: a slowly rotating abstract wireframe board on the FORJ case file,
  hand-rolled 3D projection on Canvas 2D (no library), drag to rotate. Generic shape, not his real design.
- **Catalog**: compact grid of the rest, one line each with a status tag (idea / prototype / shipped):
  e.g. GymLock, Sentry Copilot, BirrWatch, Intrinsic Volatility, CrowdGrid, Bid Intel, Equity Bundle Generator,
  multi-chain payment agents, CreditNexus, Amharic LLM fine-tuning, Human Experience Taste, Formula One app,
  Investment app, Clipforge, Cat3D, AERIS.
- **Timeline** of projects by year (dates from git history), horizontally scrubbable.

### D. Origins (`#/origins`) — warm earth tones (ochre, coffee brown, cream), lime used sparingly
- Ethiopian heritage, Addis Ababa, history, memories, photography, reflections — **all placeholders** except
  non-personal cultural material:
- An **interactive Ge'ez fidel (ፊደል) grid** generated from the Unicode Ethiopic block (accurate by construction):
  hover a base letter, its seven vowel orders ripple out.
- Photo wall slots (empty frames with captions "photo coming soon").

### E. Playground (`#/playground`) — chaos: lime + blue, loud, the current site's energy turned up
- **"ship it"** (the existing arcade game, moved here unchanged in logic).
- A small **80s synth toy** (WebAudio oscillators, no files) with **audio-reactive visuals** — nods to his
  synth-pop love; sound only after he taps it, mute control always visible.
- A few absurd toys: a "do not press" button with escalating consequences, letters that fall with gravity
  when you shake/drag them, and the Konami confetti.

### F. Mind (`#/mind`) — **light world**: paper white, editorial serif headings, ink black, lime as a highlighter
- Essays, questions, theories, observations: **empty archive** with a placeholder state; schema supports
  title, date, tags, body (Markdown-lite), status (draft/public).
- Reading view with comfortable typography; reading progress line.

## Shared shell

- **Universe map** (press `M` or the map button): an overlay showing the six worlds as a constellation with lines
  between them; current world highlighted; works as the main nav on mobile.
- **Search** (`Ctrl/⌘+K` or `/`): one index built from all `content/*.json`; results grouped by world; selecting a
  result warps to that world and opens/highlights the entry.
- **Mini player**: bottom-right; shows current track, play/pause, next, open-in-YouTube; persists across worlds.
  YouTube's terms require the video to stay visible while playing, so the player shows a small visible video window
  (≥ 200×200) while a track plays and collapses to a spinning disc **only when paused**. YouTube's IFrame API script
  is the one third-party script allowed, loaded **only after the first tap on play** (Claude's call).
- **Say hi**: email (odolbiniyam@gmail.com) + GitHub, LinkedIn, Instagram, X stay — on the Entrance and in the
  universe map (Claude's call).
- **Preferences** (persisted in `localStorage`): sound on/off (default off), reduced-motion override, last-visited
  world, game best score.
- **Per-world metadata**: `document.title` and description update on world change; static Open Graph tags in
  `index.html` for link previews.
- **Easter eggs**: Konami code (kept), a hidden extra door on the Entrance that opens a secret Playground room
  (Claude's call), and a console message for devs.
- **Owner questions list**: `docs/owner-questions.md` — lives in the repo only. Visitors see neutral
  "coming soon" states, never to-do links (Claude's call).

## Approaches considered

- A. Separate HTML page per world with cross-document View Transitions — lightest and best for SEO, but music
  stops between worlds and transitions degrade in Safari/Firefox.
- **B. One app shell with lazy-loaded world modules and hash routing — chosen by the owner.** Persistent player,
  consistent custom transitions everywhere, still light because worlds load on demand. Trade-off: slightly weaker
  SEO (mitigated by per-world titles + OG tags).
- C. Astro (or similar) with a build step — great content tooling, but adds a build pipeline and dependencies
  against the "light, no libraries" preference.

## Waves

- **Wave 1**: shell (router, transitions, map, search, player, prefs) + Entrance + Laboratory + Archive (music
  live, books/films empty) + Playground.
- **Wave 2**: Origins + Mind. Until then their portals are visible but marked "still being built" with a small
  playful animation, not a dead link.

## Release

- Wave 1 is built on a branch (`universe`), previewed (screenshots + local preview), and merged to `main` (which
  replaces the live site) **only when the owner says go** (Claude's call — owner didn't pick; safest default).

## Left to the builder (Claude's calls)

- Exact palette values for each world's secondary colors, within the rules above.
- Particle counts, easing, transition timing — tuned to stay within the performance budget and to degrade on
  low-end/mobile (fewer particles).
- Catalog membership beyond the owner's list — drawn from his repos; idea-stage items labeled honestly.
- One-line catalog copy and case-file copy, written in his voice from README facts only.
- Test strategy: Node tests for pure logic (router parsing, search index/ranking, content schema validation,
  prefs, game logic); browser checks (headless Edge) for each world: no console errors, no horizontal overflow at
  375px, reduced-motion mode, keyboard navigation.
