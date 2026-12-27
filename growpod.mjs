/* Grow Pod 3D model for the Grow Pods section.
   Loaded on demand by main.js; three.js comes from the import map in index.html.

   The model is built in code from photos of the club's garden. Units are
   centimetres: x runs along the front, y is up, +z faces the viewer.
   Each entry in PARTS is one piece that lifts off when the garden is taken
   apart, and matches a <details data-part="..."> in index.html.

   loadGrowPod() tries a real model at assets/models/growpod-v1.glb first. A
   loaded model can be turned and clicked (name each pod's node after its crop
   guide: crop-basil, crop-kale, ...) but not taken apart. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const MODEL_URL = 'assets/models/growpod-v1.glb';

/* How far each part travels when taken apart, and when it sets off (0 first,
   1 last). The LED board also tilts to show its face. Pieces leave from the top down, so nothing passes through anything. */
const PARTS = {
  hood:  { to: [0, 31, 0],  at: 0 },
  leds:  { to: [0, 24, 0],  at: 0.12, tilt: -0.75 },
  pods:  { to: [0, 22, 0],  at: 0.3 },
  door:  { to: [0, 17.5, 0], at: 0.4 },
  deck:  { to: [0, 14, 0],  at: 0.5 },
  gauge: { to: [0, 14, 0],  at: 0.7 },
  pump:  { to: [0, 14, 0],  at: 0.75 },
  post:  { to: [0, 2, -9],  at: 0.8 },
  bowl:  { to: [0, 4, 0],   at: 1 },
  power: { to: [0, 0, -5],  at: 1 },
  base:  { to: [0, 0, 0],   at: 1 },
};

/* The six openings in the deck: [x, z, angle of the key tab], from the photos. */
const HOLES = [
  ['basil', -8.7, 3.9, 2.6], ['scallions', -8.6, -3.6, -0.6], ['parsley', -3.8, 0.2, -0.6],
  ['lettuce', 4, 0.3, 2.6], ['spinach', 8.7, 3.9, 2.6], ['kale', 8.6, -3.5, 2.6],
];

/* A click on a plant flies the camera to `view` (its angle round and down, in
   radians), shows how to grow it and plays a click. */
const CROPS = {
  kale: { name: 'Kale', view: [2.2, 1.12] },
  lettuce: { name: 'Green leaf lettuce', view: [0.05, 0.98] },
  spinach: { name: 'Spinach', view: [0.65, 1.12] },
  basil: { name: 'Basil', view: [-0.6, 1.2] },
  parsley: { name: 'Parsley', view: [0.1, 1.0] },
  scallions: { name: 'Scallions', view: [-2.2, 1.2] },
};

/* Heights */
const BASE_H = 4.4, RIM_Y = 15.2, DECK_Y = 14.9, LIGHT_Y = 27;
const LIGHT_ON = 1.5;                             // grow light strength

export async function loadGrowPod() {
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    gltf.scene.traverse(o => {
      const crop = o.name.match(/crop-[a-z]+/)?.[0];
      if (crop) o.traverse(c => { c.userData.crop = crop; });
    });
    return { root: gltf.scene, light: null, parts: null };
  } catch {
    return buildGrowPod();
  }
}

/* ── Shape helpers ────────────────────────────────────────────────────── */

/* The garden's outline seen from above: straight front and back, bowed ends,
   and (with n) the round notch in the back edge that the post stands in.
   Drawn in the XY plane, where +y is the back. */
function outline(L, D, { sag = 2, r = 0.9, n = 0, ny = 6.9 } = {}, Type = THREE.Shape) {
  const s = new Type(), h = D / 2, a = L / 2 - sag;
  const R = (h * h + sag * sag) / (2 * sag), cx = L / 2 - R;
  const th = Math.asin(h / R), d = r / R;
  s.moveTo(-a + r, -h);
  s.lineTo(a - r, -h);
  s.quadraticCurveTo(a, -h, cx + R * Math.cos(th - d), -R * Math.sin(th - d));
  s.absarc(cx, 0, R, -th + d, th - d, false);
  s.quadraticCurveTo(a, h, a - r, h);
  if (n) {
    s.lineTo(n, h);
    s.lineTo(n, ny);
    s.absarc(0, ny, n, 0, Math.PI, true);
    s.lineTo(-n, h);
  }
  s.lineTo(-a + r, h);
  s.quadraticCurveTo(-a, h, -cx - R * Math.cos(th - d), R * Math.sin(th - d));
  s.absarc(-cx, 0, R, Math.PI - th + d, Math.PI + th - d, false);
  s.quadraticCurveTo(-a, -h, -a + r, -h);
  return tidy(s, Type);
}

/* Where two curves meet, rounding can leave twin points that spike a bevel. */
function tidy(path, Type, dy = 0) {
  const pts = path.getPoints(28).filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 1e-5);
  return new Type(pts.map(p => new THREE.Vector2(p.x, p.y + dy)));
}

function rounded(w, d, r, Type = THREE.Shape) {
  const s = new Type(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/* Extrude a shape upward from y0 to y1. The bevel grows into the height, not
   the footprint, and flat facets on curves are smoothed. */
function slab(shape, y0, y1, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: y1 - y0 - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 28,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  return toCreasedNormals(g, 0.6);
}

/* Narrow a piece toward its foot, leaving the back (and its notch) upright. */
function taper(g, y0, y1, foot) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.lerp(foot, 1, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1));
    p.setX(i, p.getX(i) * k);
    if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) * (1 + k) / 2);
  }
  return toCreasedNormals(g, 0.6);
}

const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
const cable = (pts, r = 0.2) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), 90, r, 10);

