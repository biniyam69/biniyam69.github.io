// The entrance room: a corner you can turn, poke and play with. The shelf holds the skills.
// Lazy: entrance.js loads this with import(), so three.js never touches the cold load.
import * as T from '../../../vendor/three.min.js';
import { SKILLS, INK, packShelf } from './shelf.js';
import { LOGOS } from './logos.js';
import { stepYaw, spring, terminalFrame, YAW_MAX } from './motion.js';

const LIME = 0xd4ff3a, BLUE = 0x3d7bff, CREAM = 0xf6ffd0;
const WALL = 0x1b1e2c, FLOOR = 0x262b3c, WOOD = 0x30374d, DARK = 0x11131b;
const SIZE_WORD = { big: 'heavy read', medium: 'solid read', small: 'light read' };
const COVERS_LYING = [0x3d7bff, 0xf6ffd0];
const HINT = { chair: 'spin me', lamp: 'lights', pc: 'the lab →' };
const LAMP = 3.2;
const VIEW_W = 5.5, VIEW_H = 4.7;
const BASE_YAW = -0.2; // turned a little toward the shelf so the spines read // what the camera must always fit, in world units

const UNIT = new T.BoxGeometry(1, 1, 1); // every box is this one geometry, scaled
const std = (color, extra) => new T.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0, flatShading: true, ...extra });

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, g };
}

function spine(skill, b) {
  const W = 80;
  const H = Math.round((W * b.h) / b.w);
  const ink = INK[skill.cover];
  return canvasTexture(W, H, (g) => {
    g.fillStyle = skill.cover;
    g.fillRect(0, 0, W, H);
    g.fillStyle = ink;
    g.fillRect(0, H * 0.035, W, 4);
    g.fillRect(0, H * 0.965 - 4, W, 4);
    const s = W * 0.6;
    g.save();
    g.translate((W - s) / 2, H * 0.07);
    g.scale(s / 24, s / 24);
    g.fill(new Path2D(LOGOS[skill.id]));
    g.restore();
    g.save();
    g.translate(W / 2, H * 0.6);
    g.rotate(Math.PI / 2);
    let px = W * 0.4;
    g.font = `900 ${px}px system-ui, sans-serif`;
    const fit = (H * 0.56) / g.measureText(skill.label).width;
    if (fit < 1) { px *= fit; g.font = `900 ${px}px system-ui, sans-serif`; }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(skill.label, 0, 0);
    g.restore();
  }).tex;
}

function drawTerm(g, w, h, lines, cursor) {
  g.fillStyle = '#05060a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#0b1020';
  g.fillRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#1b2140';
  g.fillRect(10, 10, w - 20, 26);
  ['#D4FF3A', '#3D7BFF', '#F6FFD0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(28 + i * 18, 23, 5, 0, 7); g.fill(); });
  g.font = '600 19px ui-monospace, Consolas, monospace';
  g.textBaseline = 'top';
  lines.forEach((l, i) => {
    g.fillStyle = l.startsWith('$') ? '#D4FF3A' : l.startsWith('>') ? '#9DBBFF' : '#E9F0D0';
    g.fillText(l, 24, 46 + i * 29);
  });
  if (cursor) {
    const last = lines[lines.length - 1] || '';
    g.fillStyle = '#D4FF3A';
    g.fillRect(26 + g.measureText(last).width, 48 + (lines.length - 1) * 29, 10, 18);
  }
}

/* createRoom(stage, { navigate, onFail }) → { destroy() } | null (null: no WebGL, or the build failed) */
export function createRoom(stage, opts) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  try {
    return build(stage, opts, renderer);
  } catch (err) {
    // a half-built room must not keep its WebGL context: browsers only allow a handful
    console.warn('the 3d room failed to build; keeping its picture', err);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    stage.querySelector('.room-tip')?.remove();
    return null;
  }
}

