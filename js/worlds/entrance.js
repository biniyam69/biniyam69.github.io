// The entrance: name and one-liner on the left, a little 3d room to play with on the right, five doors below.
// The room (three.js) is lazy; calm mode, Save-Data and no-WebGL get its still picture instead.
import { WORLDS } from '../core/router.js';
import { SKILLS } from './entrance/shelf.js';

const NAME = 'biniyam';
const CHIPS = ['ai agents', 'voice ai', 'hardware automation', 'backend', 'dashboards', 'mobile'];
const DOORS = ['archive', 'lab', 'origins', 'playground', 'mind'];
const LINKS = [
  ['email', 'mailto:odolbiniyam@gmail.com'],
  ['github', 'https://github.com/biniyam69'],
  ['linkedin', 'https://www.linkedin.com/in/biniyamodol'],
  ['instagram', 'https://www.instagram.com/till.further.noticeeee'],
  ['x', 'https://x.com/BelovedBismarck'],
];

const light = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6;
};

const portal = (id, i) => {
  const w = WORLDS[id];
  return `<li><button class="portal${light(w.theme.bg) ? ' paper' : ''}" type="button" data-w="${id}" aria-keyshortcuts="${i + 1}" style="--pb:${w.theme.bg};--pa:${w.theme.accent}">
<span class="sw" aria-hidden="true"></span><span class="num" aria-hidden="true">${i + 1}</span>
<span class="pt">${w.title}</span><span class="pd">${w.description}</span>${w.ready ? '' : '<span class="soon">soon</span>'}
</button></li>`;
};
const link = ([label, href]) => `<a href="${href}"${href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'}>${label}</a>`;

export async function mount(root, ctx) {
  const html = document.documentElement;
  const section = document.createElement('section');
  section.className = 'ent';
  section.dataset.worldRoot = '';
  section.innerHTML = `
<div class="ent-hero">
<div class="ent-copy">
<h1 class="ent-name">${NAME}</h1>
<p class="ent-line">ai &amp; backend engineer. engineering, classical music and gym.</p>
<ul class="ent-chips" aria-label="what i work on">${CHIPS.map((c, i) => `<li><span class="chip${i % 3 === 1 ? ' alt' : ''}">${c}</span></li>`).join('')}</ul>
<p class="ent-play" aria-hidden="true">drag the room. poke stuff.</p>
</div>
<div class="ent-stage">
<img class="ent-poster" src="img/room.webp" width="1017" height="814" alt="" decoding="async">
<ul class="sr-only" aria-label="the bookshelf: tools i use, bigger books were harder to learn">${SKILLS.map((s) => `<li>${s.name} (${s.size})</li>`).join('')}</ul>
</div>
</div>
<section class="ent-doors" aria-labelledby="ent-pick">
<h2 id="ent-pick">pick a world</h2>
<p class="ent-hint">or press <kbd>1</kbd>–<kbd>5</kbd></p>
<ul class="ent-portals">${DOORS.map(portal).join('')}</ul>
</section>
<footer class="ent-foot">
<h2 class="ent-hi">say hi</h2>
<div class="sayhi-links">${LINKS.map(link).join('')}</div>
<button class="ent-door" type="button" aria-label="a door you weren't supposed to see">⌐</button>
</footer>`;
  root.append(section);
  const stage = section.querySelector('.ent-stage');
  const buttons = Object.fromEntries([...section.querySelectorAll('.portal')].map((b) => [b.dataset.w, b]));

  /* the room: loaded once it is wanted, dropped the moment it isn't (calm mode, unmount, lost GPU) */
  let room = null, loading = false, gone = false;
  const reducedNow = () => (html.dataset.motion ? html.dataset.motion === 'reduced' : ctx.reduced);
  const wantRoom = () => !gone && !reducedNow() && !navigator.connection?.saveData;
  const dropRoom = () => { if (room) room.destroy(); room = null; section.classList.remove('has-room'); };
  function applyMotion() {
    if (!wantRoom()) { dropRoom(); return; }
    if (room || loading) return;
    loading = true;
    import('./entrance/room.js')
      .then(({ createRoom }) => {
        loading = false;
        if (!wantRoom() || room) return; // unmounted or calmed down while it loaded
        room = createRoom(stage, { navigate: (w) => ctx.navigate(w), onFail: () => { room = null; section.classList.remove('has-room'); } });
        section.classList.toggle('has-room', Boolean(room));
      })
      .catch((err) => { loading = false; console.warn('the 3d room did not load; showing its picture', err); });
  }
  applyMotion();
  const mo = new MutationObserver(applyMotion);
  mo.observe(html, { attributes: true, attributeFilter: ['data-motion'] });

  const go = (id) => ctx.navigate(id);
  for (const id of DOORS) {
    const b = buttons[id];
    b.addEventListener('click', () => go(id));
    b.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || reducedNow()) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 14}px`);
      b.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 14}px`);
    });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); });
  }
  section.querySelector('.ent-door').addEventListener('click', () => ctx.navigate('secret'));

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-5]$/.test(e.key)) return;
    const a = document.activeElement;
    if ((a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) || document.querySelector('dialog[open]')) return;
    go(DOORS[e.key - 1]);
  }
  addEventListener('keydown', onKey);

  return {
    unmount() {
      gone = true;
      removeEventListener('keydown', onKey);
      mo.disconnect();
      dropRoom();
      section.remove();
    },
  };
}
