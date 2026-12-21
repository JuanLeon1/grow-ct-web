/* Grow Pod 3D model for the Grow Pods section.
   Loaded on demand by main.js; three.js comes from the import map in index.html.

   loadGrowPod() tries a real model at assets/models/growpod-v1.glb first and
   falls back to the model built in code below. To swap in a real model, add
   that file: name each pod's node after its crop guide (crop-basil,
   crop-chives, ...) to keep click-to-guide working. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODEL_URL = 'assets/models/growpod-v1.glb';
const GREEN = 0x2d5016;
/* Front row left to right, then back row. */
const HERBS = ['basil', 'chives', 'parsley', 'cilantro', 'thyme', 'oregano'];
const POD_LAYOUT = [...HERBS, ...[...HERBS].reverse()];

export async function loadGrowPod() {
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    gltf.scene.traverse(o => {
      const crop = o.name.match(/crop-[a-z]+/)?.[0];
      if (crop) o.traverse(c => { c.userData.crop = crop; });
    });
    return { root: gltf.scene, light: null };
  } catch {
    return buildGrowPod();
  }
}

/* ── The code-built model ─────────────────────────────────────────────── */

/* A stadium (rounded-end rectangle) in the XZ plane, extruded upward. */
function stadium(length, depth, height, bevel) {
  const r = depth / 2, half = length / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -r);
  shape.lineTo(half, -r);
  shape.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-half, r);
  shape.absarc(-half, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: 4, curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);          // extrude direction becomes +Y
  geo.translate(0, bevel, 0);
  return geo;
}

/* Small deterministic random, so the plants look the same on every visit. */
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const leafGeo = (() => {
  const g = new THREE.SphereGeometry(1, 6, 4);
  g.scale(0.5, 0.12, 1);
  g.translate(0, 0, 0.9);             // pivot at the stem end
  return g;
})();

/* One merged geometry per plant: a handful of stems and leaves. */
function plantGeometry(kind, seed) {
  const rand = rng(seed);
  const parts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (geo, pos, rot, scale) => {
    q.setFromEuler(e.set(rot[0], rot[1], rot[2], 'YXZ'));
    parts.push(geo.clone().applyMatrix4(m.compose(pos, q, new THREE.Vector3(...scale))));
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 1, 4).translate(0, 0.5, 0);

  if (kind === 'chives') {
    const blade = new THREE.ConeGeometry(0.025, 1, 4).translate(0, 0.5, 0);
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2, d = rand() * 0.08;
      add(blade, v(Math.cos(a) * d, 0, Math.sin(a) * d),
        [(rand() - 0.5) * 0.35, a, (rand() - 0.5) * 0.35], [1, 0.75 + rand() * 0.45, 1]);
    }
  } else if (kind === 'thyme' || kind === 'oregano') {
    const bud = new THREE.IcosahedronGeometry(kind === 'thyme' ? 0.035 : 0.06, 0);
    const stems = kind === 'thyme' ? 9 : 7;
    for (let s = 0; s < stems; s++) {
      const a = rand() * Math.PI * 2, tilt = 0.25 + rand() * 0.5;
      const h = (kind === 'thyme' ? 0.45 : 0.4) + rand() * 0.2;
      add(stem, v(0, 0, 0), [tilt, a, 0], [1, h, 1]);
      const dir = v(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a));
      const n = kind === 'thyme' ? 7 : 5;
      for (let i = 1; i <= n; i++) {
        const p = dir.clone().multiplyScalar((h * i) / n);
        add(bud, p.add(v((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.05)),
          [rand() * 3, rand() * 3, 0], [1, 0.6, 1]);
      }
    }
  } else {
    /* basil, parsley, cilantro: leaves on short stems around a centre */
    const cfg = {
      basil:    { stems: 5, leaves: 4, size: 0.17, h: 0.55 },
      parsley:  { stems: 8, leaves: 3, size: 0.09, h: 0.5 },
      cilantro: { stems: 9, leaves: 3, size: 0.08, h: 0.42 },
    }[kind];
    for (let s = 0; s < cfg.stems; s++) {
      const a = (s / cfg.stems) * Math.PI * 2 + rand() * 0.5, tilt = 0.2 + rand() * 0.45;
      const h = cfg.h * (0.7 + rand() * 0.4);
      add(stem, v(0, 0, 0), [tilt, a, 0], [1, h, 1]);
      const dir = v(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a));
      for (let i = 0; i < cfg.leaves; i++) {
        const p = dir.clone().multiplyScalar(h * (0.55 + i * 0.18));
        const la = a + (i - 1) * 1.1 + (rand() - 0.5) * 0.6;
        const size = cfg.size * (1 - i * 0.12);
        add(leafGeo, p, [-0.5 - rand() * 0.4, la, 0], [size, size, size]);
      }
    }
  }
  return mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g)));
}