function build(stage, { navigate, onFail }, renderer) {
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  camera.position.set(7, 5.7, 7);
  camera.lookAt(0, 1.12, 0);

  const pivot = new T.Group();
  const room = new T.Group();
  room.position.set(-1.6, 0, -1.6);
  pivot.add(room);
  scene.add(pivot);

  const textures = [];
  const targets = [];
  const box = (w, h, d, m, x, y, z, parent = room) => {
    const mesh = new T.Mesh(UNIT, m);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const cyl = (rt, rb, h, m, x, y, z, parent = room, seg = 20) => {
    const mesh = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const tag = (kind, ...meshes) => { for (const m of meshes) { m.userData.kind = kind; targets.push(m); } };

  /* ---- the shell: floor slab, two walls, lime trim ---- */
  const wallM = std(WALL), trimM = new T.MeshBasicMaterial({ color: LIME });
  box(3.2, 0.14, 3.2, std(FLOOR), 1.6, -0.07, 1.6);
  box(0.12, 2.4, 3.2, wallM, -0.06, 1.2, 1.6);
  box(3.32, 2.4, 0.12, wallM, 1.54, 1.2, -0.06);
  box(0.12, 0.03, 3.2, trimM, -0.06, 2.415, 1.6);
  box(3.32, 0.03, 0.12, trimM, 1.54, 2.415, -0.06);
  box(3.2, 0.02, 0.02, trimM, 1.6, 0, 3.2);
  box(0.02, 0.02, 3.2, trimM, 3.2, 0, 1.6);

  // rug: a lime ring around blue
  const rug = cyl(1, 1, 0.012, std(LIME), 1.9, 0.006, 1.55, room, 40);
  rug.scale.z = 0.72;
  const rugIn = cyl(0.93, 0.93, 0.014, std(0x2a43a8), 1.9, 0.008, 1.55, room, 40);
  rugIn.scale.z = 0.72;

  /* ---- the bookshelf on the left wall; one book per skill ---- */
  const woodM = std(WOOD);
  const Z0 = 0.75, SW = 0.98, SD = 0.42, BOARDS = [1.46, 0.79, 0.12];
  box(SD, 2.1, 0.05, woodM, SD / 2, 1.05, Z0 - 0.025);
  box(SD, 2.1, 0.05, woodM, SD / 2, 1.05, Z0 + SW + 0.025);
  box(SD, 0.04, SW + 0.1, woodM, SD / 2, 2.14, Z0 + SW / 2);
  for (const y of BOARDS) box(SD, 0.04, SW, woodM, SD / 2, y - 0.02, Z0 + SW / 2);
  box(0.02, 2.1, SW, std(DARK), 0.01, 1.05, Z0 + SW / 2);

  const pages = std(0xe9e4cf);
  const covers = new Map();
  const coverM = (c) => covers.get(c) || covers.set(c, std(c)).get(c);
  const books = packShelf(SKILLS, { width: SW, rows: 3, gap: 0.012 }).map((p) => {
    const skill = SKILLS.find((s) => s.id === p.id);
    const tex = spine(skill, p);
    textures.push(tex);
    const cm = coverM(skill.cover);
    const m = box(p.d, p.h, p.w, [std(0xffffff, { map: tex }), pages, pages, pages, cm, cm], SD - p.d / 2 - 0.01, BOARDS[p.row] + p.h / 2, Z0 + p.x);
    tag('book', m);
    const b = { mesh: m, skill, row: p.row, end: p.x + p.w / 2, x0: m.position.x, o: 0, v: 0, pop: 0 };
    m.userData.book = b;
    return b;
  });

  // clutter in the gaps: a lying stack on one shelf, a lime cube on another
  const ends = [0, 1, 2].map((row) => Math.max(0, ...books.filter((b) => b.row === row).map((b) => b.end)));
  if (SW - ends[0] > 0.3) {
    box(0.3, 0.05, 0.24, coverM(COVERS_LYING[0]), SD - 0.17, BOARDS[0] + 0.025, Z0 + SW - 0.16);
    box(0.27, 0.045, 0.21, coverM(COVERS_LYING[1]), SD - 0.18, BOARDS[0] + 0.073, Z0 + SW - 0.16);
  }
  if (SW - ends[1] > 0.2) {
    const cube = box(0.13, 0.13, 0.13, std(LIME), SD - 0.16, BOARDS[1] + 0.065, Z0 + SW - 0.12);
    cube.rotation.y = 0.5;
  }

  // a plant on top of the shelf
  cyl(0.09, 0.07, 0.16, std(0x3a3f55), 0.21, 2.24, Z0 + SW - 0.2);
  const leaves = new T.Mesh(new T.ConeGeometry(0.16, 0.42, 7), std(LIME));
  leaves.position.set(0.21, 2.52, Z0 + SW - 0.2);
  room.add(leaves);

  /* ---- the desk on the right wall: monitor, keyboard, mug, lamp ---- */
  const legM = std(DARK);
  box(1.55, 0.06, 0.72, woodM, 1.85, 0.74, 0.42);
  for (const [x, z] of [[1.12, 0.1], [2.58, 0.1], [1.12, 0.74], [2.58, 0.74]]) box(0.05, 0.71, 0.05, legM, x, 0.355, z);

  const { tex: termTex, g: tg } = canvasTexture(512, 320, (g, w, h) => drawTerm(g, w, h, [], false));
  textures.push(termTex);
  const screenM = new T.MeshBasicMaterial({ map: termTex });
  const bezel = std(DARK);
  box(0.26, 0.02, 0.16, legM, 1.85, 0.78, 0.2);
  const neck = box(0.05, 0.3, 0.04, legM, 1.85, 0.92, 0.15);
  const screen = box(0.88, 0.55, 0.04, [bezel, bezel, bezel, bezel, screenM, bezel], 1.85, 1.25, 0.15);
  tag('pc', screen, neck);
  box(0.5, 0.022, 0.15, std(0x2b3352), 1.85, 0.782, 0.5);
  box(0.46, 0.006, 0.11, std(CREAM), 1.85, 0.795, 0.5);
  box(0.06, 0.02, 0.1, std(CREAM), 2.24, 0.78, 0.52);
  cyl(0.045, 0.04, 0.11, std(BLUE), 2.45, 0.825, 0.32);
  const mugHandle = new T.Mesh(new T.TorusGeometry(0.03, 0.009, 6, 12), std(BLUE));
  mugHandle.position.set(2.5, 0.83, 0.32);
  room.add(mugHandle);

  // the lamp: base, arm, head, and a warm light that pulses with the music
  const lampM = std(LIME);
  const lamp = new T.Group();
  lamp.position.set(1.28, 0.77, 0.22);
  room.add(lamp);
  const lb = cyl(0.08, 0.09, 0.03, lampM, 0, 0.015, 0, lamp);
  const arm = box(0.03, 0.42, 0.03, std(DARK), 0, 0.22, 0.05, lamp);
  arm.rotation.x = 0.3;
  const head = new T.Mesh(new T.ConeGeometry(0.1, 0.14, 16, 1, true), std(LIME, { side: 2 }));
  head.position.set(0, 0.44, 0.15);
  head.rotation.x = 0.5;
  lamp.add(head);
  const bulbM = new T.MeshBasicMaterial({ color: CREAM });
  const bulb = cyl(0.035, 0.035, 0.03, bulbM, 0, 0.4, 0.17, lamp, 10);
  tag('lamp', lb, arm, head, bulb);
  const lampLight = new T.PointLight(0xfff2c2, LAMP, 3.2, 1.1);
  lampLight.position.set(1.28, 1.1, 0.42);
  room.add(lampLight);

  // a poster: the site's mark
  const { tex: posterTex } = canvasTexture(256, 340, (g, w, h) => {
    g.fillStyle = '#3D7BFF';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0B0B0F';
    g.fillRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#D4FF3A';
    g.font = '900 170px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('b.', w / 2, 210);
    g.font = '700 22px ui-monospace, Consolas, monospace';
    g.fillStyle = '#F6FFD0';
    g.fillText('build things', w / 2, 280);
  });
  textures.push(posterTex);
  const poster = new T.Mesh(new T.PlaneGeometry(0.5, 0.66), new T.MeshBasicMaterial({ map: posterTex }));
  poster.position.set(2.85, 1.55, 0.005);
  room.add(poster);

  /* ---- the chair: spins when you click it ---- */
  const chair = new T.Group();
  chair.position.set(1.85, 0, 1.08);
  room.add(chair);
  const seatM = std(BLUE);
  const chairParts = [cyl(0.03, 0.03, 0.36, legM, 0, 0.26, 0, chair, 8)];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const spoke = box(0.3, 0.03, 0.04, legM, Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14, chair);
    spoke.rotation.y = -a;
    chairParts.push(spoke);
  }
  chairParts.push(box(0.48, 0.07, 0.46, seatM, 0, 0.47, 0, chair));
  chairParts.push(box(0.46, 0.5, 0.06, seatM, 0, 0.8, 0.22, chair));
  chairParts.push(box(0.2, 0.03, 0.02, std(LIME), 0, 0.98, 0.252, chair));
  tag('chair', ...chairParts);
  let chairSpin = 0;

  /* ---- lights ---- */
  scene.add(new T.HemisphereLight(0xd4dcff, 0x151724, 1.5));
  const sun = new T.DirectionalLight(0xffffff, 1.5);
  sun.position.set(3, 6, 4.5);
  scene.add(sun);
  const fill = new T.PointLight(BLUE, 5, 7, 1.2);
  fill.position.set(1.8, 1.6, 1.8);
  scene.add(fill);

  /* ---- sizing ---- */
  function fit() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    const aspect = r.width / r.height;
    const half = Math.max(VIEW_H / 2, VIEW_W / 2 / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
  }

  /* ---- input: drag sideways to turn, hover/click things ---- */
  const tip = document.createElement('span');
  tip.className = 'room-tip';
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  stage.append(tip);
  const ray = new T.Raycaster();
  const ndc = new T.Vector2();
  const ys = { yaw: 0, vel: 0, dragging: false };
  let hover = null, down = null, touchedAt = 0, lampOn = true, tipTimer = 0;

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(targets, false)[0];
    return hit ? hit.object : null;
  }
  function showTip(obj, e, ms) {
    const kind = obj && obj.userData.kind;
    if (!kind) { tip.hidden = true; return; }
    const b = obj.userData.book;
    tip.textContent = b ? `${b.skill.name} · ${SIZE_WORD[b.skill.size]}` : HINT[kind];
    const r = stage.getBoundingClientRect();
    tip.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
    tip.hidden = false;
    clearTimeout(tipTimer);
    if (ms) tipTimer = setTimeout(() => { tip.hidden = true; }, ms);
  }
  function act(obj) {
    const kind = obj && obj.userData.kind;
    if (kind === 'book') obj.userData.book.pop = 1.1;
    else if (kind === 'chair') chairSpin += 11;
    else if (kind === 'lamp') lampOn = !lampOn;
    else if (kind === 'pc') navigate('lab');
  }
  const on = {
    pointerdown(e) {
      if (e.button > 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: ys.yaw, moved: false, t: e.timeStamp, vel: 0 };
      touchedAt = performance.now();
    },
    pointermove(e) {
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) > 6) {
          if (Math.abs(dx) < Math.abs(dy)) { down = null; return; } // vertical: a scroll, not ours
          down.moved = true;
          ys.dragging = true;
          ys.vel = 0;
          canvas.setPointerCapture?.(e.pointerId);
          stage.classList.add('grabbing');
          tip.hidden = true;
        }
        if (down.moved) {
          const yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, down.yaw + dx * 0.005));
          const dt = (e.timeStamp - down.t) / 1000;
          if (dt > 0) down.vel = 0.6 * ((yaw - ys.yaw) / dt) + 0.4 * down.vel;
          ys.yaw = yaw;
          down.t = e.timeStamp;
          touchedAt = performance.now();
        }
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const obj = pick(e);
      hover = obj && obj.userData.book ? obj.userData.book : null;
      canvas.style.cursor = obj ? 'pointer' : 'grab';
      showTip(obj, e);
    },
    pointerup(e) {
      if (!down || e.pointerId !== down.id) return;
      if (down.moved) {
        ys.dragging = false;
        ys.vel = Math.max(-4, Math.min(4, down.vel));
        stage.classList.remove('grabbing');
      } else {
        const obj = pick(e);
        act(obj);
        if (e.pointerType !== 'mouse') showTip(obj, e, 1800);
      }
      down = null;
    },
    pointercancel() {
      down = null;
      ys.dragging = false;
      stage.classList.remove('grabbing');
    },
    pointerleave(e) {
      if (e.pointerType !== 'mouse') return;
      hover = null;
      tip.hidden = true;
    },
  };
  for (const k in on) canvas.addEventListener(k, on[k]);

  /* ---- the loop: only while on screen and the tab is visible ---- */
  let raf = 0, last = 0, t = 0, onscreen = true, alive = true, termKey = '';
  let iy = 0.9, iv = 0, idle = 1;
  const canGo = () => alive && onscreen && !document.hidden;
  function frame(now) {
    raf = 0;
    if (!canGo()) return;
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    t += dt;
    const beat = window.__beat || 0;

    stepYaw(ys, dt);
    idle = now - touchedAt > 4000 ? Math.min(1, idle + dt * 0.4) : Math.max(0, idle - dt * 3);
    pivot.rotation.y = BASE_YAW + ys.yaw + Math.sin(t * 0.45) * 0.07 * idle;
    [iy, iv] = spring(iy, iv, 0, dt, 70, 11);
    pivot.position.y = iy;

    for (const b of books) {
      if (b.pop > 0) b.pop -= dt;
      [b.o, b.v] = spring(b.o, b.v, b.pop > 0 ? 0.3 : b === hover ? 0.13 : 0, dt);
      b.mesh.position.x = b.x0 + b.o;
    }
    chairSpin *= Math.exp(-dt * 1.3);
    chair.rotation.y += chairSpin * dt;

    lampLight.intensity = lampOn ? LAMP * (1 + 0.9 * beat) : 0;
    bulbM.color.setHex(lampOn ? CREAM : 0x444a5c);
    screenM.color.setScalar(0.8 + 0.2 * beat);
    leaves.rotation.z = Math.sin(t * 1.3) * 0.03;

    const lines = terminalFrame(t);
    const cursor = Math.floor(t * 2.2) % 2 === 0;
    const key = lines.join('\n') + cursor;
    if (key !== termKey) {
      termKey = key;
      drawTerm(tg, 512, 320, lines, cursor);
      termTex.needsUpdate = true;
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (raf || !canGo()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const onVis = () => (canGo() ? start() : stop());
  document.addEventListener('visibilitychange', onVis);
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((es) => { onscreen = es[es.length - 1].isIntersecting; onVis(); })
    : null;
  if (io) io.observe(stage);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { fit(); if (!raf && alive) renderer.render(scene, camera); }) : null;
  if (ro) ro.observe(stage);
  else addEventListener('resize', fit);

  const onLost = (e) => { e.preventDefault(); handle.destroy(); onFail?.(); };
  canvas.addEventListener('webglcontextlost', onLost);

  stage.prepend(canvas);
  fit();
  start();

  const handle = {
    destroy() {
      if (!alive) return;
      alive = false;
      stop();
      clearTimeout(tipTimer);
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      else removeEventListener('resize', fit);
      document.removeEventListener('visibilitychange', onVis);
      for (const k in on) canvas.removeEventListener(k, on[k]);
      canvas.removeEventListener('webglcontextlost', onLost);
      scene.traverse((o) => {
        if (o.geometry && o.geometry !== UNIT) o.geometry.dispose();
        for (const m of [].concat(o.material || [])) m.dispose();
      });
      for (const tex of textures) tex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      tip.remove();
    },
  };
  return handle;
}
