// Stub world: satisfies the world contract until the real entrance lands.
export async function mount(root, ctx) {
  const section = document.createElement('section');
  section.dataset.worldRoot = '';
  section.className = 'stub';
  const h1 = document.createElement('h1');
  h1.textContent = ctx.world.title;
  const p = document.createElement('p');
  p.textContent = 'under construction: the entrance is being rebuilt. the doors are coming.';
  section.append(h1, p);
  root.append(section);
  return { unmount() { section.remove(); } };
}
