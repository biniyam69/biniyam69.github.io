# biniyam69.github.io

my corner of the internet. one page that you walk through, with a few "worlds" you can step into.

it's a static site. no build step, no dependencies, no framework. plain html, css and es modules, served straight off github pages. worlds are lazy-loaded, so the first load stays small.

the entrance hero is a little 3d room (three.js) you can turn and poke. the shelf holds the skills as books, and bigger books were harder to learn. the list lives in `js/worlds/entrance/shelf.js`, the logos in `logos.js`. three.js is vendored as one tree-shaken file, `vendor/three.min.js`, and loads only after the page is up. calm mode, Save-Data and browsers without WebGL get the still picture `img/room.webp` instead. to change which three.js parts are bundled, edit `scripts/three-entry.js` and run `npm i && npm run build:three`. that's the only build step, and only for that file.

## what's where

```
index.html            the persistent shell (top bar, map, search, music player) + meta tags
css/base.css          shared styles. colors live at the top (--lime, --blue)
css/worlds/<id>.css   one stylesheet per world, loaded when you enter it
js/app.js             router + world mounting, global keys
js/core/              content loader + validators, router, prefs, search index
js/shell/             the stuff that never unmounts: map, search, player, warp transition, overlay
js/worlds/<id>.js     one lazy module per world (entrance, archive, lab, playground, secret)
js/worlds/<id>/       helpers that only that world uses
js/worlds/soon.js     stand-in for worlds that aren't built yet (origins, mind)
js/game/              "ship it", the arcade game inside the playground
js/lib/               tiny shared helpers
content/*.json        everything you edit: music, projects, books, films, essays
tests/                node tests
scripts/budget.mjs    size budget check
docs/                 specs, plans, and owner-questions.md
```

routes are hash routes (`#/lab`, `#/archive`, ...) so they work on github pages without a server.

## run it locally

any static server works.

```
python -m http.server
```

or `npx serve`. then open http://localhost:8000 (`npx serve` prints its own port, use that one).

## checks

```
npm test
npm run budget
```

`npm test` runs the node test suite. it also validates the real files in `content/`, so a typo in a json file shows up here instead of on the live site.

`npm run budget` adds up the bytes. a cold load of `#/` (shell + entrance) has to stay under 80,000 B, and each world has to stay under 40,960 B. it also fails if one world statically imports another. lazy `import()` calls don't count toward the cold load. the room and three.js are measured as their own lazy groups: the room's code under 40,960 B, three.js under 570,000 B.

## adding content

all of it is json in `content/`. the rules live in `js/core/content.js` (the validators), so if this page and that file ever disagree, the file wins. every entry needs a unique `id` in its file. unknown keys are rejected.

### a track (content/music.json)

required: `id`, `title`, `artist`, `category`, `searchUrl`, `annotation`, `story`.
optional: `featuring`, `year`, `language`, `country`, `youtubeId`, `theme`, `beat`.

- `category` is one of: Classical, Electronic, Synth-pop, Hip-hop, R&B & soul, African music, Ethiopian music, Soundtracks, Ambient, Experimental, Personal discoveries.
- `searchUrl` is an http(s) link, usually a youtube search for the song. it's the fallback.
- `annotation` and `story` are strings, or `null` if you've got nothing to say yet. they can't be left out.
- `year` is a whole number like `1988`.
- `theme: true` makes the track the site's theme (see below). at most one track can have it.
- `beat: { "bpm": 107.3, "offset": 0 }` gives the track a tempo grid so the site can pulse in time. `bpm` is 40 to 220, `offset` is the time in seconds of a beat (0 or more). nothing else goes in it.

getting a `youtubeId`:

1. find the video. the id is the 11 characters after `v=` in the url.
2. check it exists with oEmbed: `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json` (swap in the id). you should get json back, not an error.
3. make sure the video allows embedding. oEmbed can still answer for videos that block embeds, so open the video's share > embed option or try it in the player. if it won't embed, leave `youtubeId` out and the track opens `searchUrl` in a new tab instead of playing in the site.

### the theme track and the beat

right now no track has `theme: true`, so the site is silent until a visitor presses play on a track. if you give one track `theme: true`, it starts on a visitor's first tap, click or keypress anywhere, and loops for as long as they stay. if they play something else, that plays, and the theme comes back when it ends. if the tap itself started a track (a sleeve, the play button) that track wins. turning sound off with the sound button is remembered (`muted` in the `universe-prefs` localStorage key), so a visitor who muted never gets an auto-start again, even on a later visit. turning sound back on with nothing playing starts the theme.

while a track with a `beat` plays (and the tab is visible and motion isn't reduced), `js/shell/pulse.js` sets two css variables on `:root`: `--beat` (1 on each beat, fading to about 0 before the next) and `--spb` (seconds per beat, like `0.5592s`). `window.__beat` mirrors `--beat` for canvas code. youtube audio can't be analysed from the page, so the timing comes from the player's clock plus `bpm` and `offset`.

calibrating `offset` (do this whenever you change a beat track's video):

1. open the site, start the track, open the devtools console.
2. type `universe.tap()` and press enter on a beat. then press up and enter again on each beat after that, about 8 times. try to hit the same beat you'd nod your head to.
3. after the 8th tap it prints a line like `"beat": { "bpm": 107.3, "offset": 0.231 }`. paste that `offset` into the track in `content/music.json`.

a pause of more than 2 seconds between taps starts a fresh count. if the pulse slowly drifts away from the music over a few minutes, the `bpm` is a little off rather than the `offset`.

### a project (content/projects.json)

required: `id`, `title`, `tier`, `status`, `year`, `gist`, `tags`, `repo`.
optional: `concept`, `link`.

- `tier`: `main` (gets a full case file) or `catalog`.
- `status`: `idea`, `prototype` or `shipped`.
- `repo`: `public`, `private` or `none`.
- `link` is only allowed when `repo` is `public`, and it has to be an http(s) url. anything else, leave it out.
- `tags` is an array of strings. `year` is a whole number.
- `concept` picks a drawn illustration for the case file: `forj`, `blk`, `mindbridge` or `deepframe`. new concepts need a drawing in `js/worlds/lab/concepts.js`, so skip it unless one exists.

### a book or film (content/books.json, content/films.json)

both only strictly need `id` and `title`.

- book: `author`, `year`, `status` (`want`, `reading` or `read`), `note`.
- film: `director`, `year`, `status` (`want` or `watched`), `note`.

### essays (content/essays.json)

`id`, `title`, `status` (`draft` or `public`) and `body` (markdown-lite string) are required. `date` is `YYYY-MM-DD`, `tags` is an array of strings, both optional.

### after you edit

run `npm test`. the validators catch missing fields, bad enums and duplicate ids before anything goes live. if you added a lot to a world, run `npm run budget` too.

## open questions

stuff i couldn't know without you (stories, years, photos, what goes on the shelves) is in `docs/owner-questions.md`. every placeholder on the site points back to one of those.

## releasing

build on a branch, check it locally, then merge to `main`. github pages serves `main` from the repo root, so merging is what puts it live. don't push half-finished work straight to `main`.
