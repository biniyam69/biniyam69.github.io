// Drifting lime/blue gradient blobs behind the whole page.
// Renders at half resolution and stops whenever the tab is hidden.

const COLORS = ['212,255,58', '61,123,255', '61,123,255', '212,255,58', '120,160,255'];

export function initBg(canvas) {
  const ctx = canvas.getContext('2d');
  const SCALE = 0.5;
  let w = 0, h = 0, raf = 0, last = 0;
  const pointer = { x: 0.5, y: 0.3, tx: 0.5, ty: 0.3 };

  const blobs = COLORS.map((rgb, i) => ({
    rgb,
    x: Math.random(), y: Math.random() * 0.8,
    r: 0.28 + Math.random() * 0.22,
    sx: (Math.random() * 0.5 + 0.3) * (i % 2 ? 1 : -1),
    sy: (Math.random() * 0.5 + 0.3) * (i % 3 ? 1 : -1),
    phase: Math.random() * Math.PI * 2,
  }));

  function size() {
    w = canvas.width = Math.ceil(innerWidth * SCALE);
    h = canvas.height = Math.ceil(innerHeight * SCALE);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return; // ~30fps is plenty for slow blobs
    last = now;
    const t = now / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const m = Math.max(w, h);
    const peak = w < 400 ? 0.32 : 0.45; // calmer on phones so text stays readable
    blobs.forEach((b, i) => {
      let x = (b.x + Math.sin(t * 0.13 * b.sx + b.phase) * 0.25) * w;
      let y = (b.y + Math.cos(t * 0.11 * b.sy + b.phase) * 0.2) * h;
      if (i === 0) { // first blob leans toward the pointer
        x = x * 0.6 + pointer.x * w * 0.4;
        y = y * 0.6 + pointer.y * h * 0.4;
      }
      const r = b.r * m * (1 + Math.sin(t * 0.5 + i) * 0.08);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${b.rgb},${peak})`);
      g.addColorStop(1, `rgba(${b.rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  function start() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  size();
  addEventListener('resize', size);
  addEventListener('pointermove', (e) => {
    pointer.tx = e.clientX / innerWidth;
    pointer.ty = e.clientY / innerHeight;
  }, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
  return { stop };
}
