# Room hero — design

Approved by the owner on 2026-12-29 ("yes lets go"). Replaces the entrance hero from
`2026-12-23-personal-universe-design.md` (the particle name and orbiting chips). Everything
below the hero (pick a world, say hi, the secret door) stays as it is.

## Why

The owner: "name as an entire hero section just looks bad... lets have some 3d object there
that people can play with", then picked a room corner over a blob, a cube and a desk toy.

## What

- **Layout.** Desktop: a two-column hero. The text sits on the left: `biniyam` (normal headline
  size, not the whole hero), the one-liner and the skill chips in a row. The 3D room sits on
  the right. Phone: the room comes first and the text goes under it.
- **The room.** Two dark walls meeting in a corner, seen from above at an angle. It's low-poly,
  in the site palette (acid lime #D4FF3A, electric blue #3D7BFF, near-black), with no pink. A
  bookshelf stands on one wall, and on the other there's a desk with a monitor, a keyboard,
  a chair and a desk lamp. A rug covers the floor. Everything is built from primitives in
  code, with no model files.
- **The books are the skills.** Each spine carries the tool's logo (Simple Icons, CC0 path
  data) and the tool's name. Size encodes difficulty (big = hard, small = simple). The owner
  approved this list:
  - big: PyTorch, Hugging Face Transformers, LangGraph, OpenCV
  - medium: FastAPI, React, Next.js, React Native, Node/Express, LangChain, Blender
  - small: Python, Pydantic

  Covers use the site palette, not brand colours (Pydantic's brand colour is pink).
- **The screen.** A terminal loop drawn to a canvas texture: a model training (epoch/loss
  lines), then an agent run, typed out and repeating.
- **Play.**
  - Dragging turns the room a little, with inertia, and it never shows the open sides.
  - Hovering a book slides it out and shows a label with its name.
  - Clicking the chair spins it.
  - Clicking the lamp toggles it.
  - Clicking the monitor goes to the lab.
  - When music plays, the lamp and the screen pulse with `window.__beat`.
- **Weight.**
  - Three.js is a trimmed, tree-shaken bundle in `vendor/` (built once from
    three@0.188.0 with esbuild, MIT notice kept). It is committed, so the site still has no
    runtime dependencies or build step.
  - It loads with `import()` after the entrance has mounted, never in the cold-load set.
  - A still image of the room (`img/room.webp`) shows while it loads.
- **Fallbacks.** The still image is the room when:
  - calm mode / prefers-reduced-motion is on;
  - WebGL is unavailable;
  - Save-Data is on;
  - three fails to load.
- **Cost control.**
  - The room renders only while it is on screen and the tab is visible.
  - DPR is capped at 1.5.
  - Everything is disposed on unmount.
- **Accessibility.** The canvas is `aria-hidden`. The skills exist as a real list for screen
  readers, and the monitor's link to the lab is already a portal button.

## Approaches considered

A jelly blob, a cube of cubes, a physics desk toy and the room. The owner chose the room. Raw
WebGL would be lighter, but the owner asked for three.js. Three.js from a CDN would be
simpler, but it sends every visitor's IP to a third party, so it is vendored instead.

## Left to the builder

Exact proportions, colours per book, camera angle, spring constants, the terminal script text.