/* A pod opening is a circle with two finger dips on opposite sides. */
const DIP = 0.9;
function dipped(cx, cy, r, dip) {
  return Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const R = r + dip * Math.max(0, Math.cos(2 * (a - DIP))) ** 14;
    return new THREE.Vector2(cx + R * Math.cos(a), cy + R * Math.sin(a));
  });
}

/* Skin a surface between rings of equal point counts: [[points, y], ...]. */
function loft(rings) {
  const n = rings[0][0].length, pos = [], idx = [];
  rings.forEach(([pts, y]) => pts.forEach(p => pos.push(p.x, y, -p.y)));
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = k * n, b = a + n;
    idx.push(a + i, a + j, b + i, a + j, b + j, b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* A flat printed face, drawn on a canvas. */
function printed(w, h, pxPerCm, draw) {
  const c = document.createElement('canvas');
  c.width = w * pxPerCm; c.height = h * pxPerCm;
  const g = c.getContext('2d');
  g.scale(pxPerCm, pxPerCm);
  draw(g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
}

/* ── Plants ────────────────────────────────────────────────────────────── */

/* Small deterministic random, so the plants look the same on every visit. */
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/* One leaf along +z, folded a little at the midrib. lobes > 0 cuts the edge. */
function leaf(width, lobes, droop) {
  const rows = lobes ? 12 : 7, pos = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const cut = lobes ? 0.45 + 0.55 * Math.abs(Math.sin(t * Math.PI * lobes)) : 1;
    const w = width * Math.sin(Math.PI * t ** 0.7) ** 0.65 * cut, y = 0.12 * Math.sin(Math.PI * t) - droop * t * t;
    pos.push(-w, y + w * 0.35, t, 0, y, t, w, y + w * 0.35, t);
    if (i < rows) for (const k of [0, 1]) {
      const a = i * 3 + k;
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const HERB = {
  /*           stems height lean  pairs size  leaf shape           colour  */
  basil:    { n: 7,  h: 5.4, lean: 0.5,  pairs: 5, size: 2.3,  leaf: [0.36, 0, 0.25],  hue: 0x41752a },
  parsley:  { n: 11, h: 4.6, lean: 0.75, pairs: 2, size: 1.45, leaf: [0.5, 3, 0.2],   hue: 0x35682a },
};

/* Leafy greens: broad leaves straight from the base. stalk is the bare share
   of the leaf, open how far the oldest leaves lean out, pale how
   far from the stem the light base reaches. */
const GREEN = {
  kale:    { n: 12, size: 5.8, open: 0.8,  stalk: 0.26, width: 0.25, ruffle: 0.075, waves: 5, droop: 0.35, pale: 1.6, hue: 0x44704a },
  lettuce: { n: 18, size: 4.5, open: 0.95, stalk: 0.04, width: 0.4,  ruffle: 0.07,  waves: 4, droop: 0.25, pale: 2,   hue: 0x74aa36 },
  spinach: { n: 13, size: 4.6, open: 1.05, stalk: 0.42, width: 0.2,  ruffle: 0,     waves: 0, droop: 0.25, pale: 0.9, hue: 0x2f6b2b },
};

/* One broad leaf along +z: a stalk, then a blade whose edge can ripple. */
function broadLeaf({ stalk, width, ruffle, waves, droop }) {
  const rows = waves ? waves * 6 : 14, cols = 10, pos = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, s = Math.max(0, (t - stalk) / (1 - stalk));
    const w = Math.max(0.025 * (1 - s), width * Math.sin(Math.PI * s ** 0.8) ** 0.6);
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const wave = ruffle * u ** 4 * Math.min(1, w / width) * Math.sin(s * waves * Math.PI * 2 + (u > 0 ? 1.3 : 0));
      pos.push(u * w, w * u * u * 0.4 + wave - droop * t * t, t);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* One merged, vertex-coloured geometry per plant. */
function plantGeometry(kind, seed) {
  const rand = rng(seed), out = [], col = new THREE.Color();
  const base = new THREE.Color(0xe4ebcb), mix = new THREE.Color();
  const add = (g, hex, light, pale = 0) => {        // pale: how far from the stem the light base reaches
    g.deleteAttribute('uv');
    col.set(hex).offsetHSL((rand() - 0.5) * 0.02, 0, light);
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mix.copy(col).lerp(base, pale && Math.max(0, 1 - Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) / pale)).toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    out.push(g);
  };
  const curve = (a, lean, h, foot) => {
    const s = Math.sin(a), c = Math.cos(a), x = h * lean;
    return new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(s * foot, 0, c * foot),
      new THREE.Vector3(s * (foot + x * 0.25), h * 0.6, c * (foot + x * 0.25)),
      new THREE.Vector3(s * (foot + x), h, c * (foot + x)));
  };

  if (kind === 'scallions') {
    for (let i = 0; i < 16; i++) {
      const path = curve(rand() * 6.28, 0.05 + rand() * 0.35, 6 + rand() * 2.4, rand() * 0.6);
      const g = new THREE.TubeGeometry(path, 12, 0.17, 7);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let k = 0; k < p.count; k++) {          // pinch each stalk to a tip
        const t = uv.getX(k), m = path.getPoint(t), s = 1 - t ** 4 * 0.95;
        p.setXYZ(k, m.x + (p.getX(k) - m.x) * s, p.getY(k), m.z + (p.getZ(k) - m.z) * s);
      }
      add(g, 0x4a8236, (rand() - 0.5) * 0.08, 2);
    }
    return mergeGeometries(out);
  }

  if (GREEN[kind]) {                               // a rosette, youngest leaves in the middle
    const k = GREEN[kind], blade = broadLeaf(k);
    for (let i = 0; i < k.n; i++) {
      const age = (i + 1) / k.n, size = k.size * (0.5 + 0.5 * age) * (0.9 + rand() * 0.2);
      const g = blade.clone();
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.1, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.4 + k.open * age + (rand() - 0.5) * 0.15, i * 2.4, 0, 'YXZ')),
        new THREE.Vector3(size, size, size)));
      add(g, k.hue, 0.05 - age * 0.05 + (rand() - 0.5) * 0.04, k.pale);
    }
    return mergeGeometries(out);
  }

  const k = HERB[kind], blade = leaf(...k.leaf), up = new THREE.Vector3();
  for (let s = 0; s < k.n; s++) {
    const a = (s / k.n) * Math.PI * 2 + rand() * 0.6, inner = s % 3 === 0 ? 0.35 : 1;
    const path = curve(a, k.lean * inner * (0.7 + rand() * 0.5), k.h * (0.75 + rand() * 0.4), 0.25);
    add(new THREE.TubeGeometry(path, 6, 0.07, 5), k.hue, 0.06);
    for (let i = 0; i < k.pairs; i++) {
      const t = 0.35 + 0.65 * ((i + 1) / k.pairs), top = i === k.pairs - 1;
      path.getPoint(t, up);
      for (let j = 0; j < (top ? 4 : 2); j++) {    // pairs turn a quarter each step
        const yaw = a + i * 1.57 + j * (top ? 1.57 : 3.14) + (rand() - 0.5) * 0.5;
        const size = k.size * (top ? 0.75 : 1.05 - t * 0.25) * (0.85 + rand() * 0.3);
        const g = blade.clone();
        g.applyMatrix4(new THREE.Matrix4().compose(up,
          new THREE.Quaternion().setFromEuler(new THREE.Euler((top ? -0.4 : -0.2) - rand() * 0.25, yaw, 0, 'YXZ')),
          new THREE.Vector3(size, size, size)));
        add(g, k.hue, (rand() - 0.5) * 0.07 + (top ? 0.05 : 0));
      }
    }
  }
  return mergeGeometries(out);
}

