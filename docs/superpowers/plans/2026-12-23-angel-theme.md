# Angel Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add seven tracks and make Massive Attack's Angel the site's looping theme, with world animations pulsing on its beat.

**Architecture:** The content changes are seven new tracks and three new categories, with `theme` and `beat` fields on tracks. The shell gets a lazy theme controller that starts Angel on the first gesture and loops it, plus a `muted` pref. A lazy pulse engine reads player time against a tempo grid and writes `--beat` / `--spb` / `window.__beat`. Worlds react with CSS (and the Entrance particles in JS).

**Tech Stack:** Vanilla ES modules, YouTube IFrame API, CSS custom properties, Node test runner.

**Spec:** docs/superpowers/specs/2026-12-23-angel-theme-design.md (addendum to docs/superpowers/specs/2026-12-23-personal-universe-design.md)

## Global Constraints
- Zero runtime dependencies.
- Cold load (shell + Entrance) ≤ 80,000 B. Each world ≤ 40,960 B. Check with `npm run budget`.
- No world imports another world.
- Make room by trimming comments and whitespace, never behaviour.
- Never invent personal facts. Unverifiable tracks fall back to a search link plus an owner question.
- The YouTube video stays visible (≥200×200) while playing. No audio before a user gesture. A persisted mute is always honoured.
- Every rAF loop stops on `document.hidden`, on unmount, and when offscreen. Reduced motion means no pulsing.
- Lime #D4FF3A and blue #3D7BFF. No pink.

## Review Focus
- A visitor who muted on a previous visit gets no audio on their next first click.
- Playing another track and letting it end returns to Angel, and does not run `next()`.
- The beat grid holds across a seek or pause: phase comes from player time, not wall clock.
- Rapid world navigation leaves no orphaned pulse loop.
- Budget headroom after trimming.

---

### Task 1: Tracks, categories, theme/beat fields
**Files:** content/music.json, js/core/content.js, tests/content.test.mjs, docs/owner-questions.md
**Produces:** `MUSIC_CATEGORIES` gains `'Hip-hop'`, `'R&B & soul'`, `'African music'`. Track gains optional `theme: true` and `beat: { bpm: number 40–220, offset: number ≥ 0 }`.
- [ ] Tests first:
  - At most one track has `theme: true`.
  - `beat` is validated (bpm range, offset a number ≥ 0, no unknown keys).
  - The Angel track has `theme: true` and `beat.bpm === 107.3`.
  - Each new category is accepted.
- [ ] Watch the tests FAIL, implement, then watch them PASS.
- [ ] Add the seven tracks from the spec. Verify each YouTube id with oEmbed (title match) and a headless embeddability check (`onError` does not fire and the video reaches buffering or playing). Angel must be embeddable. Keep `searchUrl` on every track. Log "This Is Why" in owner-questions.
- [ ] Commit `feat: seven new tracks, angel theme data`.

### Task 2: Theme controller + pulse engine (shell, lazy)
**Files:**
- Create js/shell/theme.js, js/shell/pulse.js, tests/pulse.test.mjs.
- Modify js/shell/player.js, js/core/prefs.js, js/app.js, css/base.css, README.md.

**Produces:**
- `beatEnvelope(t, bpm, offset) -> 0..1`: 1 at each beat, decays to near 0 before the next.
- `player.time() -> seconds`.
- A `muted` pref (default false).
- `:root` CSS vars `--beat` and `--spb`, plus `window.__beat`.

- [ ] Tests first for `beatEnvelope`: it peaks at the offset and at each beat, it is monotone-decaying within a beat, and it handles t < offset.
- [ ] Tests first for prefs: `muted` default and persistence.
- [ ] Trim cold-load bytes (comments and whitespace only) so the final cold load is ≤ 79,000 B.
- [ ] Theme controller, imported lazily on the first pointerdown or keydown:
  - Start the theme track unless the visitor muted, or the gesture itself started a track.
  - On ENDED, replay the theme, or return to it after another track.
  - The mute button sets `muted`.
- [ ] Pulse engine, imported lazily when a beat-tagged track starts:
  - One rAF loop, running only while state is playing, the tab is visible, and motion is not reduced.
  - Resets the vars to 0 on stop.
  - Exposes the `universe.tap()` console helper.
- [ ] Browser checks with stubbed YT:
  - First click starts Angel.
  - A persisted mute means no start.
  - Another track ends and Angel returns.
  - `--beat` oscillates at 107.3 BPM while playing and is 0 when paused or under reduced motion.
- [ ] Commit `feat: angel theme loop and beat pulse`.

### Task 3: Worlds rhyme with the beat
**Files:** css/worlds/*.css, js/worlds/entrance.js, css/base.css (dock disc)
- [ ] Entrance: particles breathe, reading `window.__beat` in the existing loop.
- [ ] Lab: grid glow on `--beat`.
- [ ] Archive: the playing record turns once per bar (`calc(var(--spb) * 4)`).
- [ ] Playground: stickers and the ticker bounce on `--beat`.
- [ ] Secret: the bulb flickers on `--beat`.
- [ ] Dock disc pulses.
- [ ] Everything is static under reduced motion.
- [ ] Browser checks: computed styles change with `--beat` in each world, reduced motion stays static, no overflow, no console errors, budget passes.
- [ ] Commit `feat: worlds pulse with the theme`.
