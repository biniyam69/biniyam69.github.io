# biniyam69.github.io

my corner of the internet. zero dependencies, all vibes.

- `index.html` — the persistent shell (top bar, map, search, music player) plus social/meta tags.
- `js/app.js` — router + world mounting; `js/shell/` — map, search, player, warp transition.
- `js/worlds/<id>.js` + `css/worlds/<id>.css` — one lazy-loaded module per world (`soon.js` covers unfinished ones).
- `css/base.css` — colors live at the top (`--lime`, `--blue`).
- `js/game/` — "ship it", the arcade mini-game.

run locally: `python -m http.server` then open http://localhost:8000
run tests: `node --test tests/`
