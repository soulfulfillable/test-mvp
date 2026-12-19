// Flapjack Stand — the 3D picture of the stand. It only draws: every rule lives in index.html.
// The game hands over its plain day state (G) each frame; this file turns it into meshes, and reports back
// where things ended up on screen (fill) so taps and the HTML/2D overlay line up with the 3D scene.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const PEOPLE = ['mini_male_b', 'mini_female_a', 'mini_female_d', 'mini_male_e', 'mini_female_c', 'mini_male_a'];
const SLOT_X = [-1.2, 0, 1.2], GUEST_Z = -2.0, GUEST_H = 1.62;
const COUNTER_Y = 1.12, PLATE_Z = -0.52, GRID_Y = 1.075, SHELF_Y = 0.92, SHELF_Z = 2.62;
const PR = 0.38, PH = 0.085;                       // pancake radius and thickness
const SPARE = { x: 1.42, z: SHELF_Z - 0.02 }, BUTTER = { x: -0.42, z: SHELF_Z }, SYRUP = { x: 0.48, z: SHELF_Z }, BOWL = { x: -1.38, z: SHELF_Z - 0.05 };

async function build(opts) {
  const tone = opts.tone, WIN_LO = opts.WIN_LO, WIN_HI = opts.WIN_HI, BURN = opts.BURN;
  const canvas = opts.canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe3f5'); scene.fog = new THREE.Fog('#cfeaf7', 24, 46);
  const cam = new THREE.PerspectiveCamera(41, 1, 0.1, 80);
  const CAM_POS = new THREE.Vector3(0, 7.5, 8.4), CAM_AT = new THREE.Vector3(0, 1.15, 0.5);
  const hemi = new THREE.HemisphereLight('#fff6e6', '#c9a57a', 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6); sun.position.set(-4.5, 9, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(opts.lowSpec ? 1024 : 2048, opts.lowSpec ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; scene.add(sun);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
  const add = (m, x = 0, y = 0, z = 0, parent = scene) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // ---- ground, road, far scenery ----
  add(new THREE.Mesh(new THREE.PlaneGeometry(70, 70), M('#8fcf5f')), 0, 0, 0).rotation.x = -Math.PI / 2;
  const road = add(new THREE.Mesh(new THREE.PlaneGeometry(70, 3.6), M('#e6d6b6')), 0, 0.01, -2.6); road.rotation.x = -Math.PI / 2; road.castShadow = false;
  const RED = '#d4382b', CREAM = '#fff3dc';
  // bunting between two poles behind the guests
  for (const x of [-4.4, 4.4]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.6, 10), M(CREAM)), x, 1.8, -4.6);
  for (let i = 0; i < 17; i++) {
    const u = i / 16, x = -4.4 + u * 8.8, sag = Math.sin(u * Math.PI) * 0.55;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 3), M(i % 2 ? RED : CREAM, { side: THREE.DoubleSide }));
    f.scale.z = 0.12; f.rotation.x = Math.PI; add(f, x, 3.45 - sag, -4.6); f.receiveShadow = false;
  }

  // ---- the stand ----
  const wood = M('#d9954f'), cream = M(CREAM), steel = M('#c9ced3', { metalness: 0.55, roughness: 0.35 });
  add(new THREE.Mesh(new RoundedBoxGeometry(4.1, 1.0, 1.15, 4, 0.06), cream), 0, 0.5, -0.55);
  add(new THREE.Mesh(new RoundedBoxGeometry(4.3, 0.12, 1.35, 4, 0.05), wood), 0, 1.06, -0.55);
  for (let i = -4; i <= 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.78, 0.03), M(i % 2 ? RED : CREAM)), i * 0.456, 0.52, -1.135);
  add(new THREE.Mesh(new RoundedBoxGeometry(4.1, 0.95, 1.9, 4, 0.06), steel), 0, 0.475, 1.0);
  add(new THREE.Mesh(new RoundedBoxGeometry(4.3, 0.12, 1.25, 4, 0.05), wood), 0, 0.86, SHELF_Z);
  add(new THREE.Mesh(new RoundedBoxGeometry(4.1, 0.8, 1.1, 4, 0.06), cream), 0, 0.4, SHELF_Z);

  // ---- griddle: four spots at first, six after the upgrade ----
  const griddle = new THREE.Group(); scene.add(griddle);
  let cellPos = [], cellVis = [], nCells = 0;
  const ironMat = M('#2f3136', { metalness: 0.6, roughness: 0.42 });
  function gradTex(stops) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
    const l = g.createLinearGradient(0, 0, 0, 128); stops.forEach(([p, col]) => l.addColorStop(p, col)); g.fillStyle = l; g.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // one pancake = two half shells, so each face can brown on its own
  function shell(upper) {
    const pts = [], n = 8, h = PH, R = PR;
    if (upper) { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new THREE.Vector2(R - h / 2 + Math.cos(a) * h / 2, Math.sin(a) * h / 2)); } pts.push(new THREE.Vector2(0, h / 2)); }
    else { pts.push(new THREE.Vector2(0, -h / 2)); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(new THREE.Vector2(R - h / 2 + Math.cos(a) * h / 2, Math.sin(a) * h / 2)); } }
    return new THREE.LatheGeometry(pts, 40);
  }
  const GEO_UP = shell(true), GEO_LOW = shell(false);
  // make sure each shell's normals point out of the pancake (up for the top, down for the bottom), whatever order the lathe used
  for (const [geo, want] of [[GEO_UP, 1], [GEO_LOW, -1]]) {
    const pos = geo.attributes.position, nor = geo.attributes.normal; let sum = 0;
    for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < PR * 0.5) sum += nor.getY(i);
    if (sum * want < 0) { for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i)); nor.needsUpdate = true; }
  }
  const faceTexUp = gradTex([[0, '#c9c9c9'], [0.16, '#dcdcdc'], [0.3, '#f4f4f4'], [1, '#ffffff']]);      // v runs rim → centre on the upper shell
  const faceTexLow = gradTex([[0, '#ffffff'], [0.7, '#f4f4f4'], [0.84, '#dcdcdc'], [1, '#c9c9c9']]);    // centre → rim on the lower shell
  const bubbleGeo = new THREE.SphereGeometry(1, 10, 8);
  function rnd(seed) { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); }
  function makePancake() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const up = new THREE.Mesh(GEO_UP, new THREE.MeshStandardMaterial({ map: faceTexUp, roughness: 0.6, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }));
    const low = new THREE.Mesh(GEO_LOW, new THREE.MeshStandardMaterial({ map: faceTexLow, roughness: 0.8, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }));
    up.castShadow = low.castShadow = true; up.receiveShadow = low.receiveShadow = true; body.add(up, low);
    const bub = [];
    for (let b = 0; b < 12; b++) { const m = new THREE.Mesh(bubbleGeo, new THREE.MeshStandardMaterial({ color: '#fff6d6', roughness: 0.25 })); m.visible = false; body.add(m); bub.push(m); }
    return { g, body, up, low, bub };
  }
  const steamTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const rg = g.createRadialGradient(32, 32, 2, 32, 32, 30); rg.addColorStop(0, 'rgba(255,255,255,.8)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function arc(r0, r1, a0, a1, col, op) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40, 1, a0, a1 - a0), new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; }
  function setCells(n) {
    if (n === nCells) return; nCells = n;
    while (griddle.children.length) griddle.remove(griddle.children[0]);
    const cols = n === 6 ? 3 : 2, w = cols === 3 ? 3.5 : 2.5;
    add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.14, 1.72, 4, 0.05), ironMat), 0, 1.0, 1.0, griddle);
    add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.2, 0.1, 0.12, 3, 0.04), steel), 0, 1.06, 0.08, griddle);
    add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.2, 0.1, 0.12, 3, 0.04), steel), 0, 1.06, 1.92, griddle);
    cellPos = []; cellVis = [];
    const xs = cols === 3 ? [-1.08, 0, 1.08] : [-0.6, 0.6], zs = [0.56, 1.46];
    for (const z of zs) for (const x of xs) cellPos.push({ x, z });
    const per = Math.PI * 2 / BURN, A = (v) => Math.PI / 2 - v * per;       // gauge runs clockwise from the far side
    cellPos.forEach((c) => {
      const v = { p: makePancake(), ring: new THREE.Group(), steam: [], spot: null };
      v.spot = new THREE.Group(); v.spot.add(arc(PR * 0.9, PR * 1.0, 0, Math.PI * 2, '#ffffff', 0.34), arc(0, PR * 0.9, 0, Math.PI * 2, '#ffffff', 0.06)); v.spot.position.set(c.x, GRID_Y + 0.004, c.z); griddle.add(v.spot);
      v.p.g.position.set(c.x, GRID_Y + PH / 2, c.z); v.p.g.visible = false; griddle.add(v.p.g);
      const R0 = PR * 1.13, R1 = PR * 1.27;
      v.ring.add(arc(R0, R1, 0, Math.PI * 2, '#ffffff', 0.16));
      v.ring.add(arc(R0 - 0.012, R1 + 0.012, A(WIN_HI), A(WIN_LO), '#fff0c4', 1));
      v.ring.add(arc(R0, R1, A(BURN), A(1.0), '#e0483a', 0.9));
      v.mark = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 18), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      v.markRim = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.024, 18), new THREE.MeshBasicMaterial({ color: '#1c1e21' }));
      v.ring.add(v.markRim, v.mark); v.ringR = (R0 + R1) / 2; v.A = A;
      v.ring.position.set(c.x, GRID_Y + 0.006, c.z); v.ring.visible = false; griddle.add(v.ring);
      for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); s.userData.ph = i / 3 + rnd(c.x * 7 + c.z); s.visible = false; scene.add(s); v.steam.push(s); }
      cellVis.push(v);
    });
  }

  // ---- loaders ----
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const load = (u) => new Promise((res, rej) => loader.load(u, res, undefined, rej));
  async function prop(name, x, y, z, s = 1, ry = 0, parent = scene) {
    const g = (await load('./kk/' + name + '.gltf')).scene; g.scale.setScalar(s); g.position.set(x, y, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); parent.add(g); return g;
  }
  const people = await Promise.all(PEOPLE.map((n) => load('./nf/' + n + '.glb')));
  people.forEach((gl) => { const b = new THREE.Box3().setFromObject(gl.scene); gl.userData.h = b.max.y - b.min.y; gl.scene.traverse((o) => { if (o.isMesh) o.material.metalness = 0; }); });
  const scenery = [['tree_oak', -3.6, -8.6, 3.5], ['tree_autumn', -1.0, -9.8, 3.3], ['tree_oak', 1.9, -9.0, 3.6], ['tree_oak', 4.6, -9.8, 3.4], ['bush_large', -2.3, -6.8, 0.95], ['bush', 2.9, -7.0, 0.8], ['tree_autumn', 6.8, -8.4, 3.2], ['tree_oak', -6.9, -8.9, 3.4], ['bush_large', 5.6, -6.6, 0.9], ['bush', -5.4, -6.4, 0.8]];
  await Promise.all(scenery.map(async ([n, x, z, tall]) => { const g = (await load('./nf/' + n + '.glb')).scene; const b = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); g.scale.setScalar(tall / b.y); g.position.set(x, 0, z); g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = 0; o.material.roughness = 0.9; } }); scene.add(g); }));

  // ---- plates, stacks, the prep shelf ----
  const syrupMat = new THREE.MeshPhysicalMaterial({ color: '#8a3d0c', roughness: 0.12, clearcoat: 1 });
  const butterMat = M('#ffe27a', { roughness: 0.35 });
  function makeStack(max) {
    const g = new THREE.Group(), cakes = [];
    for (let i = 0; i < max; i++) { const p = makePancake(); p.g.scale.setScalar(0.84); p.g.rotation.y = i * 1.3; p.g.visible = false; g.add(p.g); cakes.push(p); }
    const syr = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 12), syrupMat); syr.scale.set(1, 0.14, 1); syr.visible = false; g.add(syr);
    const drips = []; for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.08 + k * 0.03, 4, 8), syrupMat); d.visible = false; g.add(d); drips.push(d); }
    const but = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.065, 0.14, 3, 0.02), butterMat); but.rotation.y = 0.5; but.castShadow = true; but.visible = false; g.add(but);
    return { g, cakes, syr, drips, but };
  }
  function showStack(s, list, jig, butter, syrup, now) {
    const step = PH * 0.84 * 0.92;
    for (let i = 0; i < s.cakes.length; i++) {
      const c = s.cakes[i], it = list[i]; c.g.visible = !!it; if (!it) continue;
      const sway = jig > 0 ? Math.sin(now / 45 + i * 0.9) * jig * 0.02 * (i + 1) : 0;
      c.g.position.set((i % 2 ? 0.012 : -0.012) + sway, 0.03 + PH * 0.42 + i * step, 0);
      { const tv = Math.min(it.tone, 0.5 + (it.tone - 0.5) * 0.55); c.up.material.color.set(tone(tv)); c.low.material.color.set(tone(tv + 0.1)); }
    }
    const n = Math.min(list.length, s.cakes.length), top = 0.03 + n * step + 0.012;
    s.syr.visible = !!syrup && n > 0; s.syr.position.y = top;
    s.drips.forEach((d, k) => { d.visible = s.syr.visible; const a = k * 2.1 + 0.4; d.position.set(Math.cos(a) * 0.3, top - 0.06 - k * 0.012, Math.sin(a) * 0.3); });
    s.but.visible = !!butter && n > 0; s.but.position.y = top + (s.syr.visible ? 0.045 : 0.03);
  }
  const plates = [];
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(SLOT_X[i], COUNTER_Y, PLATE_Z); scene.add(g); await prop('plate', 0, 0, 0, 0.92, 0, g); const st = makeStack(3); g.add(st.g); plates.push({ g, st }); }
  const spare = new THREE.Group(); spare.position.set(SPARE.x, SHELF_Y, SPARE.z); scene.add(spare); await prop('plate', 0, 0, 0, 0.92, 0, spare); const spareStack = makeStack(4); spare.add(spareStack.g);
  const bowl = new THREE.Group(); bowl.position.set(BOWL.x, SHELF_Y, BOWL.z); scene.add(bowl); await prop('bowl', 0, 0, 0, 1.1, 0, bowl);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.37, 0.03, 32), M('#fbe9b7', { roughness: 0.3 })), 0, 0.24, 0, bowl);
  const ladle = new THREE.Group(); { const cup = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 10, 0, 7, Math.PI / 2, Math.PI / 2), steel); const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.8, 10), M(RED)); lh.position.set(0.26, 0.34, 0); lh.rotation.z = -0.62; ladle.add(cup, lh); ladle.traverse((o) => { o.castShadow = true; }); ladle.position.set(0.14, 0.33, -0.04); bowl.add(ladle); }
  const butterDish = new THREE.Group(); butterDish.position.set(BUTTER.x, SHELF_Y, BUTTER.z); scene.add(butterDish); await prop('plate_small', 0, 0, 0, 1.1, 0, butterDish);
  for (const [bx, bz, ry] of [[-0.06, -0.04, 0.2], [0.08, 0.06, 0.9], [0, -0.1, 1.4]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.09, 0.16, 3, 0.02), butterMat); b.rotation.y = ry; add(b, bx, 0.08, bz, butterDish); }
  const jug = new THREE.Group(); { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.46, 24), syrupMat); body.position.y = 0.23; const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 0.16, 20), syrupMat); neck.position.y = 0.54; const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), M(RED)); cap.position.y = 0.66; const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.203, 0.203, 0.2, 24, 1, true), M(CREAM)); lbl.position.y = 0.22; jug.add(body, neck, cap, lbl); jug.traverse((o) => { o.castShadow = true; }); jug.position.set(SYRUP.x, SHELF_Y, SYRUP.z); scene.add(jug); }

  // ---- people ----
  const actors = [null, null, null], leavers = [], strollers = [];
  function makeActor(type) {
    const gl = people[type % people.length], g = cloneSkinned(gl.scene);
    g.scale.setScalar(GUEST_H / gl.userData.h);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(g), acts = {};
    for (const n of ['idle', 'walk', 'emote-yes', 'emote-no']) { const cl = gl.animations.find((a) => a.name === n); if (cl) acts[n] = mixer.clipAction(cl); }
    scene.add(g);
    return { g, mixer, acts, cur: null };
  }
  function anim(a, name) { if (a.cur === name || !a.acts[name]) return; const next = a.acts[name]; next.reset().fadeIn(0.16).play(); if (a.cur) a.acts[a.cur].fadeOut(0.16); a.cur = name; }
  function dropActor(a) { scene.remove(a.g); a.mixer.stopAllAction(); }
  function turn(a, ry, dt) { let d = ry - a.g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; a.g.rotation.y += d * Math.min(1, dt * 12); }
  [[4, -6.5, -3.75, 1], [5, 6.5, -4.15, -1]].forEach(([type, x, z, dir]) => { const a = makeActor(type); a.g.position.set(x, 0, z); a.g.rotation.y = dir * Math.PI / 2; a.dir = dir; anim(a, 'walk'); a.mixer.setTime(Math.random()); strollers.push(a); });

  // ---- flying pancakes ----
  const flyers = []; for (let i = 0; i < 6; i++) { const p = makePancake(); p.g.visible = false; scene.add(p.g); flyers.push(p); }

  // ---- camera fit: the whole stand, guests and their order bubbles, on any screen shape ----
  let W = 1, H = 1, fitInfo = null;
  const KEY = [[-2.2, 0.9, 3.25], [2.2, 0.9, 3.25], [-2.2, 1.1, -1.2], [2.2, 1.1, -1.2], [0, 0.5, 3.25], [0, GUEST_H + 1.05, GUEST_Z], [-1.75, GUEST_H + 1.0, GUEST_Z], [1.75, GUEST_H + 1.0, GUEST_Z]];
  const v3 = new THREE.Vector3();
  function resize(w, h, dpr, topPx, bottomPx) {
    W = w; H = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const top = 1 - 2 * (topPx / h), bottom = -1 + 2 * (bottomPx / h);
    // camera height follows the screen shape: steeper on tall phones, lower on wide screens; the stand sits at the bottom
    // edge and the country road fills whatever is left above
    const asp = w / h, elev = Math.max(34, Math.min(46, 46 - (asp - 0.5) * 9));
    let best = null;
    {
      const e = elev * Math.PI / 180;
      cam.clearViewOffset();
      cam.position.set(0, CAM_AT.y + Math.sin(e) * 11, CAM_AT.z + Math.cos(e) * 11); cam.lookAt(CAM_AT);
      for (let fov = 16; fov <= 84; fov += 0.5) {
        cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        let mx = 0, minY = 1, maxY = -1;
        for (const k of KEY) { v3.set(k[0], k[1], k[2]).project(cam); mx = Math.max(mx, Math.abs(v3.x)); minY = Math.min(minY, v3.y); maxY = Math.max(maxY, v3.y); }
        if (mx <= 0.97 && (maxY - minY) <= (top - bottom)) { best = { elev, fov, shift: minY - bottom }; break; }
      }
    }
    if (!best) best = { elev, fov: 60, shift: 0 };
    const e = best.elev * Math.PI / 180;
    cam.position.set(0, CAM_AT.y + Math.sin(e) * 11, CAM_AT.z + Math.cos(e) * 11); cam.lookAt(CAM_AT); cam.fov = best.fov;
    cam.setViewOffset(w, h, 0, -best.shift * h / 2, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    fitInfo = best;
  }
  function toScreen(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H }; }
  // tell the game where things are on screen
  function fill(L) {
    cam.updateMatrixWorld(true);
    L.cells = cellPos.map((c) => { const p = toScreen(c.x, GRID_Y + PH, c.z), e = toScreen(c.x + PR, GRID_Y + PH, c.z), f = toScreen(c.x, GRID_Y + PH, c.z + PR); return { x: p.x, y: p.y, r: e.x - p.x, rx: e.x - p.x, ry: f.y - p.y }; });
    L.cellR = L.cells[0].r;
    const a = toScreen(-nCells / 4 * 0.6 - 0.65, GRID_Y, 1.0), b = toScreen(nCells / 4 * 0.6 + 0.65, GRID_Y, 1.0);
    L.plate = { x: a.x, w: b.x - a.x, y: a.y, h: 0 };
    const gap = Math.abs(toScreen(SLOT_X[1], 0, GUEST_Z).x - toScreen(SLOT_X[0], 0, GUEST_Z).x);
    L.cust = SLOT_X.map((x, i) => {
      const head = toScreen(x, GUEST_H + 0.12, GUEST_Z), pl = toScreen(x, COUNTER_Y + 0.05, PLATE_Z), pe = toScreen(x + 0.36, COUNTER_Y + 0.05, PLATE_Z);
      const bw = Math.min(gap * 0.9, 118), bh = bw * 0.74;
      return { x: head.x, gap, plate: { x: pl.x, y: pl.y, r: pe.x - pl.x }, bubble: { x: head.x, y: head.y - bh / 2 - 9, w: bw, h: bh }, here: !!(actors[i] && actors[i].here) };
    });
    const sp = toScreen(SPARE.x, SHELF_Y + 0.08, SPARE.z), se = toScreen(SPARE.x + 0.36, SHELF_Y + 0.08, SPARE.z);
    L.spare = { x: sp.x, y: sp.y, r: se.x - sp.x };
    const bt = toScreen(BUTTER.x, SHELF_Y + 0.1, BUTTER.z), be = toScreen(BUTTER.x + 0.36, SHELF_Y + 0.1, BUTTER.z);
    L.butter = { x: bt.x, y: bt.y, r: be.x - bt.x };
    const bo = toScreen(BOWL.x, SHELF_Y + 0.2, BOWL.z); L.bowl = { x: bo.x, y: bo.y };
    L.is3d = true;
  }

  // ---- every frame: the day's data → the picture ----
  let lastPourSeen = [], bowlKick = 0;
  function sync(G, x) {
    const now = x.now, dt = x.dt;
    // daylight is the clock: the sun walks across and warms up toward closing
    const k = Math.min(1, G.t / x.DAY_LEN);
    sun.position.set(-5 + k * 10, 9 - Math.abs(k - 0.5) * 3, 5);
    sun.color.setRGB(1, 0.945 - 0.11 * k * k, 0.84 - 0.3 * k * k);
    scene.background.setRGB(0.75 + 0.14 * k * k, 0.89 - 0.05 * k * k, 0.96 - 0.16 * k * k); scene.fog.color.copy(scene.background);
    // griddle
    for (let i = 0; i < cellVis.length; i++) {
      const v = cellVis[i], p = G.cells[i], c = cellPos[i], pc = v.p;
      pc.g.visible = !!p; v.spot.visible = !p;
      if (!p) { v.ring.visible = false; v.steam.forEach((s) => { s.visible = false; }); lastPourSeen[i] = null; continue; }
      if (lastPourSeen[i] !== p) { lastPourSeen[i] = p; bowlKick = 1; }
      const val = p.side === 0 ? p.a : p.b;
      const e = p.pour < 1 ? 1 - Math.pow(1 - p.pour, 3) : 1, s = 0.3 + 0.7 * e;
      let lift = 0, rot = p.side === 1 ? Math.PI : 0, sy = 1, sx = 1;
      if (p.flip > 0) { const t = 1 - p.flip; lift = Math.sin(t * Math.PI) * 0.95; rot = Math.PI * t; sx = 1 + 0.08 * Math.sin(t * Math.PI); }
      if (p.land > 0) { sy = 1 - 0.3 * p.land; sx = 1 + 0.1 * p.land; }
      pc.g.position.y = GRID_Y + PH / 2 * sy + lift;
      pc.g.scale.set(s * sx, sy, s * sx);
      pc.body.rotation.x = rot; pc.body.rotation.z = p.wob > 0 ? Math.sin(p.wob * 22) * p.wob * 0.12 : 0;
      // faces: "up" is the batter side poured first; "low" is the side that touched the iron first
      if (p.burnt) { pc.up.material.color.set(tone(1.2)); pc.low.material.color.set(tone(1.2)); }
      else if (p.side === 0) { pc.up.material.color.set(tone(Math.min(0.24, p.a * 0.28))); pc.low.material.color.set(tone(p.a)); pc.up.material.roughness = 0.35; }
      else { pc.low.material.color.set(tone(Math.max(p.qa, 0.3))); pc.up.material.color.set(tone(p.flip > 0 ? 0.22 : Math.max(p.b, 0.14))); pc.up.material.roughness = 0.6; }
      const glow = x.finishing && p.side === 1 && p.flip <= 0 && !p.burnt && p.b >= WIN_LO;
      pc.low.material.emissive.setRGB(1, 0.72, 0.18); pc.low.material.emissiveIntensity = glow ? 0.22 + 0.2 * Math.sin(now / 170) : 0;
      for (let b = 0; b < pc.bub.length; b++) {
        const m = pc.bub[b], at = 0.3 + rnd(p.seed + b * 3.1) * 0.5, on = p.side === 0 && !p.burnt && p.a >= at && p.flip <= 0;
        m.visible = on; if (!on) continue;
        const ang = rnd(p.seed + b * 7.7) * Math.PI * 2, rad = Math.sqrt(rnd(p.seed + b * 1.9)) * PR * 0.66, grow = Math.min(1, (p.a - at) / 0.08), popped = p.a > at + 0.22;
        const r = PR * (0.045 + rnd(p.seed + b) * 0.04) * grow;
        m.position.set(Math.cos(ang) * rad, PH / 2 + (popped ? -r * 0.55 : r * 0.25), Math.sin(ang) * rad);
        m.scale.set(r, popped ? r * 0.5 : r, r); m.material.color.set(popped ? tone(p.a * 0.7 + 0.2) : '#fff8de');
      }
      v.ring.visible = p.flip <= 0;
      const ang = v.A(Math.min(val, BURN)), inWin = val >= WIN_LO && val <= WIN_HI;
      v.mark.position.set(Math.cos(ang) * v.ringR, 0.02, -Math.sin(ang) * v.ringR); v.markRim.position.copy(v.mark.position); v.markRim.position.y = 0.016;
      v.mark.material.color.set(p.burnt ? '#1a1412' : (inWin ? '#ffffff' : (val > WIN_HI ? '#ff8a6a' : '#aeb5ba')));
      v.mark.scale.setScalar(inWin ? 1.25 : 1); v.markRim.scale.setScalar(inWin ? 1.25 : 1);
      const steamy = val > 0.28 || p.burnt, dark = p.burnt || val > 1.0;
      v.steam.forEach((sp) => {
        sp.visible = steamy; if (!steamy) return;
        const u = (now / 1000 * (dark ? 0.8 : 0.5) + sp.userData.ph) % 1;
        sp.position.set(c.x + Math.sin(now / 760 + sp.userData.ph * 9) * 0.07, GRID_Y + 0.2 + u * (dark ? 1.3 : 0.85) + lift, c.z);
        sp.scale.setScalar(0.26 + u * (dark ? 0.75 : 0.45));
        sp.material.color.set(p.burnt ? '#2e2824' : (dark ? '#8d857c' : '#ffffff'));
        sp.material.opacity = (dark ? 0.62 : 0.38) * (1 - u) * Math.min(1, u * 6);
      });
    }
    if (bowlKick > 0) bowlKick = Math.max(0, bowlKick - dt * 4);
    ladle.rotation.z = -Math.sin(bowlKick * Math.PI) * 0.5; ladle.position.y = 0.33 + Math.sin(bowlKick * Math.PI) * 0.12;
    // counter plates and the people in front of them
    for (let i = 0; i < 3; i++) {
      const c = G.cust[i]; let a = actors[i];
      if (a && a.c !== c) { leavers.push(a); a.leaveDir = a.g.position.x >= 0 ? 1 : -1; if (i === 1) a.leaveDir = a.from; a.sad = a.c.mood === 'grumpy'; actors[i] = a = null; }
      if (c && !a) {
        a = actors[i] = makeActor(c.type); a.c = c; a.from = i === 0 ? -1 : (i === 2 ? 1 : (rnd(G.guests * 3.3) < 0.5 ? -1 : 1));
        const jump = c.enter >= 1;                                  // already standing there (first guest of the day, cover)
        a.g.position.set(jump ? SLOT_X[i] : a.from * 5.6, 0, GUEST_Z); a.here = jump;
      }
      const showPlate = !!c && c.st !== 'out' && c.st !== 'gone';
      showStack(plates[i].st, showPlate ? c.have : [], c ? c.jig : 0, c && c.buttered, c && x.syrup && c.st === 'happy', now);
      if (!a) continue;
      const dx = SLOT_X[i] - a.g.position.x;
      if (Math.abs(dx) > 0.04 && (c.st === 'wait' || c.st === 'butter')) { a.g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 4.2); anim(a, 'walk'); turn(a, Math.sign(dx) * Math.PI / 2, dt); }
      else { a.here = true; turn(a, 0, dt); anim(a, c.st === 'happy' ? 'emote-yes' : (c.st === 'gone' ? 'emote-no' : 'idle')); }
      if (c.st === 'happy') a.g.position.y = Math.abs(Math.sin(c.t * 9)) * 0.1; else a.g.position.y = 0;
      a.mixer.update(dt);
    }
    for (let i = leavers.length - 1; i >= 0; i--) {
      const a = leavers[i]; a.g.position.y = 0; a.g.position.x += a.leaveDir * dt * (a.sad ? 3.4 : 2.7); a.g.position.z = Math.max(-2.6, a.g.position.z - dt * 0.9);
      anim(a, 'walk'); turn(a, a.leaveDir * Math.PI / 2, dt); a.mixer.update(dt);
      if (Math.abs(a.g.position.x) > 6.2) { dropActor(a); leavers.splice(i, 1); }
    }
    strollers.forEach((a) => { a.g.position.x += a.dir * dt * 0.8; if (a.g.position.x > 7.5) a.g.position.x = -7.5; if (a.g.position.x < -7.5) a.g.position.x = 7.5; a.mixer.update(dt); });
    showStack(spareStack, G.spare, 0, false, false, now);
    butterDish.visible = !!x.butter; jug.visible = !!x.syrup;
    const waitsButter = G.cust.some((c) => c && c.st === 'butter');
    butterDish.position.y = SHELF_Y + (waitsButter ? Math.abs(Math.sin(now / 190)) * 0.09 : 0);
    // pancakes on their way to a plate
    for (let i = 0; i < flyers.length; i++) {
      const f = x.flying[i], m = flyers[i]; m.g.visible = !!f; if (!f) continue;
      const from = f.from >= 0 && cellPos[f.from] ? { x: cellPos[f.from].x, y: GRID_Y + 0.1, z: cellPos[f.from].z } : { x: SPARE.x, y: SHELF_Y + 0.2, z: SPARE.z };
      const to = f.to >= 0 ? { x: SLOT_X[f.to], y: COUNTER_Y + 0.12 + (G.cust[f.to] ? G.cust[f.to].have.length : 0) * 0.07, z: PLATE_Z } : { x: SPARE.x, y: SHELF_Y + 0.12 + G.spare.length * 0.07, z: SPARE.z };
      const t = Math.min(1, Math.max(0, f.t)), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      m.g.position.set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + Math.sin(t * Math.PI) * 0.9, from.z + (to.z - from.z) * e);
      m.g.scale.setScalar(1 - 0.16 * e); m.body.rotation.x = e * Math.PI * 2;
      { const tv = Math.min(f.tone, 0.5 + (f.tone - 0.5) * 0.55); m.up.material.color.set(tone(tv)); m.low.material.color.set(tone(tv + 0.1)); }
    }
    renderer.render(scene, cam);
  }
  return { setCells, resize, fill, sync, here: (i) => !!(actors[i] && actors[i].here), info: () => ({ fit: fitInfo, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}

window.__flapjackView = build;
window.dispatchEvent(new Event('flapjack-view'));