/* ── The code-built model ─────────────────────────────────────────────── */

function buildGrowPod() {
  const std = (color, roughness, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  const white = std(0xe9e7de, 0.42), warm = std(0xdad6c9, 0.5), dark = std(0x3b464b, 0.5);
  const inside = std(0x2a3236, 0.6), black = std(0x17191a, 0.45), steel = std(0xb9bcbd, 0.3, { metalness: 0.9 });
  const seam = std(0x9d998c, 0.8), rubber = std(0x101112, 0.8);

  const root = new THREE.Group(), parts = {};
  for (const name in PARTS) {
    parts[name] = new THREE.Group();
    parts[name].userData.part = name;
    root.add(parts[name]);
  }
  const add = (part, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    (parts[part] ?? part).add(m);
    return m;
  };
  const cyl = (r, h, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 32);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const screw = (part, x, y, z) => {
    add(part, cyl(0.24, 0.1), steel, x, y, z);
    add(part, box(0.3, 0.02, 0.06), black, x, y + 0.055, z);
    add(part, box(0.06, 0.02, 0.3), black, x, y + 0.055, z);
  };

  /* Base: a white tray with the post socket, buttons and ports */
  const L = 27.6, D = 15.4, POST_Z = -6.1;
  const rim = outline(L, D);
  rim.holes.push(outline(L - 2.4, D - 2.4, { n: 2.5 }, THREE.Path));
  add('base', taper(slab(outline(L, D), 0.3, 3.5, 0.3), 0.3, BASE_H, 0.955), white);
  add('base', slab(rim, 3.2, BASE_H, 0.12), white);
  for (const x of [-9, 9]) for (const z of [-4.5, 4.5]) add('base', cyl(0.9, 0.35), rubber, x, 0.175, z);
  for (const x of [-7, 7]) add('base', cyl(0.28, 0.02), seam, x, 3.51, 1);
  const label = printed(9.4, 3, 60, g => {
    g.fillStyle = '#b9d3dc'; g.fillRect(0, 0, 9.4, 3);
    g.fillStyle = '#31454d';
    for (let c = 0; c < 2; c++) for (let i = 0; i < 6; i++) {
      const head = i % 3 === 0;
      g.fillRect(0.35 + c * 5, 0.35 + i * 0.42, head ? 2 : 3.9 - (i % 2) * 0.7, head ? 0.16 : 0.08);
    }
  });
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 3.52, 2.6);
  parts.base.add(label);

  const FRONT = 7.62;                              // the front face at button height
  const plate = add('base', slab(rounded(8.8, 2, 0.98), 0, 0.12, 0.05), std(0xc9cac6, 0.35, { metalness: 0.25 }), 0, 2.35, FRONT - 0.06);
  plate.rotation.x = Math.PI / 2;
  const icons = printed(8.8, 2, 110, g => {
    g.textAlign = 'center';
    g.font = '500 0.25px "DM Sans", sans-serif';
    [['Add plant food', 1.7, '#12a150'], ['Add water', 4.4, '#1f6fe0'], ['Light on/off', 7.1, '#77796f']].forEach(([text, x, color]) => {
      g.strokeStyle = g.fillStyle = color;
      g.lineWidth = 0.07;
      g.beginPath(); g.arc(x, 0.82, 0.55, 0, 7); g.stroke();
      g.fillStyle = '#4a4c48';
      g.fillText(text, x, 1.75);
    });
    g.fillStyle = '#12a150';                       // leaf
    g.beginPath(); g.moveTo(1.42, 1.1); g.quadraticCurveTo(1.3, 0.55, 2, 0.52); g.quadraticCurveTo(2.05, 1.15, 1.42, 1.1); g.fill();
    g.fillStyle = '#1f6fe0';                       // drop
    g.beginPath(); g.moveTo(4.4, 0.45); g.quadraticCurveTo(4.9, 1.15, 4.4, 1.15); g.quadraticCurveTo(3.9, 1.15, 4.4, 0.45); g.fill();
    g.strokeStyle = g.fillStyle = '#77796f';       // sun
    g.beginPath(); g.arc(7.1, 0.82, 0.15, 0, 7); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(7.1 + c * 0.23, 0.82 + s * 0.23); g.lineTo(7.1 + c * 0.38, 0.82 + s * 0.38); g.stroke();
    }
  });
  icons.position.set(0, 2.35, FRONT + 0.07);
  parts.base.add(icons);
  /* The sun button on the model works the light, like the real one. */
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  sun.position.set(2.7, 2.53, FRONT + 0.1);
  sun.userData.light = true;
  parts.base.add(sun);

  const BACK = -D / 2;
  for (const [x, text] of [[-2.9, 'Pump'], [3.6, 'Power']]) {
    add('base', box(1.1, 0.9, 0.1), inside, x, 1.7, BACK + 0.01);
    const t = printed(2, 0.6, 90, g => { g.fillStyle = '#4a4c48'; g.textAlign = 'center'; g.font = '500 0.42px "DM Sans", sans-serif'; g.fillText(text, 1, 0.42); });
    t.rotation.y = Math.PI;
    t.position.set(x, 2.65, BACK - 0.02);
    parts.base.add(t);
  }

  /* Bowl: the dark tank, its foot in the tray, and the water in it */
  const N = 2.4, wall = outline(L, D, { n: N });
  const hollow = { n: N + 0.35 };
  wall.holes.push(outline(L - 0.7, D - 0.7, hollow, THREE.Path));
  const y0 = BASE_H + 0.03;
  add('bowl', taper(slab(wall, y0, RIM_Y, 0.1), y0, RIM_Y, 0.955), dark);
  add('bowl', taper(slab(outline(L - 0.4, D - 0.4, { n: N + 0.1 }), y0, y0 + 0.4), y0, RIM_Y, 0.955), inside);
  add('bowl', slab(outline(L - 3.4, D - 3, { n: N + 0.4 }), 3.55, y0 + 0.1, 0.1), dark);
  /* the raised island the pump screws to */
  add('bowl', slab(outline(16, 6, { sag: 0.8, r: 0.4 }), y0 + 0.3, y0 + 0.75, 0.1), inside, 0, 0, 1);
  const waterMat = std(0x3f97c9, 0.08, { transparent: true, opacity: 0.55, depthWrite: false });
  const water = add('bowl', taper(slab(outline(L - 0.8, D - 0.8, { n: N + 0.4 }), y0 + 0.45, 12.2), y0, RIM_Y, 0.955), waterMat);
  water.castShadow = false;
  water.renderOrder = 1;

  /* Pump: housing with two screw tabs, trumpet spout, cable and plug */
  const py = y0 + 0.75;
  add('pump', slab(rounded(4.2, 4.4, 0.2), py, py + 1.5, 0.1), white, -0.4, 0, 0.6);
  add('pump', slab(rounded(4.3, 0.5, 0.1), py, py + 1.65, 0.06), warm, -0.4, 0, 2.6);
  for (const [x, z] of [[-2.7, 2.1], [1.9, -1]]) {
    add('pump', slab(rounded(1.3, 0.9, 0.44), py, py + 0.3, 0.05), white, x, 0, z);
    screw('pump', x + Math.sign(x) * 0.12, py + 0.33, z);
  }
  for (let i = 0; i < 6; i++) add('pump', box(0.3, 0.8, 0.05), seam, -1.65 + i * 0.5, py + 0.8, 2.86); // intake slots
  add('pump', lathe([[0.8, 0], [0.8, 0.5], [0.55, 0.7], [0.5, 3.6], [0.62, 4.4], [0.95, 5], [0.88, 5.02], [0.5, 4.4], [0.36, 3.6], [0.36, 0.5]]), white, -1.3, py + 1.45, 0.9);
  const cx = -2.95;
  add('pump', cable([[-2.4, py + 0.7, -0.4], [-3.4, py + 0.6, -1.6], [-3.7, py + 1.5, -4.2], [-3.2, 10, -6.7], [cx, 15, -7.1],
    [cx, 15.95, -7.7], [cx, 14.8, -8.7], [cx + 0.2, 10, -9.6], [cx, 4.5, -9.4], [cx, 1.9, -9], [cx, 1.7, -8.6]]), black);
  add('pump', box(0.9, 0.7, 1.2), black, cx, 1.7, -8.25);
  add('pump', cyl(0.3, 0.6), rubber, cx, 1.9, -8.95);

  /* Fill gauge: the white tube that stands under the feed door */
  const gy = y0 + 0.4;
  add('gauge', lathe([[0.62, 0], [0.8, 0], [0.8, 7.7], [0.72, 7.8], [0.14, 7.8], [0.14, 7.2]]), white, -0.3, gy, 4.9);
  for (const a of [0.5, 2.6, 4.7]) add('gauge', box(0.4, 0.9, 0.16), inside, -0.3 + Math.sin(a) * 0.75, gy + 0.45, 4.9 + Math.cos(a) * 0.75).rotation.y = a;
  const fill = printed(1.5, 1.5, 200, g => {
    g.fillStyle = '#6b6a60'; g.font = '700 0.27px "DM Sans", sans-serif'; g.textAlign = 'center';
    g.translate(0.75, 0.75);
    [...'FILL TO HERE '].forEach(ch => { g.fillText(ch, 0, -0.42); g.rotate((Math.PI * 2) / 13); });
    g.fillStyle = '#1a1c1d'; g.beginPath(); g.arc(0, 0, 0.14, 0, 7); g.fill();
  });
  fill.rotation.x = -Math.PI / 2;
  fill.position.set(-0.3, gy + 7.82, 4.9);
  parts.gauge.add(fill);

  /* Deck: six dipped openings, the feed-door opening, a cord cut-out */
  const deckShape = outline(L - 0.8, D - 0.8, { n: N + 0.42 });
  const hex = (g, Type) => {                       // the feed door, wide side to the front
    const p = [[-4.9, -6.7], [4.9, -6.7], [4.9, -5.6], [3.3, -3], [-3.3, -3], [-4.9, -5.6]];
    const s = new Type(), v = p.map(([x, y]) => new THREE.Vector2(x - Math.sign(x) * g, y + (y < -6 ? g : y > -4 ? -g : 0)));
    v.forEach((c, i) => {                          // rounded corners
      const a = v[(i + 5) % 6].clone().sub(c).setLength(0.5).add(c), b = v[(i + 1) % 6].clone().sub(c).setLength(0.5).add(c);
      if (i) s.lineTo(a.x, a.y); else s.moveTo(a.x, a.y);
      s.quadraticCurveTo(c.x, c.y, b.x, b.y);
    });
    s.closePath();
    return s;
  };
  deckShape.holes.push(hex(0, THREE.Path));
  for (const [, x, z] of HOLES) deckShape.holes.push(new THREE.Path(dipped(x, -z, 1.98, 0.3)));
  add('deck', slab(deckShape, DECK_Y - 0.4, DECK_Y, 0.06), white);
  const lip = outline(L - 0.8, D - 0.8, { n: N + 0.42 });   // raised edge all round
  lip.holes.push(outline(L - 1.5, D - 1.5, { n: N + 0.77 }, THREE.Path));
  add('deck', slab(lip, DECK_Y - 0.1, DECK_Y + 0.14, 0.06), white);
  const open = std(0xe6e2d4, 0.5, { side: THREE.DoubleSide });
  for (const [, x, z, key] of HOLES) {
    const ring = (r, dip = 0) => dipped(x, -z, r, dip);
    add('deck', loft([[ring(2, 0.3), DECK_Y - 0.03], [ring(1.86, 0.2), DECK_Y - 0.35], [ring(1.72), DECK_Y - 0.6], [ring(1.68), DECK_Y - 1.7]]), open);
    add('deck', box(0.55, 0.9, 0.3), white, x + Math.cos(key) * 1.62, DECK_Y - 1.2, z + Math.sin(key) * 1.62).rotation.y = Math.PI / 2 - key;
  }
  add('deck', lathe([[0.42, 0], [0.4, 0.12], [0.24, 0.12], [0.24, 0]]), white, -5.6, DECK_Y, -5.9);
  add('deck', cyl(0.24, 0.02), black, -5.6, DECK_Y + 0.012, -5.9);
  add('deck', new THREE.SphereGeometry(0.48, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), white, 5.7, DECK_Y, -5.9);

  /* Feed door: a lift-out lid with a two-finger grip */
  const lid = hex(0.07, THREE.Shape);
  const grip = side => {                           // half a capsule either side of the bar
    const p = new THREE.Path();
    p.moveTo(side * 0.18, -5.95);
    p.lineTo(side * 1.15, -5.95);
    p.absarc(side * 1.15, -4.85, 1.1, -Math.PI / 2, Math.PI / 2, side < 0);
    p.lineTo(side * 0.18, -3.75);
    p.closePath();
    return p;
  };
  lid.holes.push(grip(1), grip(-1));
  add('door', slab(lid, DECK_Y - 0.35, DECK_Y + 0.02, 0.05), white);
  const well = rounded(4.7, 2.4, 1.19);
  well.holes.push(rounded(4.5, 2.2, 1.09, THREE.Path));
  add('door', slab(well, DECK_Y - 1, DECK_Y - 0.1), warm, 0, 0, 4.85);
  add('door', slab(rounded(4.7, 2.4, 1.19), DECK_Y - 1.1, DECK_Y - 0.95), warm, 0, 0, 4.85);
  add('door', box(0.3, 0.8, 2.3), white, 0, DECK_Y - 0.5, 4.85);
  add('door', cyl(0.42, 0.9), white, 0, DECK_Y - 0.44, 4.85);

  /* Pods: ribbed basket, growing sponge, paper collar and a plant */
  const sponge = std(0x4a3522, 1), paper = std(0xf6f3ea, 0.9);
  const leafMat = std(0xffffff, 0.62, { vertexColors: true, side: THREE.DoubleSide });
  const basket = mergeGeometries([
    lathe([[1.62, 0], [1.9, 0], [1.92, 0.1], [1.62, 0.12], [1.55, 0], [1.5, -0.9], [1.6, -0.9], [1.62, 0]]),
    ...[-2.4, -3.8, -5.2].map((y, i) => new THREE.TorusGeometry(1.36 - i * 0.13, 0.08, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0)),
    ...Array.from({ length: 10 }, (_, i) => box(0.24, 4.5, 0.12).translate(0, -2.25, 0).rotateX(0.105).translate(0, -0.8, 1.55).rotateY((i * Math.PI) / 5)),
  ]);
  HOLES.forEach(([kind, x, z], i) => {
    const pod = new THREE.Group();
    pod.position.set(x, DECK_Y + 0.02, z);
    add(pod, basket, white);
    add(pod, cyl(1.42, 4.9, 1.05), sponge, 0, -2.65, 0);
    add(pod, lathe([[0.75, 0.02], [1.58, 0.02], [1.58, 0.06], [0.75, 0.06], [0.75, 0.02]]), paper);
    const plant = add(pod, plantGeometry(kind, 101 + i * 37), leafMat, 0, -0.15, 0);
    plant.userData.crop = `crop-${kind}`;
    parts.pods.add(pod);
  });

  /* Post: round to the front, flat to the back, with a telescoping top */
  const dee = (r, back) => {
    const s = new THREE.Shape();
    s.moveTo(r, back); s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, true);
    s.lineTo(-r, back); s.closePath();
    return s;
  };
  const LOWER = 23.4;
  add('post', slab(dee(1.72, 1.45), 3.5, LOWER - 1.35, 0.06), white, 0, 0, POST_Z);
  add('post', slab(dee(1.72, 1.45), LOWER - 1.33, LOWER, 0.12), white, 0, 0, POST_Z);
  add('post', slab(dee(1.45, 1.15), LOWER - 0.5, LIGHT_Y - 1.5), warm, 0, 0, POST_Z);
  add('post', slab(dee(1.62, 1.3), LIGHT_Y - 1.9, LIGHT_Y - 0.55, 0.12), white, 0, 0, POST_Z);
  add('post', box(1.9, 0.75, 0.25), warm, 0, LOWER - 0.72, POST_Z - 1.5);          // height release
  for (const s of [-1, 1]) add('post', box(0.02, 13, 0.05), seam, s * 1.725, 13.5, POST_Z - 0.6);
  const pin = add('post', cyl(0.42, 0.14), warm, 0, LIGHT_Y - 1.2, POST_Z - 1.33);
  pin.rotation.x = Math.PI / 2;
  add('post', new THREE.TorusGeometry(0.42, 0.045, 8, 32), seam, 0, LIGHT_Y - 1.2, POST_Z - 1.41);

  /* Light: LED board under a dark hood */
  const HL = 28.4, HD = 15.8, hy = LIGHT_Y;
  const shell = outline(HL, HD, { r: 1.3 });
  shell.holes.push(outline(HL - 0.8, HD - 0.8, { r: 1.1 }, THREE.Path));
  add('hood', slab(shell, hy, hy + 1.3, 0.1), dark);
  add('hood', slab(outline(HL - 0.06, HD - 0.06, { r: 1.3 }), hy + 0.7, hy + 1.8, 0.42), dark);
  add('hood', box(3.4, 0.7, 2.2), warm, 0, hy - 0.2, POST_Z);                      // bracket on the post
  add('hood', box(1.5, 0.35, 0.5), white, 0, hy - 0.3, POST_Z + 1.25);
  const board = outline(HL - 1, HD - 1, { r: 1 });
  board.holes.push(tidy(rounded(3.7, 2.3, 0.2), THREE.Path, -POST_Z));
  const boardMat = std(0xd9dad6, 0.5, { emissive: 0xfff1d6 });
  add('leds', slab(board, hy + 0.35, hy + 0.55), boardMat);
  for (const x of [-11.5, 11.5]) for (const z of [-5, 5]) add('leds', cyl(0.22, 0.06), steel, x, hy + 0.33, z);

  const spots = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 12; c++) {
    const x = -11.6 + c * 2.11 + (r % 2 ? 0.5 : -0.5), z = -5.9 + r * 1.97;
    if (Math.abs(x) < 2.4 && z < -4) continue;     // the post bracket sits here
    const red = (c === 3 || c === 8) && (r === 2 || r === 3 || r === 4), blue = (c === 2 || c === 9) && r === 3;
    spots.push([x, z, red ? 0xff3524 : blue ? 0x4b5bff : 0xfffaf0]);
  }
  const ledMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const leds = new THREE.InstancedMesh(cyl(0.2, 0.1), ledMat, spots.length);
  spots.forEach(([x, z, color], i) => {
    leds.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, hy + 0.3, z));
    leds.setColorAt(i, new THREE.Color(color));
  });
  parts.leds.add(leds);

  /* The grow light itself: a wash on whatever is below the board */
  const spot = new THREE.SpotLight(0xfff0d2, LIGHT_ON, 0, 1.25, 0.9, 0);
  spot.position.set(0, hy, 0);
  spot.target.position.set(0, 0, 0);
  parts.hood.add(spot, spot.target);

  /* Power: plug in the back of the base, cord, wall adapter */
  const plug = add('power', cyl(0.36, 1.1), black, 3.6, 1.7, BACK - 0.55);
  plug.rotation.x = Math.PI / 2;
  add('power', cable([[3.6, 1.7, BACK - 0.9], [4.1, 1.5, BACK - 1.6], [5.6, 0.4, BACK - 2.1], [8, 0.2, BACK - 2.6], [10.5, 0.2, BACK - 4.2], [9.2, 0.2, BACK - 6.2], [6, 0.25, BACK - 6.2], [4, 1, BACK - 6.4], [2.7, 1.2, BACK - 6.4]], 0.17), black);
  add('power', slab(rounded(5, 3.6, 0.5), 0, 2.6, 0.25), black, 0.2, 0, BACK - 6.4);
  for (const z of [-0.6, 0.6]) add('power', box(1.6, 0.65, 0.14), steel, -3, 1.3, BACK - 6.4 + z);

  const light = on => {
    spot.intensity = on ? LIGHT_ON : 0;
    ledMat.color.set(on ? 0xffffff : 0x8c8a80);
    boardMat.emissiveIntensity = on ? 0.4 : 0;
  };
  light(true);
  return { root, light, parts };
}

