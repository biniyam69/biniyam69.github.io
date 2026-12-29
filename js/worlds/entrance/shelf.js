// The skills shelf: one book per tool, sized by how hard it was to learn (big = hard).
// The logos live in logos.js, which only the lazy room loads.
// Covers use the site palette, never brand colours (no pink).

export const COVERS = ["#D4FF3A","#1B2140","#3D7BFF","#F6FFD0","#12141C","#2A3A8F"];
export const INK = {"#D4FF3A":"#12141C","#1B2140":"#D4FF3A","#3D7BFF":"#F6FFD0","#F6FFD0":"#1B2140","#12141C":"#D4FF3A","#2A3A8F":"#F6FFD0"};

// world units: w = spine thickness, h = height, d = depth into the shelf
export const BOOK = {
  big: { w: 0.15, h: 0.64, d: 0.4 },
  medium: { w: 0.12, h: 0.52, d: 0.35 },
  small: { w: 0.095, h: 0.4, d: 0.3 },
};

const book = (id, name, label, size, cover) => ({ id, name, label, size, cover });

export const SKILLS = [
  book("pytorch", "PyTorch", "PyTorch", "big", COVERS[0]),
  book("transformers", "Hugging Face Transformers", "Transformers", "big", COVERS[1]),
  book("langgraph", "LangGraph", "LangGraph", "big", COVERS[2]),
  book("opencv", "OpenCV", "OpenCV", "big", COVERS[3]),
  book("fastapi", "FastAPI", "FastAPI", "medium", COVERS[4]),
  book("react", "React", "React", "medium", COVERS[5]),
  book("nextjs", "Next.js", "Next.js", "medium", COVERS[0]),
  book("react-native", "React Native", "RN", "medium", COVERS[1]),
  book("node", "Node/Express", "Node", "medium", COVERS[2]),
  book("langchain", "LangChain", "LangChain", "medium", COVERS[3]),
  book("blender", "Blender", "Blender", "medium", COVERS[4]),
  book("python", "Python", "Python", "small", COVERS[5]),
  book("pydantic", "Pydantic", "Pydantic", "small", COVERS[0]),
];

/* Fill rows left to right, aiming for evenly full rows. A book that doesn't fit anywhere is left
   off, never pushed past the shelf edge. Returns [{ id, row, x, w, h, d }] with x = book centre. */
export function packShelf(skills, { width, rows, gap = 0.01 }) {
  const sized = skills.map((s) => ({ id: s.id, ...BOOK[s.size] }));
  const target = sized.reduce((n, b) => n + b.w + gap, 0) / rows;
  const placed = [];
  let row = 0;
  let x = gap;
  for (const b of sized) {
    if (row < rows - 1 && x > gap && (x + b.w > target + gap * 2 || x + b.w > width)) { row++; x = gap; }
    if (row >= rows || x + b.w > width) continue;
    placed.push({ id: b.id, row, x: x + b.w / 2, w: b.w, h: b.h, d: b.d });
    x += b.w + gap;
  }
  return placed;
}
