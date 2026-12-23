// The backroom: a tiny hidden room behind the playground door. A dev joke, a flickering bulb, a way home.
// Copy is set with textContent, never innerHTML.
function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const TERMINAL = [
  ['$ ls backroom/', 'cmd'],
  ['nothing.txt   respect.md   one-bulb.js', ''],
  ['$ cat nothing.txt', 'cmd'],
  ['(empty. i checked twice.)', ''],
  ['$ git blame respect.md', 'cmd'],
  ['everyone who found this room', ''],
];

export async function mount(root, ctx) {
  const section = h('section', 'sr');
  section.dataset.worldRoot = '';

  const bulb = h('div', 'sr-bulb');
  bulb.setAttribute('aria-hidden', 'true');
  bulb.append(h('span', 'sr-wire'), h('span', 'sr-glass'));

  const copy = h('div', 'sr-copy');
  const term = h('pre', 'sr-term');
  term.setAttribute('aria-hidden', 'true');
  for (const [text, cls] of TERMINAL) term.append(h('span', cls, `${text}\n`));
  const back = h('button', 'sr-back', 'back to the entrance');
  back.type = 'button';
  back.addEventListener('click', () => ctx.navigate('entrance'));
  copy.append(
    h('p', 'sr-kick', 'unlisted / 1 bulb / 0 features'),
    h('h1', '', ctx.world.title),
    h('p', 'sr-line', "you found the backroom. there's nothing here except this sentence and a lot of respect."),
    term,
    back,
  );

  section.append(bulb, copy);
  root.append(section);
  return { unmount() { section.remove(); } };
}