/* A soft round shadow under the base. */
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, 'rgba(60,45,25,.5)');
  grad.addColorStop(0.6, 'rgba(60,45,25,.16)');
  grad.addColorStop(1, 'rgba(60,45,25,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(37, 24),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  return mesh;
}

/* ── Mount into the Grow Pods figure ──────────────────────────────────── */

export async function mountGrowPod(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xfff6e8, 1.25);
  key.position.set(-28, 75, 48);
  key.target.position.set(0, 20, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.06;
  Object.assign(key.shadow.camera, { left: -36, right: 36, top: 40, bottom: -40, near: 10, far: 160 });
  scene.add(key, key.target);

  const { root, light, parts } = await loadGrowPod();
  scene.add(root, contactShadow());

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 500);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label',
    'Interactive 3D Grow Pod with six crops: kale, green leaf lettuce, spinach, basil, parsley and scallions. '
    + 'Drag or use the arrow keys to turn it. Press Enter to visit each plant and read how to grow it, and Escape to go back.');
  stage.prepend(canvas);

  /* Whole garden in view: [height to look at, distance], together and apart.
     The camera backs off faster than the parts rise, so they stay in frame. */
  const TOGETHER = [13.5, 88], APART = [29.5, 152], ANGLE = [0.55, 1.2];
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, TOGETHER[0], 0);
  camera.position.setFromSphericalCoords(TOGETHER[1], ANGLE[1], ANGLE[0]).add(controls.target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 20;
  controls.maxDistance = 190;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = 1.95;      // low enough to look up at the LEDs
  canvas.style.touchAction = 'pan-y'; // OrbitControls blocks page scrolling on phones otherwise

  /* Render on demand: only while something is moving. */
  let queued = false, last = 0, amount = 0, goal = 0, flight = null, crop = null;
  const ease = t => t * t * (3 - 2 * t);
  const step = dt => {
    const view = i => THREE.MathUtils.lerp(TOGETHER[i], APART[i], ease(Math.min(1, amount * 1.6)));
    const offset = camera.position.clone().sub(controls.target).divideScalar(view(1));
    amount = goal > amount ? Math.min(goal, amount + dt / 1.8) : Math.max(goal, amount - dt / 1.8);
    for (const name in parts) {
      const { to, at, tilt = 0 } = PARTS[name];
      const k = ease(THREE.MathUtils.clamp(amount * 1.6 - at * 0.6, 0, 1));
      const part = parts[name], a = tilt * ease(THREE.MathUtils.clamp(k * 2 - 1, 0, 1)); // tilt once clear of the hood
      part.rotation.x = a;
      part.position.set(to[0] * k, to[1] * k + LIGHT_Y * (1 - Math.cos(a)), to[2] * k - LIGHT_Y * Math.sin(a));
    }
    if (flight || crop) return;       // the close-up has the camera
    controls.target.y = view(0);
    camera.position.copy(controls.target).add(offset.multiplyScalar(view(1))); // keeps the visitor's own angle and zoom
  };
  /* Orbit round the garden, not through it. Takes a little longer than the
     parts do, so they have settled when it lands. */
  const flyTo = (target, [theta, phi], radius) => {
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const turn = THREE.MathUtils.euclideanModulo(theta - from.theta + Math.PI, Math.PI * 2) - Math.PI;
    flight = { t: 0, from, start: controls.target.clone(), target, turn, phi, radius };
    controls.enabled = false;
    requestRender();
  };
  const fly = dt => {
    const f = flight, k = ease(f.t = Math.min(1, f.t + dt / 1.9)), { lerp } = THREE.MathUtils;
    controls.target.lerpVectors(f.start, f.target, k);
    camera.position.setFromSphericalCoords(lerp(f.from.radius, f.radius, k), lerp(f.from.phi, f.phi, k), f.from.theta + f.turn * k)
      .add(controls.target);
    if (f.t === 1) { flight = null; controls.enabled = true; }
  };
  const render = now => {
    queued = false;
    const dt = Math.min((now - last) / 1000, 0.05);
    if (parts && amount !== goal) {
      step(dt);
      requestRender();
    }
    if (flight) {
      fly(dt);
      requestRender();
    }
    last = now;
    controls.update();                // emits 'change' while damping settles
    renderer.render(scene, camera);
  };
  const requestRender = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(render);
  };
  controls.addEventListener('change', requestRender);

  const resize = () => {
    const w = Math.round(stage.clientWidth), h = Math.round(canvas.clientHeight);
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    requestRender();
  };
  new ResizeObserver(resize).observe(stage);

  canvas.addEventListener('keydown', ev => {
    const turn = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[ev.key];
    if (!turn) return;
    ev.preventDefault();
    if (flight) return;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    s.theta += turn[0];
    s.phi = THREE.MathUtils.clamp(s.phi + turn[1], controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.setFromSpherical(s).add(controls.target);
    requestRender();
  });

  /* Light switch */
  const toggle = stage.querySelector('#growPodLight');
  if (light) {
    toggle.addEventListener('click', () => {
      const on = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', on);
      toggle.textContent = on ? 'Light on' : 'Light off';
      light(on);
      requestRender();
    });
  } else {
    toggle.hidden = true;             // a loaded model may have no light to switch
  }

  /* Take apart, and the parts list: opening a part fades the others */
  const partsList = document.querySelector('.growpod-parts');
  const details = [...partsList.querySelectorAll('details')];
  partsList.addEventListener('toggle', () => { if (!partsList.open) details.forEach(d => { d.open = false; }); });
  const apart = stage.querySelector('#growPodApart');
  const setApart = to => {
    goal = to;
    apart.setAttribute('aria-pressed', Boolean(goal));
    apart.textContent = goal ? 'Put it together' : 'Take it apart';
    requestRender();
  };

  /* Plant close-ups */
  const plants = {};
  root.traverse(o => {
    const id = o.userData.crop?.replace('crop-', '');
    if (id in CROPS) plants[id] ??= o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.1, 0));
  });
  const card = stage.querySelector('.growpod-card'), sound = stage.querySelector('#growPodSound');

  /* One dry "chuh", made in code so there is no file to load: a burst of noise
     that starts at once and fades fast. Only the highs are filtered out, since
     losing the lows too sounds hollow. Raise `frequency` for a brighter sound. */
  let audio = null, click = null, filter = null;
  const playClick = () => {
    if (sound.getAttribute('aria-pressed') !== 'true') return;
    if (!audio) {
      audio = new AudioContext();
      const rate = audio.sampleRate;
      click = audio.createBuffer(1, Math.ceil(rate * 0.045), rate);
      const wave = click.getChannelData(0);
      for (let i = 0; i < wave.length; i++) {
        wave[i] = 1.6 * (Math.random() * 2 - 1) * Math.exp(-i / rate / 0.009) * (1 - i / wave.length);
      }
      filter = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 900, Q: -3 });
      filter.connect(audio.destination);
    }
    const source = audio.createBufferSource();
    source.buffer = click;
    source.connect(filter);
    source.start();
  };

  /* The instructions live in crops/index.html only; copy them from there. */
  const guide = card.querySelector('.growpod-guide');
  let guides = null;
  const showGuide = async id => {
    guide.textContent = 'Loading…';
    try {
      guides ??= fetch('crops/').then(res => {
        if (!res.ok) throw new Error(`crops/ returned ${res.status}`);
        return res.text();
      }).then(html => new DOMParser().parseFromString(html, 'text/html'));
      const article = (await guides).getElementById(`crop-${id}`);
      if (crop !== id) return;        // another plant was opened meanwhile
      const steps = [...article.querySelectorAll('.crop-block')].map((block, i) => {
        const d = document.createElement('details'), summary = document.createElement('summary');
        d.name = 'growpod-step';
        d.open = i === 0;
        summary.textContent = block.querySelector('h3').textContent;
        d.append(summary, block.querySelector('ol, ul').cloneNode(true));
        return d;
      });
      guide.replaceChildren(article.querySelector('.crop-facts').cloneNode(true), ...steps);
      card.scrollTop = 0;
    } catch (err) {
      guides = null;                  // try again next time
      console.error(`growpod guide: ${err.message}`);
      if (crop === id) guide.textContent = 'The instructions didn’t load. Check your connection and pick the plant again.';
    }
  };
  const openCrop = id => {
    const { name, view } = CROPS[id];
    crop = id;
    card.hidden = false;
    card.querySelector('h3').textContent = name;
    showGuide(id);
    details.forEach(d => { d.open = false; });
    setApart(0);
    /* On wide screens the card covers the lower half, so aim below the plant. */
    const wide = matchMedia('(min-width: 901px)').matches, below = wide ? 3.6 : 0;
    flyTo(plants[id].clone().setY(plants[id].y - below), view, wide ? 48 : 36);
    canvas.scrollIntoView({ block: wide ? 'nearest' : 'start' }); // on phones the card sits under the model
    playClick();
  };
  const goHome = () => {
    crop = null;
    card.hidden = true;
    const [y, distance] = goal ? APART : TOGETHER;
    flyTo(new THREE.Vector3(0, y, 0), ANGLE, distance);
  };
  document.querySelectorAll('.growpod-crops li').forEach(li => {
    if (!plants[li.dataset.crop]) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...li.childNodes); // moved, not copied, so lang.js can still switch its language
    button.addEventListener('click', () => openCrop(li.dataset.crop));
    li.replaceChildren(button);
  });
  card.querySelector('button').addEventListener('click', () => {
    goHome();
    canvas.focus({ preventScroll: true });
  });
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', on);
    sound.textContent = on ? 'Sound on' : 'Sound off';
  });
  stage.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && crop) {
      goHome();
      canvas.focus({ preventScroll: true });
    } else if (ev.key === 'Enter' && ev.target === canvas) {
      const ids = Object.keys(CROPS).filter(id => plants[id]);
      if (ids.length) openCrop(ids[(ids.indexOf(crop) + 1) % ids.length]);
    }
  });
  details.forEach(d => d.addEventListener('toggle', () => { if (d.open && crop) goHome(); }));

  if (parts) {
    apart.hidden = false;
    apart.addEventListener('click', () => {
      setApart(goal ? 0 : 1);
      if (crop || flight) goHome();
    });

    const ghost = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, transparent: true, opacity: 0.17, depthWrite: false });
    const meshes = [];
    for (const name in parts) parts[name].traverse(o => { if (o.isMesh) meshes.push([o, name, o.material]); });
    const showPart = () => {
      const chosen = details.find(d => d.open)?.dataset.part;
      for (const [mesh, name, material] of meshes) {
        const faded = Boolean(chosen) && name !== chosen;
        mesh.material = faded && !mesh.userData.light ? ghost : material;
      }
      requestRender();
    };
    details.forEach(d => d.addEventListener('toggle', showPart));
    showPart();
  }
  stage.querySelector('.growpod-controls').hidden = false;

  /* A click (not a drag) on a plant opens its close-up; on a part, its entry */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hitAt = ev => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const chosen = details.find(d => d.open)?.dataset.part;
    const hits = ray.intersectObject(root, true).map(({ object }) => {
      let o = object;
      while (o && !o.userData.part) o = o.parent;
      return { ...object.userData, part: o?.userData.part };
    });
    return hits.find(h => chosen && h.part === chosen) ?? hits[0]; // see-through parts don't block the chosen one
  };
  let down = null;
  canvas.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerup', ev => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    const hit = hitAt(ev);
    if (hit?.light) return toggle.click();
    if (hit?.crop) return openCrop(hit.crop.replace('crop-', ''));
    const entry = details.find(d => d.dataset.part === hit?.part);
    if (entry) {
      partsList.open = true;
      entry.open = !entry.open;
    }
    else details.forEach(d => { d.open = false; });
  });
  canvas.addEventListener('pointermove', ev => {
    if (!ev.buttons) canvas.style.cursor = hitAt(ev) ? 'pointer' : '';
  });

  stage.classList.add('is-live');
  resize();
  render(performance.now());
  return { renderer, scene, camera, render };
}
