// Placeholder world for anything marked ready:false. A small brick stack that keeps building itself.

const NOTES = {
  origins: "this one's about where i come from, and i'd rather it be real than rushed. the dig is still going.",
  mind: "essays, questions and half-formed theories. the shelf is empty for now.",
};

export async function mount(root, ctx) {
  const world = ctx.world;
  const section = document.createElement('section');
  section.dataset.worldRoot = '';
  section.className = 'soon';

  const stack = document.createElement('div');
  stack.className = 'soon-stack';
  stack.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 9; i++) {
    const brick = document.createElement('i');
    brick.style.setProperty('--i', i);
    stack.append(brick);
  }

  const h1 = document.createElement('h1');
  h1.textContent = world.title;
  const tag = document.createElement('p');
  tag.className = 'soon-tag';
  tag.textContent = 'still being built';
  const note = document.createElement('p');
  note.className = 'soon-note';
  note.textContent = NOTES[world.id] || world.description;
  const back = document.createElement('a');
  back.className = 'btn btn-lime';
  back.href = '#/';
  back.textContent = 'back to the entrance';

  section.append(stack, h1, tag, note, back);
  root.append(section);

  return { unmount() { section.remove(); } };
}
