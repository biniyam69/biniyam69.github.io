// Search dialog: type, see results grouped by world, pick one to warp there.
import { WORLDS } from '../core/router.js';
import { search } from '../core/search.js';
import { createOverlay } from './overlay.js';

export function createSearchUI({ dialog, input, results, status, trigger, getIndex, navigate }) {
  const overlay = createOverlay(dialog, {
    fallback: trigger,
    onOpen: () => { input.focus(); input.select(); render(); },
    onClose: () => { input.value = ''; },
  });

  const message = (text) => {
    const p = document.createElement('p');
    p.className = 'search-msg';
    p.textContent = text;
    results.replaceChildren(p);
    status.textContent = text;
  };

  function render() {
    const index = getIndex();
    const q = input.value.trim();
    if (!index) return message('the index is still loading (or the content failed to load). give it a sec.');
    if (!q) return message('type to search tracks, projects, books, films and essays.');
    const groups = search(index, q);
    if (!groups.length) return message(`nothing matched "${q}". try a title, an artist or a tag.`);

    let count = 0;
    const frag = document.createDocumentFragment();
    for (const g of groups) {
      const section = document.createElement('section');
      section.className = 'search-group';
      const h = document.createElement('h3');
      h.textContent = WORLDS[g.world] ? WORLDS[g.world].title : g.world;
      const ul = document.createElement('ul');
      for (const item of g.items) {
        count++;
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'result';
        btn.dataset.world = item.world;
        btn.dataset.id = item.id;
        const title = document.createElement('b');
        title.textContent = item.title;
        const sub = document.createElement('span');
        sub.textContent = item.subtitle;
        const kind = document.createElement('i');
        kind.textContent = item.kind;
        btn.append(title, sub, kind);
        li.append(btn);
        ul.append(li);
      }
      section.append(h, ul);
      frag.append(section);
    }
    results.replaceChildren(frag);
    status.textContent = `${count} result${count === 1 ? '' : 's'}`;
  }

  const buttons = () => [...results.querySelectorAll('.result')];

  function choose(btn) {
    overlay.close({ restore: false });
    navigate(btn.dataset.world, btn.dataset.id);
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      const first = buttons()[0];
      if (first) { e.preventDefault(); first.focus(); }
    } else if (e.key === 'Enter') {
      const first = buttons()[0];
      if (first) { e.preventDefault(); choose(first); }
    }
  });
  results.addEventListener('click', (e) => {
    const btn = e.target.closest('.result');
    if (btn) choose(btn);
  });
  results.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = buttons();
    const i = list.indexOf(document.activeElement);
    if (i === -1) return;
    e.preventDefault();
    if (e.key === 'ArrowDown') (list[i + 1] || list[i]).focus();
    else if (i === 0) input.focus();
    else list[i - 1].focus();
  });

  trigger.addEventListener('click', () => overlay.open(trigger));

  return {
    open: (from) => overlay.open(from),
    close: overlay.close,
    isOpen: overlay.isOpen,
    toggle: (from) => (overlay.isOpen() ? overlay.close() : overlay.open(from)),
  };
}