function buildGrowPod() {
  const root = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.55 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x3a3a36, roughness: 0.8 });
  const rim  = new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.6 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x4a3522, roughness: 1 });
  const leafShades = [0x2d5016, 0x3d6b1f, 0x4e7f2a, 0x37611b, 0x5a8a34, 0x446f24];

  /* Trough base, with a dark top deck set into it */
  const L = 6.4, D = 1.9, H = 1.15;
  root.add(new THREE.Mesh(stadium(L, D, H, 0.14), body));
  const deckMesh = new THREE.Mesh(stadium(L - 0.24, D - 0.24, 0.04, 0), deck);
  deckMesh.position.y = H - 0.02;
  root.add(deckMesh);

  /* Water-level window on the front: a frame, the tank and the water in it */
  const win = new THREE.Group();
  win.position.set(1.55, 0.55, D / 2 + 0.14 + 0.004); // front face sits out by the bevel
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.4 }));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.46), new THREE.MeshStandardMaterial({ color: 0x9fb4bd, roughness: 0.15, metalness: 0.1 }));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.28), new THREE.MeshStandardMaterial({ color: 0x3f7cac, roughness: 0.2 }));
  glass.position.z = 0.003;
  water.position.set(0, -0.09, 0.006);
  win.add(frame, glass, water);
  root.add(win);

  /* 12 pods in two rows, each with soil and a plant */
  const pods = [];
  const cup = new THREE.CylinderGeometry(0.26, 0.26, 0.08, 20);
  const soilDisc = new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16);
  const plantGeos = Object.fromEntries(HERBS.map((k, i) => [k, plantGeometry(k, 101 + i * 37)]));
  POD_LAYOUT.forEach((kind, i) => {
    const row = i < 6 ? 0 : 1, col = row ? 11 - i : i;
    const pod = new THREE.Group();
    pod.position.set(-2.45 + col * 0.98, H, row ? -0.42 : 0.42);
    const crop = `crop-${kind}`;
    const c = new THREE.Mesh(cup, rim); c.position.y = 0.04;
    const s = new THREE.Mesh(soilDisc, soil); s.position.y = 0.08;
    const plant = new THREE.Mesh(plantGeos[kind],
      new THREE.MeshStandardMaterial({ color: leafShades[HERBS.indexOf(kind)], roughness: 0.75, flatShading: true }));
    plant.position.y = 0.08;
    plant.rotation.y = i * 1.7;
    plant.scale.setScalar(row ? 1.5 : 1.35);
    pod.add(c, s, plant);
    pod.traverse(o => { o.userData.crop = crop; });
    root.add(pod);
    pods.push(pod);
  });

  /* Centre pole and the oval light panel */
  const poleH = 2.7;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, poleH, 16), body);
  pole.position.y = H + poleH / 2;
  root.add(pole);
  const panelY = H + poleH;
  const panel = new THREE.Mesh(stadium(5.2, 1.5, 0.16, 0.05), body);
  panel.position.y = panelY;
  root.add(panel);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xf3e6cf, emissive: 0xffd9a0, emissiveIntensity: 1.4, roughness: 0.4 });
  const led = new THREE.Mesh(stadium(4.8, 1.15, 0.01, 0), ledMat);
  led.rotation.x = Math.PI;           // face down, just under the panel
  led.position.y = panelY - 0.001;
  root.add(led);

  /* The grow light itself: a warm wash on the plants below the panel */
  const spot = new THREE.SpotLight(0xffc98a, 40, 0, Math.PI / 2.6, 1, 1.2);
  spot.position.set(0, panelY - 0.05, 0);
  spot.target.position.set(0, H, 0);
  root.add(spot, spot.target);

  return { root, light: { spot, ledMat, onIntensity: spot.intensity } };
}

/* A soft round shadow under the base, instead of a shadow map. */
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(60,45,25,.42)');
  grad.addColorStop(0.6, 'rgba(60,45,25,.16)');
  grad.addColorStop(1, 'rgba(60,45,25,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 3.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  return mesh;
}

/* ── Mount into the Grow Pods figure ──────────────────────────────────── */

export async function mountGrowPod(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6e6, 0xcabf9f, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(-4, 7, 6);
  scene.add(key);

  const { root, light } = await loadGrowPod();
  scene.add(root, contactShadow());

  const camera = new THREE.PerspectiveCamera(28, 4 / 3, 0.1, 100);
  camera.position.set(2.6, 4.6, 12.5);

  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label',
    'Interactive 3D Grow Pod with twelve herb pods: basil, chives, parsley, cilantro, thyme and oregano. '
    + 'Drag to turn it. The herb links next to it open the same care guides.');
  stage.prepend(canvas);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.85, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 7.5;
  controls.maxDistance = 17;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.48;      // never under the table

  /* Render on demand: only while something is moving. */
  let queued = false;
  const render = () => {
    queued = false;
    controls.update();                // emits 'change' while damping settles
    renderer.render(scene, camera);
  };
  const requestRender = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  controls.addEventListener('change', requestRender);

  const resize = () => {
    const { width, height } = stage.getBoundingClientRect();
    const w = Math.round(width), h = Math.round(width * 0.75) || Math.round(height);
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    requestRender();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  /* Light switch */
  const controlsBar = stage.querySelector('.growpod-controls');
  const toggle = stage.querySelector('#growPodLight');
  if (light && toggle) {
    toggle.addEventListener('click', () => {
      const on = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', on);
      toggle.textContent = on ? 'Light on' : 'Light off';
      light.spot.intensity = on ? light.onIntensity : 0;
      light.ledMat.emissiveIntensity = on ? 1.4 : 0;
      requestRender();
    });
  } else if (toggle) {
    toggle.hidden = true;             // a loaded model may have no light to switch
  }
  if (controlsBar) controlsBar.hidden = false;

  /* Click (not drag) on a plant opens its guide, through the herb link */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const cropAt = ev => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(root, true).find(hit => hit.object.userData.crop)?.object.userData.crop;
  };
  let down = null;
  canvas.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerup', ev => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    const crop = cropAt(ev);
    const link = crop && document.querySelector(`.growpod-herbs a[href="#${crop}"]`);
    if (link) link.click();
  });
  canvas.addEventListener('pointermove', ev => {
    if (ev.buttons) return;
    canvas.style.cursor = cropAt(ev) ? 'pointer' : '';
  });

  stage.classList.add('is-live');
  render();
  return { renderer, scene, camera, render };
}
