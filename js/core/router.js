// World registry and hash routing. Pure: no DOM access, safe to import in Node.

export const WORLDS = {
  entrance: {
    id: 'entrance',
    title: 'the entrance',
    description: 'where you walk in. pick a door.',
    ready: true,
    hidden: false,
    theme: { bg: '#07070a', accent: '#D4FF3A' },
  },
  archive: {
    id: 'archive',
    title: 'the archive',
    description: 'music, books and films i keep coming back to.',
    ready: true,
    hidden: false,
    theme: { bg: '#1c130d', accent: '#D4FF3A' },
  },
  lab: {
    id: 'lab',
    title: 'the laboratory',
    description: 'things i am building, half-built and shipped.',
    ready: true,
    hidden: false,
    theme: { bg: '#0a1224', accent: '#3D7BFF' },
  },
  origins: {
    id: 'origins',
    title: 'origins',
    description: 'where i come from. still being dug up.',
    ready: false,
    hidden: false,
    theme: { bg: '#2a1d0e', accent: '#D4FF3A' },
  },
  playground: {
    id: 'playground',
    title: 'the playground',
    description: 'small games and dumb fun.',
    ready: true,
    hidden: false,
    theme: { bg: '#08080a', accent: '#D4FF3A' },
  },
  mind: {
    id: 'mind',
    title: 'the mind',
    description: 'essays and loose thoughts. coming soon.',
    ready: false,
    hidden: false,
    theme: { bg: '#f4f1ea', accent: '#3D7BFF' },
  },
  secret: {
    id: 'secret',
    title: 'the backroom',
    description: 'you were not supposed to find this.',
    ready: true,
    hidden: true,
    theme: { bg: '#020203', accent: '#D4FF3A' },
  },
};

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
};

export function parseHash(hash) {
  const fallback = { world: 'entrance', entry: null };
  if (typeof hash !== 'string') return fallback;
  let rest = hash.startsWith('#') ? hash.slice(1) : hash;
  if (rest.startsWith('/')) rest = rest.slice(1);
  const q = rest.indexOf('?');
  const path = q === -1 ? rest : rest.slice(0, q);
  const query = q === -1 ? '' : rest.slice(q + 1);

  const world = safeDecode(path);
  if (!world || !Object.hasOwn(WORLDS, world)) return fallback;

  let entry = null;
  for (const pair of query.split('&')) {
    const eq = pair.indexOf('=');
    const key = eq === -1 ? pair : pair.slice(0, eq);
    if (key !== 'entry') continue;
    const value = safeDecode(eq === -1 ? '' : pair.slice(eq + 1));
    entry = value ? value : null;
    break;
  }
  return { world, entry };
}

export function toHash(world, entry) {
  const base = world === 'entrance' ? '#/' : `#/${world}`;
  return entry ? `${base}?entry=${encodeURIComponent(entry)}` : base;
}
