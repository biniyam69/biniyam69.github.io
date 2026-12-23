# Personal site — design (short)

> **Superseded** by `2026-12-23-personal-universe-design.md`.

## Intent
A one-page personal site for Biniyam that shows off what he can do. It must be
eye-catching with *lots* of 2D animation, while staying very light (low memory,
fast load). Copy is in a relaxed Gen Z voice — how he talks to friends and
colleagues — not a LinkedIn bio.

## Goals / non-goals / anti-goals
- Goals: heavy, impressive 2D motion; tiny footprint; Gen Z personality; free hosting on GitHub Pages.
- Non-goals: blog, CMS, multi-page routing, backend, analytics.
- Anti-goals: heavy frameworks/libraries, laggy scroll, pink anywhere, cringe forced slang.

## Approaches considered
- A. Motion-graphics studio (kinetic type, self-drawing SVG, morphing shapes) — polished.
- B. Retro arcade/neon — loud, harder to keep grown-up.
- C. Playful cartoon (squash/stretch, stickers, doodles) — friendly, less "tech".
- **Picked: A + C hybrid** (A's polish as the base, C's stickers/bounce for Gen Z energy). Claude's call after the user asked for Gen Z flavor.

## Decided
- Palette: near-black background, acid lime `#D4FF3A`, electric blue `#3D7BFF`. No pink.
- Lowercase, bold, big type.
- Sections: hero (split/snap name, cycling taglines, canvas gradient blobs) → skills marquee ticker →
  "what i do" (self-drawing SVG icons, sticker pop on hover) → projects (mouse-tilt cards, badges) →
  "lore" about (bouncy blob avatar) → "hmu" contact (wiggle links, magnetic button) → Konami-code confetti.
- Tech: plain `index.html`, `style.css`, `main.js`; zero dependencies; < 100 KB total.
- Canvas/RAF loops pause when the tab is hidden or the canvas is offscreen; `prefers-reduced-motion` gets a calm version.
- Hosting: public repo `biniyam69/biniyam69.github.io` on GitHub Pages. Confirm with user right before pushing.

## Arcade game (added by user mid-build)
- Original mini-game in its own "arcade" section: **"ship it"**. You steer a little rocket (the deploy)
  left/right; bugs fall (dodge them), coffee cups fall (catch for +points). Speed ramps up over time.
  3 lives. High score saved in `localStorage`. Gen Z copy on game over ("skill issue. run it back?").
- Controls: arrow keys / A-D on desktop, drag/touch on mobile. Starts only when the player presses
  "play"; loop stops on game over, when tab is hidden, or when the section scrolls offscreen (auto-pause).
- Drawn on one canvas with simple shapes (no sprite images) to stay light.

## Left to the builder (Claude's calls)
- Placeholder skills/projects/links written in his voice, clearly marked in the HTML for easy swapping.
- Fonts: system font stack only (no web-font download) to keep weight down.
- Exact animation timings and easing.
