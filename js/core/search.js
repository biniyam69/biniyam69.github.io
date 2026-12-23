// Search over the content lists. Pure: build an index once, query it many times.

export function fold(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '') // l'a -> la, don't -> dont
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const WORLD_ORDER = ['entrance', 'archive', 'lab', 'origins', 'playground', 'mind', 'secret'];

const SOURCES = [
  {
    key: 'projects', world: 'lab', kind: 'project',
    subtitle: (p) => p.gist || p.status || '',
    extra: (p) => [...(p.tags || []), p.status, p.concept, p.gist],
  },
  {
    key: 'music', world: 'archive', kind: 'track',
    subtitle: (t) => t.artist || '',
    extra: (t) => [t.artist, t.featuring, t.category, t.country],
  },
  {
    key: 'books', world: 'archive', kind: 'book',
    subtitle: (b) => b.author || '',
    extra: (b) => [b.author],
  },
  {
    key: 'films', world: 'archive', kind: 'film',
    subtitle: (f) => [f.director, f.year].filter((v) => v !== undefined && v !== null && v !== '').join(', '),
    extra: (f) => [f.director],
  },
  {
    key: 'essays', world: 'mind', kind: 'essay',
    subtitle: (e) => e.date || '',
    extra: (e) => e.tags || [],
  },
];

export function buildIndex(content) {
  const records = [];
  for (const src of SOURCES) {
    const list = Array.isArray(content && content[src.key]) ? content[src.key] : [];
    for (const e of list) {
      records.push({
        item: {
          id: e.id, title: e.title, subtitle: src.subtitle(e), world: src.world, kind: src.kind,
        },
        title: fold(e.title),
        extra: src.extra(e).filter((v) => v !== undefined && v !== null).map(fold).filter(Boolean).join(' '),
        order: records.length,
      });
    }
  }
  return { records };
}

// Lower is better. null means this term does not match the record.
function termScore(rec, term) {
  if (rec.title.startsWith(term)) return 0;
  if (rec.title.includes(` ${term}`)) return 1;
  if (rec.title.includes(term)) return 2;
  if (rec.extra.includes(term)) return 3;
  return null;
}

export function search(index, q, limit = 20) {
  const terms = fold(q).split(' ').filter(Boolean);
  if (!terms.length || !index || !Array.isArray(index.records)) return [];

  const hits = [];
  for (const rec of index.records) {
    let score = 0;
    let ok = true;
    for (const term of terms) {
      const s = termScore(rec, term);
      if (s === null) { ok = false; break; }
      score += s;
    }
    if (ok) hits.push({ rec, score });
  }
  hits.sort((a, b) => a.score - b.score || a.rec.order - b.rec.order);

  const groups = new Map();
  for (const { rec, score } of hits.slice(0, Math.max(0, limit))) {
    const g = groups.get(rec.item.world) || { world: rec.item.world, items: [], best: score };
    g.items.push(rec.item);
    groups.set(rec.item.world, g);
  }
  return [...groups.values()]
    .sort((a, b) => a.best - b.best || WORLD_ORDER.indexOf(a.world) - WORLD_ORDER.indexOf(b.world))
    .map(({ world, items }) => ({ world, items }));
}
