// Persistent mini player; its dock lives in index.html, outside #world. The YouTube API loads on
// first play. A playing video stays visible (>= 200px); paused collapses to a disc.

const API_SRC = 'https://www.youtube.com/iframe_api';
const API_TIMEOUT = 10000;

let apiPromise = null;
function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (why) => { apiPromise = null; script.remove(); reject(new Error(why)); };
    const timer = setTimeout(() => fail('youtube api timed out'), API_TIMEOUT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      if (typeof prev === 'function') prev();
      resolve(window.YT);
    };
    script.src = API_SRC;
    script.async = true;
    script.onerror = () => { clearTimeout(timer); fail('youtube api blocked'); };
    document.head.append(script);
  });
  return apiPromise;
}

export function createPlayer({ dock, prefs }) {
  const $ = (sel) => dock.querySelector(sel);
  const stage = $('.player-stage');
  const ui = {
    slot: $('#yt-slot'), title: $('.player-title'), artist: $('.player-artist'), note: $('#player-note'),
    disc: $('#player-disc'), list: $('#player-list'), toggleBtn: $('[data-act="toggle"]'),
    nextBtn: $('[data-act="next"]'), openLink: $('[data-act="open"]'),
  };
  const listeners = new Set();
  let tracks = [];
  let cur = null;
  let yt = null;
  let ready = null;
  let state = 'idle'; // idle | loading | playing | paused
  let failed = null; // embed refused: its next tap opens YouTube
  let ended = null; // theme mode's ENDED handler
  const href = (t) => (t.youtubeId ? `https://www.youtube.com/watch?v=${t.youtubeId}` : t.searchUrl);

  const emit = () => {
    const detail = { track: cur, state, playing: state === 'playing', sound: prefs.get('sound') };
    for (const fn of listeners) fn(detail);
  };

  function setNote(text) {
    ui.note.hidden = !text;
    ui.note.textContent = text || '';
  }

  function paint() {
    dock.dataset.state = state;
    ui.title.textContent = cur ? cur.title : 'music';
    ui.artist.textContent = cur
      ? [cur.artist, cur.featuring && `feat. ${cur.featuring}`].filter(Boolean).join(' ')
      : 'tap the disc to pick a track';
    ui.toggleBtn.setAttribute('aria-label', state === 'playing' || state === 'loading' ? 'pause' : 'play');
    ui.openLink.hidden = !cur;
    if (cur) ui.openLink.href = href(cur);
    for (const b of ui.list.querySelectorAll('button')) {
      b.setAttribute('aria-current', String(Boolean(cur) && b.dataset.id === cur.id));
    }
  }

  function setState(next) {
    state = next;
    paint();
    emit();
  }

  function applySound() {
    if (!yt || typeof yt.mute !== 'function') return;
    if (prefs.get('sound')) yt.unMute(); else yt.mute();
  }

  function ensurePlayer() {
    if (ready) return ready;
    ready = loadYouTubeApi().then((YT) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('youtube player timed out')), API_TIMEOUT);
      yt = new YT.Player(ui.slot, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => { clearTimeout(timer); resolve(yt); },
          onStateChange: onYtState,
          onError: onYtError,
        },
      });
    }));
    ready.catch(() => {
      if (yt) { // YouTube swapped #yt-slot for an iframe: retry needs a fresh slot
        try { yt.destroy(); } catch { /* half-built */ }
        ui.slot = document.createElement('div');
        ui.slot.id = 'yt-slot';
        stage.replaceChildren(ui.slot);
      }
      ready = null;
      yt = null;
    });
    return ready;
  }

  function onYtState(e) {
    if (!cur?.youtubeId) return; // late event from a video we left
    const S = window.YT.PlayerState;
    if (e.data === S.PLAYING || e.data === S.BUFFERING) setState('playing');
    else if (e.data === S.PAUSED) setState('paused');
    else if (e.data === S.ENDED) (ended || next)();
  }

  function onYtError() {
    if (!cur?.youtubeId) return;
    setNote("youtube won't play this one in the embed. use the arrow to open it there.");
    failed = cur;
    setState('idle');
  }

  function find(input) {
    return typeof input === 'string' ? tracks.find((t) => t.id === input) : input;
  }

  // only a tap (gesture) turns sound on; auto-advance leaves the mute alone
  function play(input, gesture) {
    const track = find(input);
    if (!track) return;
    if (failed && failed.id === track.id) return void window.open(href(track), '_blank', 'noopener');
    failed = null;
    cur = track;
    setNote('');
    if (!track.youtubeId) {
      // nothing we can embed: send them to a YouTube search (called inside the tap)
      window.open(track.searchUrl, '_blank', 'noopener');
      if (state === 'playing' || state === 'loading') yt?.pauseVideo?.();
      setState('idle');
      return;
    }
    if (gesture) setSound(true);
    setState('loading');
    ensurePlayer().then((p) => {
      if (cur !== track) return;
      applySound();
      p.loadVideoById(track.youtubeId);
    }).catch(() => {
      if (cur !== track) return;
      setNote("couldn't reach youtube from here. use the arrow to open it there.");
      setState('idle');
    });
  }

  function next(gesture) {
    const playable = tracks.filter((t) => t.youtubeId);
    const pool = playable.length ? playable : tracks;
    if (!pool.length) return;
    play(pool[(pool.indexOf(cur) + 1) % pool.length], gesture);
  }

  function toggle(gesture) {
    if (!cur) {
      const first = tracks.find((t) => t.youtubeId) || tracks[0];
      if (first) play(first, gesture);
      return;
    }
    if (state === 'playing' || state === 'loading') {
      if (yt && typeof yt.pauseVideo === 'function') yt.pauseVideo();
    } else if (cur.youtubeId && yt && state === 'paused') {
      if (gesture) setSound(true);
      setState('loading'); // the video must be visible before it plays
      yt.playVideo();
    } else {
      play(cur, gesture);
    }
  }

  function setSound(on) {
    prefs.set('sound', Boolean(on));
    prefs.set('muted', !on);
    applySound();
    emit();
  }

  function setTracks(list) {
    tracks = Array.isArray(list) ? list : [];
    ui.list.replaceChildren(...tracks.map((t) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = t.id;
      const name = document.createElement('b');
      name.textContent = t.title;
      const by = document.createElement('small');
      by.textContent = [t.artist, t.youtubeId ? '' : '(opens youtube search)'].filter(Boolean).join(' ');
      b.append(name, by);
      li.append(b);
      return li;
    }));
    paint();
  }

  function toggleList(force) {
    const open = typeof force === 'boolean' ? force : ui.list.hidden;
    ui.list.hidden = !open;
    ui.disc.setAttribute('aria-expanded', String(open));
  }

  ui.disc.addEventListener('click', () => toggleList());
  ui.toggleBtn.addEventListener('click', () => toggle(true));
  ui.nextBtn.addEventListener('click', () => (cur ? next(true) : toggle(true)));
  ui.list.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    play(b.dataset.id, true);
    toggleList(false);
    ui.toggleBtn.focus();
  });
  dock.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !ui.list.hidden) {
      e.stopPropagation();
      toggleList(false);
      ui.disc.focus();
    }
  });

  paint();

  return {
    play,
    toggle,
    next,
    current: () => cur,
    time: () => (yt && yt.getCurrentTime && yt.getCurrentTime()) || 0,
    onEnded: (fn) => { ended = fn; },
    state: () => state,
    setTracks,
    setSound,
    sound: () => Boolean(prefs.get('sound')),
    on(event, fn) {
      if (event !== 'change') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
