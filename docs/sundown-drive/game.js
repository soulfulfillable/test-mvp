// Sundown Drive — stage 1a: the feel of driving. A winding desert highway at golden hour, one control (drag left/right).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const Q = new URLSearchParams(location.search);
const MANUAL = Q.has('manual'); let FREE = Q.has('free');   // free: open road only (no traffic, no fuel) — the stage-1a feel test            // robot: frames advance only through __game.advance()
const stage = document.getElementById('stage'), canvas = document.getElementById('view');
if (Q.has('noblur')) document.documentElement.classList.add('noblur');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- the road: an endless curve, defined by its heading
const STEP = 3, HW = 6.75, LANE = 3.7;      // node spacing (m), half road width incl. shoulders, lane width
const theta0 = (s) => 0.55 * Math.sin(s / 150) + 0.2 * Math.sin(s / 75 + 1.3) + 0.12 * Math.sin(s / 310 + 4);
// the last stretch runs nearly straight for its final kilometre, so the porch light stays ahead of you the whole way in
const STR = { a: 1e9, b: 1e9 }, strW = (s) => 1 - 0.82 * smooth(STR.a, STR.a + 260, s) * (1 - smooth(STR.b, STR.b + 300, s));
const theta = (s) => theta0(s) * strW(s), kappa = (s) => s < STR.a - 1 || s > STR.b + 301 ? kappa0(s) : (theta(s + 0.5) - theta(s - 0.5));
const kappa0 = (s) => 0.55 / 150 * Math.cos(s / 150) + 0.2 / 75 * Math.cos(s / 75 + 1.3) + 0.12 / 310 * Math.cos(s / 310 + 4);
// the land the road lies on: slow swells, so the road rises and dips with it
const G = (x, z) => 5 * Math.sin(z / 190 + 0.5 * Math.sin(x / 300)) + 2.5 * Math.sin(z / 83 + 2 + x / 400) + 3 * Math.sin(x / 260 + 1);
const NX = [0], NZ = [0], NY = [G(0, 0)];
function ensure(i) { for (let k = NX.length; k <= i; k++) { const t = theta((k - 0.5) * STEP); NX.push(NX[k - 1] + Math.sin(t) * STEP); NZ.push(NZ[k - 1] - Math.cos(t) * STEP); NY.push(G(NX[k], NZ[k])); } }
function roadAt(s, o) {
  s = Math.max(0, s); const f = s / STEP, i = Math.floor(f), t = f - i; ensure(i + 1);
  o.x = lerp(NX[i], NX[i + 1], t); o.z = lerp(NZ[i], NZ[i + 1], t); o.y = lerp(NY[i], NY[i + 1], t); o.th = theta(s);
  o.rx = Math.cos(o.th); o.rz = Math.sin(o.th);          // unit vector to the right of travel
  return o;
}
// canyon cuts: for ~450 m the road runs between red rock walls, then ~500 m of open desert, and so on. 0 = open, 1 = walls.
const canyonK = (s, side) => smooth(-0.1, 0.35, Math.sin(s / 170 + 0.6)) * smooth(130, 230, Math.abs(s - (globalThis.__s1 || 1e9))) * (globalThis.__home ? smooth(-900, -1100, s - globalThis.__s1) + smooth(200, 400, s - globalThis.__s1) : 1);
function terrainH(wx, wz, u, roadY) {
  const a = Math.abs(u), w = smooth(HW + 1.5, 110, a);
  const bumps = (0.9 * Math.sin(wx / 23 + 2 * Math.sin(wz / 31)) * Math.sin(wz / 19 + 1) + 0.35 * Math.sin(wx / 7.3 + wz / 5.1)) * smooth(HW + 3, 45, a);
  const ditch = -0.35 * smooth(HW + 0.5, HW + 3, a) * (1 - smooth(HW + 3, HW + 9, a));
  return lerp(roadY - 0.1, G(wx, wz), w) + bumps + ditch;
}

// ---------------------------------------------------------------- renderer, sky, light
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: MANUAL });
renderer.setPixelRatio(+Q.get('dpr') || Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = !Q.has('noshadow'); renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const FOG = new THREE.Color('#f2a271');
scene.fog = new THREE.Fog(FOG, 70, 820);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 4000);
const SUN = new THREE.Vector3(0, 0.15, -1).normalize(), LIGHT = SUN.clone();   // where the sun sits in the sky / where the light comes from

const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sun: { value: SUN }, c0: { value: FOG }, c1: { value: new THREE.Color('#ff8a5c') }, c2: { value: new THREE.Color('#d9627c') }, c3: { value: new THREE.Color('#5a4a8c') }, c4: { value: new THREE.Color('#232a5c') }, glow: { value: new THREE.Color('#ffd9a0') }, glowK: { value: 1 }, stars: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun, c0, c1, c2, c3, c4, glow; uniform float glowK, stars;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 n = normalize(d); float e = n.y;
      vec3 col = mix(c0, c1, smoothstep(0.0, 0.07, e)); col = mix(col, c2, smoothstep(0.05, 0.22, e)); col = mix(col, c3, smoothstep(0.18, 0.5, e)); col = mix(col, c4, smoothstep(0.45, 0.95, e));
      float sd = max(dot(n, sun), 0.0);
      col += glow * (pow(sd, 6.0) * 0.55 + pow(sd, 40.0) * 0.9) * glowK;
      vec2 sp = n.xz / (abs(n.y) + 0.35) * 70.0; float tw = h21(floor(sp)); col += vec3(0.9, 0.92, 1.0) * stars * step(0.988, tw) * smoothstep(0.5, 0.1, length(fract(sp) - 0.5) * 2.2) * smoothstep(0.04, 0.3, e);
      // long thin clouds, lit from below by the low sun
      float az = atan(n.x, -n.z); vec2 cp = vec2(az * 3.0, e * 22.0);
      float cl = smoothstep(0.52, 0.8, vn(cp) * 0.65 + vn(cp * vec2(2.3, 2.0) + 7.0) * 0.35) * smoothstep(0.03, 0.12, e) * (1.0 - smoothstep(0.3, 0.55, e));
      vec3 cc = mix(mix(c2, c3, 0.5) * 0.8, mix(glow, c1, 0.4), clamp(pow(sd, 3.0) * 1.3 + (0.2 - e), 0.0, 1.0) * glowK);
      col = mix(col, cc, cl * 0.7);
      col += vec3(1.0, 0.93, 0.8) * smoothstep(0.99955, 0.9998, sd) * 3.0 * smoothstep(-0.02, 0.03, sun.y);   // the sun's disc
      if (e < 0.0) col = c0;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

const hemi = new THREE.HemisphereLight('#ffc9a6', '#8a4b3c', 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffb070', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#9fa8ff', 0.55); scene.add(fill, fill.target);   // cool light from behind the camera keeps the car's tail readable

// the evening: golden hour → low red sun → dusk → night. One number (0..1) drives sky, fog, light and exposure.
const KEY = (t, el, laz, lel, c, glow, glowK, sunC, sunI, hs, hg, hi, exp, stars) => ({ t, el, laz, lel, c: c.map((x) => new THREE.Color(x)), glow: new THREE.Color(glow), glowK, sunC: new THREE.Color(sunC), sunI, hs: new THREE.Color(hs), hg: new THREE.Color(hg), hi, exp, stars });
const KEYS = [KEY(0, 0.15, -0.3, 0.15, ['#f2a271', '#ff8a5c', '#d9627c', '#5a4a8c', '#232a5c'], '#ffd9a0', 1, '#ffb070', 3.1, '#ffc9a6', '#8a4b3c', 1.15, 1.08, 0),
  KEY(0.4, 0.055, -0.3, 0.09, ['#ee8a5e', '#f0664f', '#b8477a', '#4a3a80', '#1c2150'], '#ffb870', 1.1, '#ff8a4a', 2.6, '#f0aaa0', '#7a4040', 1.05, 1.07, 0),
  KEY(0.7, -0.05, -0.3, 0.14, ['#a85f7c', '#8a4a82', '#5a3a80', '#2a2560', '#121638'], '#ff9a70', 0.75, '#c090d0', 1.0, '#b09ad0', '#4a3050', 1.05, 1.06, 0.12),
  KEY(1, -0.3, 0.7, 0.6, ['#343064', '#28285c', '#1a1e4c', '#11153c', '#080c26'], '#6a70c0', 0, '#93a4ff', 1.25, '#7888d0', '#2c2a4c', 0.95, 1.05, 1)];
let tod = -1, night = 0;
function setTime(t) { t = clamp(t, 0, 1); if (Math.abs(t - tod) < 0.0005) return; tod = t; let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = smooth(a.t, b.t, t), u = sky.material.uniforms, el = lerp(a.el, b.el, k), laz = lerp(a.laz, b.laz, k), lel = lerp(a.lel, b.lel, k);
  FOG.lerpColors(a.c[0], b.c[0], k); far.material.color.copy(FOG); scene.fog.color.copy(FOG); u.c1.value.lerpColors(a.c[1], b.c[1], k); u.c2.value.lerpColors(a.c[2], b.c[2], k); u.c3.value.lerpColors(a.c[3], b.c[3], k); u.c4.value.lerpColors(a.c[4], b.c[4], k);
  u.glow.value.lerpColors(a.glow, b.glow, k); u.glowK.value = lerp(a.glowK, b.glowK, k); u.stars.value = lerp(a.stars, b.stars, k);
  SUN.set(Math.sin(-0.3) * Math.cos(el), Math.sin(el), -Math.cos(-0.3) * Math.cos(el)); LIGHT.set(Math.sin(laz) * Math.cos(lel), Math.sin(lel), -Math.cos(laz) * Math.cos(lel));
  sun.color.lerpColors(a.sunC, b.sunC, k); sun.intensity = lerp(a.sunI, b.sunI, k); hemi.color.lerpColors(a.hs, b.hs, k); hemi.groundColor.lerpColors(a.hg, b.hg, k); hemi.intensity = lerp(a.hi, b.hi, k);
  renderer.toneMappingExposure = lerp(a.exp, b.exp, k); night = smooth(0.5, 0.92, t); }

// ---------------------------------------------------------------- ground + road ribbons (rebuilt as the car moves)
const BLOCK = 4, ROWS = 232, BACK = 16;      // rows are rebuilt every BLOCK nodes (12 m = one dash period)
const COLS = [-900, -500, -260, -140, -80, -45, -24, -13, -(HW + 1.5), HW + 1.5, 13, 24, 45, 80, 140, 260, 500, 900];
const NC = COLS.length;
const tGeo = new THREE.BufferGeometry();
const tPos = new Float32Array(ROWS * NC * 3), tCol = new Float32Array(ROWS * NC * 3);
{ const idx = []; for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < NC - 1; c++) { if (c === 8) continue; const a = r * NC + c, b = a + 1, d = a + NC, e = d + 1; idx.push(a, b, d, b, e, d); }
  tGeo.setIndex(idx); tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3)); }
const terrain = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
terrain.receiveShadow = true; terrain.frustumCulled = false; scene.add(terrain);
// rock walls of the canyon cuts: a stepped profile (ledges = strata), every vertex nudged by a hash, flat shaded, banded colours
const WALL = [[4.4, 0], [5.6, 0.2], [7.4, 0.27], [8.6, 0.56], [11.5, 0.63], [12.8, 0.9], [17, 1], [60, 1.04], [200, 0.9]], NW = WALL.length;
const wGeo = new THREE.BufferGeometry(), wPos = new Float32Array(ROWS * NW * 2 * 3), wCol = new Float32Array(ROWS * NW * 2 * 3);
{ const idx = []; for (let sd = 0; sd < 2; sd++) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < NW - 1; c++) { const a = (sd * ROWS + r) * NW + c, b = a + 1, d = a + NW, e = d + 1; if (sd) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e); }
  wGeo.setIndex(idx); wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3)); wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3)); }
const walls = new THREE.Mesh(wGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })); walls.receiveShadow = true; walls.frustumCulled = false; scene.add(walls);
const STRATA = ['#8f3f2c', '#b5523a', '#c9683f', '#a84a34', '#d98a55', '#b85a3c', '#e3a06a', '#c26a44'].map((x) => new THREE.Color(x));
function buildWalls(i0) { const c = new THREE.Color();
  for (let sd = 0; sd < 2; sd++) { const side = sd ? 1 : -1; for (let r = 0; r < ROWS; r++) { const i = i0 + r, s = i * STEP, K = canyonK(s, side); roadAt(s, A);
    const H = (15 + 6 * Math.sin(s / 61 + side * 2) + 4 * Math.sin(s / 23 + side * 5)) * K;
    for (let k = 0; k < NW; k++) { const j = hash(i, k, sd + 3), j2 = hash(i, k, sd + 9), u = side * (HW + WALL[k][0] + (k && k < NW - 2 ? (j - 0.5) * 1.5 : 0)), x = A.x + A.rx * u + (k ? (j2 - 0.5) * 1.6 * K : 0) * -A.rz, z = A.z + A.rz * u + (k ? (j2 - 0.5) * 1.6 * K : 0) * A.rx, o = ((sd * ROWS + r) * NW + k) * 3;
      const y = K < 0.01 ? -3 : (WALL[k][1] + (k > 0 && k < NW - 2 ? (j - 0.5) * 0.09 : 0)) * H - 0.4;
      wPos[o] = x; wPos[o + 1] = A.y + y; wPos[o + 2] = z;
      const band = Math.floor((y + Math.sin(s / 90) * 2 + 40) / 2.3); c.copy(STRATA[band & 7]).lerp(STRATA[(band + 3) & 7], hash(i, k, 21) * 0.35); if (k === 0) c.set('#c58a5c'); if (k >= NW - 3) c.lerp(STRATA[6], 0.5);
      wCol[o] = c.r; wCol[o + 1] = c.g; wCol[o + 2] = c.b; } } }
  wGeo.attributes.position.needsUpdate = wGeo.attributes.color.needsUpdate = true; }
const far = new THREE.Mesh(new THREE.CircleGeometry(3500, 40), new THREE.MeshBasicMaterial({ color: FOG }));   // what lies past the rebuilt strip: haze
far.rotation.x = -Math.PI / 2; far.frustumCulled = false; scene.add(far);

function roadTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'); const W = 1024, H = 2048, m = W / (HW * 2), my = H / 12;
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#56535c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60000; i++) { const v = 50 + R() * 90 | 0; g.fillStyle = `rgba(${v + 8},${v + 3},${v + 6},${0.18 + R() * 0.3})`; g.fillRect(R() * W, R() * H, 1 + R() * 2.5, 1 + R() * 2.5); }   // aggregate
  for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, w = 60 + R() * 220, h = 80 + R() * 420; g.fillStyle = `rgba(${R() < 0.5 ? '28,26,32' : '120,112,116'},${0.05 + R() * 0.09})`; g.fillRect(x, y, w, h); g.fillRect(x, y - H, w, h); }   // old patches
  const sh = (HW - LANE * 1.5) * m;                                  // shoulder width in px
  g.fillStyle = 'rgba(150,128,116,.42)'; g.fillRect(0, 0, sh * 0.8, H); g.fillRect(W - sh * 0.8, 0, sh * 0.8, H);
  for (let l = 0; l < 3; l++) for (const off of [-0.85, 0.85]) {     // tyre-polished tracks in each lane
    const x = sh + (l + 0.5) * LANE * m + off * m; const gr = g.createLinearGradient(x - 34, 0, x + 34, 0); gr.addColorStop(0, 'rgba(22,20,26,0)'); gr.addColorStop(0.5, 'rgba(22,20,26,.34)'); gr.addColorStop(1, 'rgba(22,20,26,0)'); g.fillStyle = gr; g.fillRect(x - 34, 0, 68, H); }
  for (let l = 0; l < 3; l++) { const x = sh + (l + 0.5) * LANE * m; const gr = g.createLinearGradient(x - 16, 0, x + 16, 0); gr.addColorStop(0, 'rgba(20,16,18,0)'); gr.addColorStop(0.5, 'rgba(20,16,18,.22)'); gr.addColorStop(1, 'rgba(20,16,18,0)'); g.fillStyle = gr; g.fillRect(x - 16, 0, 32, H); }   // oil line
  g.strokeStyle = 'rgba(18,16,22,.3)'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { let x = sh + R() * (W - 2 * sh), y = R() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (R() - 0.5) * 46; y += 20 + R() * 50; g.lineTo(x, y); } g.stroke(); }   // tar-sealed cracks
  g.fillStyle = 'rgba(18,16,22,.35)'; for (let k = 0; k < 2; k++) g.fillRect(0, (k + 0.37) * H / 2, W, 3);   // slab seams
  const lw = 0.2 * m, paint = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(70,66,74,.5)'; for (let i = 0; i < w * h / 55; i++) g.fillRect(x + R() * w, y + R() * h, 1 + R() * 2, 1 + R() * 3); };   // worn paint
  paint(sh - lw * 1.9, 0, lw, H, '#e9b83c'); paint(sh - lw * 0.4, 0, lw, H, '#e9b83c');          // left: double yellow
  paint(W - sh - lw / 2, 0, lw * 1.15, H, '#ece6da');                                             // right: solid white
  for (let l = 1; l < 3; l++) paint(sh + l * LANE * m - lw / 2, 0, lw, H * 0.25, '#ece6da');      // lane dashes: 3 m on, 9 m off
  g.fillStyle = 'rgba(24,22,28,.5)'; for (let y = 0; y < H; y += my * 0.3) { g.fillRect(sh * 0.2, y, sh * 0.42, my * 0.1); g.fillRect(W - sh * 0.62, y, sh * 0.42, my * 0.1); }   // rumble strips
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const rGeo = new THREE.BufferGeometry();
const rPos = new Float32Array(ROWS * 2 * 3), rUv = new Float32Array(ROWS * 2 * 2), rNor = new Float32Array(ROWS * 2 * 3);
{ const idx = []; for (let r = 0; r < ROWS - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < ROWS * 2; i++) rNor[i * 3 + 1] = 1;
  rGeo.setIndex(idx); rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2)); rGeo.setAttribute('normal', new THREE.BufferAttribute(rNor, 3)); }
const road = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.7, metalness: 0, side: THREE.DoubleSide }));
road.receiveShadow = true; road.frustumCulled = false; scene.add(road);

// ---------------------------------------------------------------- scenery: instanced CC0 models + code-built mesas and poles
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const load = (n) => new Promise((res, rej) => loader.load('./models/' + n + '.glb', res, undefined, rej));
const PAL = { leafsGreen: '#5f8f58', grass: '#8d9a55', dirt: '#c2633f', _defaultMat: '#b05a3a', metalRed: '#cf4a2e', metal: '#c9ccd2' };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
class Inst {     // one model drawn many times; unit height, feet on the ground
  constructor(root, max, opts = {}) {
    root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
    const base = new THREE.Matrix4().makeScale(1 / size.y, 1 / size.y, 1 / size.y).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
    this.parts = []; this.n = 0;
    root.traverse((o) => { if (!o.isMesh) return; const src = o.material;
      const mat = new THREE.MeshStandardMaterial({ color: opts.color || PAL[src.name] || src.color, roughness: 0.95, flatShading: true, vertexColors: !!o.geometry.attributes.color && !!opts.vc });
      const im = new THREE.InstancedMesh(o.geometry, mat, max); im.castShadow = opts.shadow !== false; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      scene.add(im); this.parts.push({ im, local: base.clone().multiply(o.matrixWorld) }); });
  }
  begin() { this.n = 0; }
  add(x, y, z, sx, sy, sz, ry, tilt = 0) { const max = this.parts[0].im.instanceMatrix.count; if (this.n >= max) return;
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(tilt, ry, 0, 'YXZ')), _s.set(sx, sy, sz));
    for (const p of this.parts) p.im.setMatrixAt(this.n, new THREE.Matrix4().multiplyMatrices(_m, p.local)); this.n++; }
  end() { for (const p of this.parts) { p.im.count = this.n; p.im.instanceMatrix.needsUpdate = true; } }
}
function mesaGeo(seed, spire) {     // a table mountain: flat cap, banded cliff, talus skirt — low-poly, banded in sandstone reds
  const SEG = 14, rings = spire ? [[0.0, 1.0], [0.34, 1.0], [0.4, 0.93], [0.5, 0.6], [0.66, 0.52], [0.72, 0.3], [1.0, 0.14], [1.25, 0.0]]
    : [[0.0, 1.0], [0.7, 1.0], [0.78, 0.94], [0.8, 0.62], [0.86, 0.56], [0.88, 0.3], [1.05, 0.16], [1.35, 0.0]];
  const band = ['#c96a3f', '#d98a55', '#b9573a', '#e0a06a', '#a8492f', '#cf7a48', '#8f4a3a', '#a86a4a'];
  const pos = [], col = [], c = new THREE.Color(), P = [];
  for (let r = 0; r < rings.length; r++) { P.push([]); for (let k = 0; k < SEG; k++) { const a = k / SEG * 6.2832, wob = 1 + (hash(seed, k, 1) - 0.5) * 0.36 + (hash(seed, k, r + 5) - 0.5) * 0.12;
    const rad = rings[r][0] * wob, y = rings[r][1] + (r > 0 && r < rings.length - 1 ? (hash(seed, k, r + 20) - 0.5) * 0.05 : 0); P[r].push([Math.cos(a) * rad, y, Math.sin(a) * rad]); } }
  const tri = (a, b, d, cs) => { for (const p of [a, b, d]) { pos.push(...p); c.set(cs); col.push(c.r, c.g, c.b); } };
  for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < SEG; k++) { const k2 = (k + 1) % SEG, a = P[r][k], b = P[r][k2], d = P[r + 1][k], e = P[r + 1][k2], cs = band[(r + (hash(seed, k, 40) > 0.8 ? 1 : 0)) % band.length]; tri(a, d, b, cs); tri(b, d, e, cs); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
}
const mesaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
const mesas = [1, 2, 3, 4, 5, 6].map((sd) => { const im = new THREE.InstancedMesh(mesaGeo(sd * 17, sd > 4), mesaMat, 40); im.frustumCulled = false; im.count = 0; scene.add(im); return im; });
// telephone poles (code): a post, a crossarm, two insulators — one geometry, instanced; the wires are a line strip
function poleGeo() {
  const parts = [], add = (g, x, y, z, rz = 0) => { g.rotateZ(rz); g.translate(x, y, z); parts.push(g.toNonIndexed()); };
  add(new THREE.CylinderGeometry(0.11, 0.16, 8.6, 6), 0, 4.3, 0); add(new THREE.BoxGeometry(2.6, 0.16, 0.16), 0, 7.7, 0); add(new THREE.BoxGeometry(1.5, 0.12, 0.12), 0, 6.9, 0);
  for (const x of [-1.15, 1.15]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 5), x, 7.9, 0);
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return geo;
}
const poles = new THREE.InstancedMesh(poleGeo(), new THREE.MeshStandardMaterial({ color: '#5a3b2e', roughness: 1 }), 24); poles.castShadow = true; poles.frustumCulled = false; scene.add(poles);
const POLE_EVERY = 4, WIRE_SEG = 6, wirePos = new Float32Array(24 * 2 * WIRE_SEG * 2 * 3);
const wires = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#3a2630', transparent: true, opacity: 0.8 }));
wires.geometry.setAttribute('position', new THREE.BufferAttribute(wirePos, 3)); wires.frustumCulled = false; scene.add(wires);

// ---------------------------------------------------------------- the open stretches: guardrail, ranch fence, reflector posts, old billboards, and the signs that count the miles home
const SIDE_N = 480, mkIM = (geo, mat, n, shadow) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = !!shadow; im.receiveShadow = true; scene.add(im); return im; };
const steel = new THREE.MeshStandardMaterial({ color: '#c4c8cf', roughness: 0.42, metalness: 0.55 }), wood = new THREE.MeshStandardMaterial({ color: '#7a5a44', roughness: 1 }), reflMat = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2a', emissiveIntensity: 0.5, roughness: 0.4 });
const railIM = mkIM(new THREE.BoxGeometry(0.07, 0.32, STEP * 1.03), steel, SIDE_N), railPostIM = mkIM(new THREE.BoxGeometry(0.13, 0.78, 0.13), new THREE.MeshStandardMaterial({ color: '#6c6a70', roughness: 0.8 }), SIDE_N);
const fenceRailIM = mkIM(new THREE.BoxGeometry(0.06, 0.11, STEP * 1.03), wood, SIDE_N * 2), fencePostIM = mkIM(new THREE.BoxGeometry(0.15, 1.3, 0.15), wood, SIDE_N, true);
const reflPostIM = mkIM(new THREE.BoxGeometry(0.1, 0.95, 0.04), new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.7 }), 140), reflDotIM = mkIM(new THREE.BoxGeometry(0.11, 0.16, 0.05), reflMat, 140);
function boardTex(draw) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); draw(g); let sd = 3; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,240,220' : '60,40,30'},${R() * 0.13})`; g.fillRect(R() * 512, R() * 256, 2 + R() * 26, 1 + R() * 3); }      // sun-bleached and scuffed
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const F1 = '800 78px -apple-system, "Helvetica Neue", Arial, sans-serif', F2 = '700 30px -apple-system, "Helvetica Neue", Arial, sans-serif', txt = (g, f, col, s, x, y) => { g.font = f; g.fillStyle = col; g.textAlign = 'center'; g.fillText(s, x, y); };
const BOARDS = [      // every name here is made up
  (g) => { g.fillStyle = '#f1e2c2'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c8402e'; g.fillRect(0, 0, 512, 26); g.fillRect(0, 230, 512, 26); txt(g, F1, '#c8402e', 'MAE\u2019S DINER', 256, 128); txt(g, F2, '#3a2a22', 'PIE ALL DAY  \u00b7  12 MI AHEAD', 256, 192); },
  (g) => { g.fillStyle = '#1f6f6a'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#f3ead2'; g.lineWidth = 8; g.strokeRect(14, 14, 484, 228); txt(g, F1.replace('78', '66'), '#f3ead2', 'DUSTY\u2019S TIRES', 256, 122); txt(g, F2, '#f6c453', '& TOWING  \u00b7  OPEN LATE', 256, 186); },
  (g) => { g.fillStyle = '#f2c84b'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#2f6b3c'; g.fillRect(52, 56, 34, 160); g.fillRect(22, 104, 30, 22); g.fillRect(22, 84, 18, 40); g.fillRect(86, 126, 30, 22); g.fillRect(100, 100, 18, 46); txt(g, F1.replace('78', '50'), '#2a2a2a', 'SEE THE GIANT', 318, 100); txt(g, F1.replace('78', '70'), '#c8402e', 'CACTUS', 318, 168); txt(g, F2.replace('30', '24'), '#2a2a2a', '9 MI  \u00b7  FREE PARKING', 318, 214); },
  (g) => { g.fillStyle = '#232a5c'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ff8a5c'; g.beginPath(); g.arc(256, 300, 170, 0, 7); g.fill(); txt(g, F1, '#fff3da', 'KRTZ 98.7', 256, 118); txt(g, F2, '#fff3da', 'THE DESERT\u2019S OLDIES', 256, 176); }];
const boardMats = [], boardLit = new THREE.MeshStandardMaterial({ color: '#2a2622', emissive: '#ffd9a0', emissiveIntensity: 0, roughness: 0.6 });
const postMat = new THREE.MeshStandardMaterial({ color: '#4a3a32', roughness: 1 }), boards = BOARDS.map((d) => { const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(9.4, 4.9, 0.22), postMat, 0, 6.6, -0.14); { const t = boardTex(d), bm = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffcf9a', emissiveIntensity: 0, roughness: 0.9 }); boardMats.push(bm); add(new THREE.PlaneGeometry(9, 4.5), bm, 0, 6.6, 0).castShadow = false; } for (const x of [-2.6, 0, 2.6]) { add(new THREE.BoxGeometry(0.07, 0.07, 1.0), postMat, x, 9.2, 0.42).castShadow = false; add(new THREE.BoxGeometry(0.5, 0.12, 0.22), boardLit, x, 9.14, 0.9).castShadow = false; } g.scale.setScalar(1.25); for (const x of [-3.2, 3.2]) add(new THREE.BoxGeometry(0.34, 6.6, 0.34), postMat, x, 2.4, -0.3); g.visible = false; scene.add(g); return g; });
const mileSigns = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 192; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.6 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.16), mat); p.position.set(0, 3.5, 0); const b = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.26, 0.08), steel); b.position.set(0, 3.5, -0.06); b.castShadow = true; g.add(p, b);
  for (const x of [-1.2, 1.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), steel); m.position.set(x, 1.7, -0.14); m.castShadow = true; g.add(m); } g.scale.setScalar(1.5); g.visible = false; scene.add(g); return { g, c, tex, mat, s: -1 }; });
function setMileSign(k, s, miles) { const m = mileSigns[k]; if (s < 0) { m.g.visible = false; m.s = -1; return; } const g = m.c.getContext('2d'); g.fillStyle = '#1d6b45'; g.fillRect(0, 0, 320, 192); g.strokeStyle = '#f4f1e6'; g.lineWidth = 7; g.beginPath(); g.roundRect(9, 9, 302, 174, 16); g.stroke();
  g.fillStyle = '#f4f1e6'; g.textAlign = 'left'; g.font = '700 44px -apple-system, "Helvetica Neue", Arial, sans-serif'; g.fillText('HOME', 30, 112); g.textAlign = 'right'; g.font = '800 92px -apple-system, "Helvetica Neue", Arial, sans-serif'; g.fillText(String(miles), 292, 128); g.font = '600 24px -apple-system, "Helvetica Neue", Arial, sans-serif'; g.fillText('miles', 292, 164); m.tex.needsUpdate = true;
  roadAt(s, A); const u = HW + 5.6, x = A.x + A.rx * u, z = A.z + A.rz * u; m.g.position.set(x, terrainH(x, z, u, A.y) - 0.1, z); m.g.rotation.y = -A.th - 0.16; m.g.visible = true; m.s = s; m.miles = miles; }
function buildRoadside(i0) { let nr = 0, nf = 0, nfr = 0, np = 0; const put = (im, k, x, y, z, ry) => im.setMatrixAt(k, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)));
  reflMat.emissiveIntensity = 0.45 + night * 2.4; for (const m of mileSigns) m.mat.emissiveIntensity = 0.1 + night * 0.5;
  for (let r = 0; r < ROWS - 1; r++) { const i = i0 + r, s = (i + 0.5) * STEP; roadAt(s, A); const ry = Math.PI - A.th;
    for (let side = -1; side <= 1; side += 2) { if (side > 0 && Math.abs(s - run.s1) < 135) continue; const open = canyonK(s, side) < 0.03, zone = hash(Math.floor(s / 240), side + 11, 3);
      if (open && zone < 0.4 && nr < SIDE_N) { const u = side * (HW + 4.5), x = A.x + A.rx * u, z = A.z + A.rz * u, y = terrainH(x, z, u, A.y); put(railIM, nr, x, y + 0.6, z, ry); put(railPostIM, nr, x + A.rx * side * 0.1, y + 0.3, z + A.rz * side * 0.1, ry); nr++; }
      else if (open && zone < 0.66 && nf < SIDE_N) { const u = side * (HW + 11), x = A.x + A.rx * u, z = A.z + A.rz * u, y = terrainH(x, z, u, A.y); put(fencePostIM, nf, x, y + 0.6, z, ry); put(fenceRailIM, nfr++, x, y + 0.5, z, ry); put(fenceRailIM, nfr++, x, y + 0.98, z, ry); nf++; }
      if (i % 8 === 0 && np < 140 && !(open && zone < 0.4)) { const u = side * (HW + 3.95), x = A.x + A.rx * u, z = A.z + A.rz * u, y = terrainH(x, z, u, A.y); put(reflPostIM, np, x, y + 0.42, z, ry); put(reflDotIM, np, x - Math.sin(A.th) * 0.03, y + 0.74, z + Math.cos(A.th) * 0.03, ry); np++; } } }
  railIM.count = railPostIM.count = nr; fencePostIM.count = nf; fenceRailIM.count = nfr; reflPostIM.count = reflDotIM.count = np; for (const im of [railIM, railPostIM, fencePostIM, fenceRailIM, reflPostIM, reflDotIM]) im.instanceMatrix.needsUpdate = true;
  for (const b of boards) b.visible = false; const c0 = Math.floor(i0 * STEP / 300);
  for (let c = c0; c <= c0 + 3; c++) { if (c < 0) continue; let side = hash(c, 5, 3) < 0.5 ? -1 : 1, s = c * 300 + 40 + hash(c, 5, 2) * 200; if (canyonK(s, side) > 0.03) side = -side; if (s < i0 * STEP + 30 || s > (i0 + ROWS) * STEP || canyonK(s, side) > 0.03 || Math.abs(s - run.s1) < 260 || (run.leg === LAST && !FREE && run.s1 - s < 1300)) continue;
    roadAt(s, A); const u = side * (HW + 10), x = A.x + A.rx * u, z = A.z + A.rz * u, b = boards[((c % 4) + 4) % 4]; b.position.set(x, terrainH(x, z, u, A.y) - 0.3, z); b.rotation.y = -A.th - side * 0.42; b.visible = true; b.userData.s = s; } }
let INST = null;      // filled once the models are in
const A = {}, B = {};
function rebuild(i0) {
  ensure(i0 + ROWS + 2);
  // --- ground and road rows
  const c = new THREE.Color(), sandA = new THREE.Color('#d99a62'), sandB = new THREE.Color('#c27a4c'), gravel = new THREE.Color('#9a7462');
  for (let r = 0; r < ROWS; r++) { const i = i0 + r, s = i * STEP; roadAt(s, A);
    for (let k = 0; k < NC; k++) { const u = COLS[k], x = A.x + A.rx * u, z = A.z + A.rz * u, o = (r * NC + k) * 3;
      tPos[o] = x; tPos[o + 1] = terrainH(x, z, u, A.y); tPos[o + 2] = z;
      const n = 0.5 + 0.5 * Math.sin(x / 37 + Math.sin(z / 53) * 2) * Math.sin(z / 29 + 1.7); c.copy(sandA).lerp(sandB, n * 0.8 + hash(i, k) * 0.2); if (Math.abs(u) < HW + 2) c.lerp(gravel, 0.55);
      tCol[o] = c.r; tCol[o + 1] = c.g; tCol[o + 2] = c.b; }
    for (let k = 0; k < 2; k++) { const u = k ? HW : -HW, o = (r * 2 + k) * 3; rPos[o] = A.x + A.rx * u; rPos[o + 1] = A.y; rPos[o + 2] = A.z + A.rz * u; rUv[(r * 2 + k) * 2] = k; rUv[(r * 2 + k) * 2 + 1] = r / BLOCK; } }
  tGeo.attributes.position.needsUpdate = tGeo.attributes.color.needsUpdate = true; tGeo.computeVertexNormals();
  { const n = tGeo.attributes.normal.array; for (let i = 1; i < n.length; i += 3) if (n[i] < 0) { n[i - 1] *= -1; n[i] *= -1; n[i + 1] *= -1; } }
  rGeo.attributes.position.needsUpdate = rGeo.attributes.uv.needsUpdate = true; globalThis.__s1 = run.s1; globalThis.__home = run.leg === LAST; buildWalls(i0); buildRoadside(i0);
  if (!INST) return;
  // --- roadside things, placed by a hash of their cell so they are always the same when you come back to them
  const c0 = Math.floor(i0 / BLOCK), cells = Math.floor(ROWS / BLOCK) - 1; for (const k in INST) INST[k].begin();
  let np = 0, nw = 0;
  for (let ci = c0; ci < c0 + cells; ci++) { const s0 = ci * BLOCK * STEP;
    for (let side = -1; side <= 1; side += 2) { const hs = side + 2;
      const put = (inst, k, uMin, uSpan, hMin, hSpan, fat = 1) => { const s = s0 + hash(ci, hs, k) * 12, r = hash(ci, hs, k + 50), u = side * (uMin + r * r * uSpan); if (side > 0 && Math.abs(s - run.s1) < 100 && Math.abs(u) < HW + 32) return;      // keep the gas station's lot clear
        if (canyonK(s, side) > 0.03 && Math.abs(u) > HW + 3.6) return;      // nothing grows inside the rock
        roadAt(s, A); const x = A.x + A.rx * u, z = A.z + A.rz * u, h = hMin + hash(ci, hs, k + 90) * hSpan;
        inst.add(x, terrainH(x, z, u, A.y) - 0.05 * h, z, h * fat, h, h * fat, hash(ci, hs, k + 130) * 6.28, (hash(ci, hs, k + 170) - 0.5) * 0.12); };
      put(INST.bush, 1, HW + 2.5, 70, 0.45, 0.7, 1.5); put(INST.bush, 2, HW + 4, 90, 0.5, 0.9, 1.4); if (hash(ci, hs, 3) < 0.6) put(INST.bushL, 3, HW + 6, 60, 0.9, 0.9, 1.2);
      if (hash(ci, hs, 4) < 0.42) put(INST.cactus, 4, HW + 4.5, 55, 3.0, 3.2); if (hash(ci, hs, 5) < 0.2) put(INST.cactus, 5, HW + 20, 80, 2.4, 2.5);
      if (hash(ci, hs, 6) < 0.4) put(INST.rockS, 6, HW + 3, 50, 0.4, 0.8, 1.3); if (hash(ci, hs, 7) < 0.16) put(INST.rockL, 7, HW + 10, 70, 1.0, 2.2, 1.6); if (hash(ci, hs, 8) < 0.09) put(INST.rockT, 8, HW + 16, 80, 3.0, 5.0); }
    if (ci % POLE_EVERY === 0 && np < 24 && canyonK(ci * BLOCK * STEP, 1) < 0.03 && canyonK((ci + POLE_EVERY) * BLOCK * STEP, 1) < 0.03) { const u = HW + 6.5, at = (cc, o) => { roadAt(cc * BLOCK * STEP, o); o.px = o.x + o.rx * u; o.pz = o.z + o.rz * u; o.py = terrainH(o.px, o.pz, u, o.y) - 0.3; return o; };
      at(ci, A); at(ci + POLE_EVERY, B); const ry = -A.th;
      poles.setMatrixAt(np++, _m.compose(_v.set(A.px, A.py, A.pz), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)));
      for (const off of [-1.15, 1.15]) for (let k = 0; k < WIRE_SEG; k++) for (let e = 0; e < 2; e++) { const t = (k + e) / WIRE_SEG, sag = 4 * t * (1 - t) * 1.1;
        wirePos[nw++] = lerp(A.px + A.rx * off, B.px + B.rx * off, t); wirePos[nw++] = lerp(A.py, B.py, t) + 8.0 - sag; wirePos[nw++] = lerp(A.pz + A.rz * off, B.pz + B.rz * off, t); } } }
  for (const k in INST) INST[k].end(); poles.count = np; poles.instanceMatrix.needsUpdate = true; wires.geometry.setDrawRange(0, nw / 3); wires.geometry.attributes.position.needsUpdate = true;
  // --- mesas on the horizon (one cell = 96 m of road)
  const mc0 = Math.floor(i0 * STEP / 96) - 2, cnt = mesas.map(() => 0);
  for (let mc = mc0; mc < mc0 + 15; mc++) for (let side = -1; side <= 1; side += 2) { const hs = side + 7; if (run.leg === LAST && !FREE && Math.abs(mc * 96 - run.s1) < 1500 && (side > 0 || Math.abs(mc * 96 - run.s1) < 500)) continue; if (mc < 0 || hash(mc, hs, 0) > 0.72) continue;
    const s = mc * 96 + hash(mc, hs, 1) * 96, far01 = hash(mc, hs, 2), u = side * (170 + far01 * 560), v = Math.floor(hash(mc, hs, 3) * 5.999), spire = v > 3;
    const R = spire ? 16 + hash(mc, hs, 4) * 22 : 45 + far01 * 60 + hash(mc, hs, 4) * 50, H = (spire ? 50 : 36) + hash(mc, hs, 5) * 55 + far01 * 30;
    roadAt(s, A); const x = A.x + A.rx * u, z = A.z + A.rz * u; let ok = true;
    for (let ss = Math.max(0, s - 900); ss < s + 900 && ok; ss += 45) { roadAt(ss, B); if (Math.hypot(B.x - x, B.z - z) < R * 1.5 + 40) ok = false; }
    if (!ok || cnt[v] >= 40) continue;
    mesas[v].setMatrixAt(cnt[v]++, _m.compose(_v.set(x, G(x, z) - 3, z), _q.setFromEuler(_e.set(0, hash(mc, hs, 6) * 6.28, 0)), _s.set(R, H, R * (0.7 + hash(mc, hs, 7) * 0.6)))); }
  mesas.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; });
}

// ---------------------------------------------------------------- the car
const car = { s: 90, d: 0, dv: 0, v: 26, target: 0, slip: 0, roll: 0, pitch: 0, yaw: 0, steer: 0, spin: 0, bounce: 0, bv: 0, off: 0, aLat: 0, dist: 0, skid: 0, spinA: 0, spinV: 0 };
const carRoot = new THREE.Group(), chassis = new THREE.Group(); carRoot.add(chassis); scene.add(carRoot);
const wheels = []; const CAR_SCALE = 2.0; let myLights = [];
const head = new THREE.SpotLight('#ffd8a6', 0, 110, 0.5, 1, 1.5); head.position.set(0, 1.5, 1.6); head.target.position.set(0, -1.5, 34); carRoot.add(head, head.target);   // headlights: only lit once it gets dark
// the truck is what you look at all game, and the model is blocky — so it gets the light: a soft reflection of the evening sky on paint and glass, and a dark contact patch under it
const carMats = []; let _env = null;
function skyEnv() { if (_env) return _env; const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 24, 16), col = [], p = geo.attributes.position, c = new THREE.Color();
  const lo = new THREE.Color('#5a3a2c'), hz = new THREE.Color('#ffb46e'), up = new THREE.Color('#5b6fb5');
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 10, glow = Math.max(0, p.getZ(i) / 10); if (h < 0) c.copy(hz).lerp(lo, Math.min(1, -h * 4)); else c.copy(hz).lerp(up, Math.min(1, h * 1.6)); c.multiplyScalar(1 + glow * glow * (1 - Math.abs(h)) * 1.4); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); _env = pm.fromScene(sc, 0.02).texture; pm.dispose(); geo.dispose(); return _env; }
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(20,8,14,.62)'); g.addColorStop(0.6, 'rgba(20,8,14,.4)'); g.addColorStop(1, 'rgba(20,8,14,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.renderOrder = 1; scene.add(m); return m; })();
const CS = 1.2, WHEEL = /^Wheel_[FR][LR]$/;      // the CC0 cars are 4.2 m long as modelled; the lanes were laid out for something a little bigger
// make a loaded car look like a car: clear-coated paint and glass that mirror the evening sky, chrome, lamps that glow
function dress(g, hero) { const lamps = [];
  g.traverse((o) => { if (o.name === 'Shadow') { o.visible = false; return; } if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const m = o.material, n = m.name; let nm;
    if (n === 'Body') nm = new THREE.MeshPhysicalMaterial({ map: m.map, color: m.color, roughness: 0.42, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.14, envMap: skyEnv(), envMapIntensity: 1.1 });
    else if (n === 'Glass') nm = new THREE.MeshPhysicalMaterial({ color: '#1a2030', roughness: 0.06, metalness: 0.2, envMap: skyEnv(), envMapIntensity: 1.9, transparent: true, opacity: 0.86 });
    else if (n === 'Chrome') nm = new THREE.MeshStandardMaterial({ color: '#e8e8ee', roughness: 0.22, metalness: 1, envMap: skyEnv(), envMapIntensity: 1.3 });
    else if (n === 'Taillights') { nm = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.4, emissive: '#ff2a12', emissiveMap: m.map, emissiveIntensity: 0.9 }); lamps.push(nm); }
    else if (n === 'Headlights') nm = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.3, emissive: '#fff0c8', emissiveMap: m.map, emissiveIntensity: 0.25 });
    else { m.metalness = 0; m.roughness = n === 'Wheel' ? 0.6 : 0.75; return; }
    nm.name = n; o.material = nm; if (n !== 'Taillights' && n !== 'Headlights') carMats.push(nm); });
  const sh = []; g.traverse((o) => { if (o.name === 'Shadow') sh.push(o); }); for (const o of sh) o.removeFromParent();
  return lamps; }
let myLamps = [];
async function buildCar() {
  const g = (await load('street_wagon_rapadura')).scene; g.scale.setScalar(CS); myLamps = dress(g, true);
  new THREE.TextureLoader().load('./models/street_wagon_rapadura_body.webp', (t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; g.parent && carRoot.traverse((o) => { if (o.isMesh && o.material.name === 'Body') { o.material.map = t; o.material.needsUpdate = true; } }); });
  carRoot.add(g); g.updateMatrixWorld(true);
  const roof = new THREE.Box3().setFromObject(g).max.y;
  for (const o of [...g.children]) { if (WHEEL.test(o.name)) { o.rotation.order = 'YXZ'; wheels.push(o); } else chassis.attach(o); }
  // what he left with, three years ago: a suitcase, a duffel and a rolled blanket strapped to the roof rack
  const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), add = (geo, mat, x, y, z, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, roof + y, z); m.rotation.set(0, ry, rz); m.castShadow = true; chassis.add(m); return m; };
  const rack = M('#2a2a30', 0.5); for (const z of [-1.55, -0.2]) add(new THREE.BoxGeometry(1.5, 0.05, 0.06), rack, 0, 0.03, z); for (const x of [-0.72, 0.72]) add(new THREE.BoxGeometry(0.05, 0.05, 1.5), rack, x, 0.03, -0.87);
  add(new RoundedBoxGeometry(0.78, 0.3, 1.02, 3, 0.06), M('#8a5a3a'), -0.26, 0.2, -1.0, 0.05); add(new THREE.BoxGeometry(0.8, 0.31, 0.06), M('#3a2a22'), -0.26, 0.2, -0.8, 0.05); add(new THREE.BoxGeometry(0.8, 0.31, 0.06), M('#3a2a22'), -0.26, 0.2, -1.2, 0.05);
  add(new RoundedBoxGeometry(0.5, 0.34, 0.86, 3, 0.15), M('#4f6a5a'), 0.38, 0.22, -1.12, -0.08); { const b = add(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 12), M('#c8463a', 0.95), 0.05, 0.2, -0.3, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.156, 0.156, 0.1, 12), M('#f0e2c8'), -0.3, 0.2, -0.3, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.156, 0.156, 0.1, 12), M('#f0e2c8'), 0.4, 0.2, -0.3, 0, Math.PI / 2); }
  myLights = [];      // no glow sprites on our own car: the lamps themselves light up (a sprite behind the bumper drifts off the car when it yaws)
}
// dust: soft points, thrown up by the rear wheels when they slide or leave the tarmac
const DUST = 170, dPos = new Float32Array(DUST * 3), dDat = new Float32Array(DUST * 2), dust = [];
for (let i = 0; i < DUST; i++) dust.push({ life: 0, max: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, size: 1 });
const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('dat', new THREE.BufferAttribute(dDat, 2));
const dustPts = new THREE.Points(dGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, col: { value: new THREE.Color('#e9bb8c') } },
  vertexShader: 'attribute vec2 dat; uniform float px; varying float a; void main(){ a = dat.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = dat.x * px * 0.62 / -mv.z; }',
  fragmentShader: 'uniform vec3 col; varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float k = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(col, k * k * a * 0.55); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }));
dustPts.frustumCulled = false; scene.add(dustPts); let dustI = 0;
function puff(x, y, z, vx, vz, size, life, sub) { if (!sub) { puff(x - vx * 0.05, y + 0.1, z - vz * 0.05, vx * 0.75, vz * 0.75, size * 0.78, life * 0.85, 1); puff(x - vx * 0.1, y + 0.22, z - vz * 0.1, vx * 0.5, vz * 0.5, size * 0.6, life * 0.7, 1); } const p = dust[dustI = (dustI + 1) % DUST]; p.x = x; p.y = y; p.z = z; p.vx = vx + (Math.random() - 0.5) * 2; p.vz = vz + (Math.random() - 0.5) * 2; p.vy = 0.8 + Math.random() * 1.4; p.size = size * (0.7 + Math.random() * 0.6); p.life = p.max = life * (0.7 + Math.random() * 0.6); }
// skid marks: a ring buffer of dark quads laid on the tarmac
const SK = 260, skPos = new Float32Array(SK * 12), skCol = new Float32Array(SK * 16), skGeo = new THREE.BufferGeometry();
{ const idx = []; for (let i = 0; i < SK; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } skGeo.setIndex(idx); skGeo.setAttribute('position', new THREE.BufferAttribute(skPos, 3)); skGeo.setAttribute('color', new THREE.BufferAttribute(skCol, 4)); }
const skids = new THREE.Mesh(skGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
skids.frustumCulled = false; scene.add(skids); let skI = 0; const skLast = [null, null];
function skidQuad(w, x, y, z, rx, rz, alpha) { const L = skLast[w]; skLast[w] = { x, y, z, rx, rz, alpha }; if (!L) return; const o = skI * 12, c = skI * 16, hw = 0.15; skI = (skI + 1) % SK;
  const P = [[L.x - L.rx * hw, L.y, L.z - L.rz * hw, L.alpha], [L.x + L.rx * hw, L.y, L.z + L.rz * hw, L.alpha], [x - rx * hw, y, z - rz * hw, alpha], [x + rx * hw, y, z + rz * hw, alpha]];
  P.forEach((p, k) => { skPos[o + k * 3] = p[0]; skPos[o + k * 3 + 1] = p[1] + 0.03; skPos[o + k * 3 + 2] = p[2]; skCol[c + k * 4] = 0.07; skCol[c + k * 4 + 1] = 0.06; skCol[c + k * 4 + 2] = 0.07; skCol[c + k * 4 + 3] = p[3]; });
  skGeo.attributes.position.needsUpdate = skGeo.attributes.color.needsUpdate = true; }

// ---------------------------------------------------------------- the run: legs between gas stations, traffic, fuel
const TUNE = { legLen: 2100, legGrow: 250, tank: 62, canEvery: 330, canFuel: 0.4, rowGap: 96, rowGapMin: 54, pair: 0.22, trafficV: 18.5, cruise: 31, crashClosing: 7 };
const run = { state: 'boot', leg: 1, s0: 0, s1: 1e9, fuel: 1, passed: 0, close: 0, scrapes: 0, boost: 0, t: 0, wide: false, card: '', dist0: 0, cans: 0 };
const cars = [], cans = [], trafficSrc = [];
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const tailMat = new THREE.SpriteMaterial({ map: glowTex, color: '#ff2a1a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
function tailLights(root, parent) {      // two red glows on the back of a car — they keep the cars ahead readable against the low sun
  const box = new THREE.Box3().setFromObject(root), out = [];
  for (const sx of [-1, 1]) { const sp = new THREE.Sprite(tailMat); sp.position.set(sx * (box.max.x - box.min.x) * 0.3, lerp(box.min.y, box.max.y, 0.47), box.min.z - 0.05); parent.worldToLocal(sp.position); parent.add(sp); out.push(sp); }
  return out;
}
function trafficCar(src) {
  const g = src.clone(true); g.scale.setScalar(CS); const wheels = []; g.traverse((o) => { if (WHEEL.test(o.name)) wheels.push(o); });
  const holder = new THREE.Group(); holder.add(g); scene.add(holder); holder.updateMatrixWorld(true);
  return { g: holder, wheels, lights: tailLights(g, holder), s: 0, d: 0, v: 0, spin: 0, wob: 0, cool: 0, passed: false, touched: false };
}
// fuel can: a red jerrycan that turns slowly over a warm ring
function canMesh() {
  const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: '#e0432c', roughness: 0.5, emissive: '#5a1408', emissiveIntensity: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: '#2b2630', roughness: 0.6 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 1.25, 0.5, 3, 0.12), red); body.position.y = 0.62; g.add(body);
  for (const x of [-0.3, 0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), red); p.position.set(x * 0.9, 1.36, 0); g.add(p); }
  const bar = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.12, 0.14, 2, 0.05), red); bar.position.y = 1.54; g.add(bar);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.36, 10), dark); sp.position.set(0.42, 1.38, 0); sp.rotation.z = -0.6; g.add(sp);
  { const drop = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.4, emissive: '#ffcf70', emissiveIntensity: 0.5 })); drop.scale.set(1, 1.25, 0.2); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 10), drop.material); tip.scale.z = 0.2; tip.position.y = 0.3; drop.add(tip); for (const z of [0.26, -0.26]) { const d = drop.clone(); d.position.set(0, 0.56, z); g.add(d); } }      // a fuel drop on each face: something to pick up, not something to avoid
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb44a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); ring.scale.set(2.6, 2.6, 1); ring.position.y = 0.7; g.add(ring);
  const holder = new THREE.Group(); holder.add(g); g.scale.setScalar(1.0); holder.visible = false; scene.add(holder); return { holder, spin: g };
}
const canPool = [];
// the gas station (code, in the scenery's colours): canopy, two pumps, a little store, and a tall sign you see from far off
const station = new THREE.Group(), signPost = new THREE.Group(); station.visible = signPost.visible = false; scene.add(station, signPost);
const lamps = [], nightGlow = [];
{ const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o }), cream = M('#f1dcb8'), red = M('#cf3a2e'), teal = M('#1fa58b'), dark = M('#2c2f34'), white = M('#f4f1ea'), steel = M('#aab3b9', { roughness: 0.5 });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const CX = HW + 7.2;
  add(station, new RoundedBoxGeometry(13.5, 0.55, 9.5, 3, 0.12), cream, CX, 5.6, 0); add(station, new RoundedBoxGeometry(13.7, 0.3, 9.7, 2, 0.08), red, CX, 5.6, 0);
  for (const x of [-5.6, 5.6]) for (const z of [-3.6, 3.6]) add(station, new THREE.CylinderGeometry(0.16, 0.2, 5.4, 8), white, CX + x, 2.7, z);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe9b0', emissiveIntensity: 0.4 }); lamps.push(lampMat);
  for (const x of [-3.2, 3.2]) add(station, new THREE.BoxGeometry(3.4, 0.08, 1.2), lampMat, CX + x, 5.3, 0).castShadow = false;
  for (const x of [-3.2, 3.2]) { const m = new THREE.SpriteMaterial({ map: glowTex, color: '#ffd596', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }); m.userData.o = 0.6; nightGlow.push(m); const sp = new THREE.Sprite(m); sp.position.set(CX + x, 5.0, 0); sp.scale.set(8.5, 4.6, 1); station.add(sp); }      // the canopy lights bloom into the dark
  { const m = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffb46a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 }); m.userData.o = 0.42; nightGlow.push(m); const pl = new THREE.Mesh(new THREE.PlaneGeometry(26, 19), m); pl.rotation.x = -Math.PI / 2; pl.position.set(CX, 0.09, 0); station.add(pl); }      // and pool on the forecourt
  for (const z of [-2.2, 2.2]) { add(station, new RoundedBoxGeometry(1.5, 0.22, 3.0, 2, 0.06), M('#bdb6ad'), CX + 2.4, 0.11, z);
    add(station, new RoundedBoxGeometry(0.8, 1.7, 0.6, 3, 0.1), red, CX + 2.4, 1.05, z); add(station, new RoundedBoxGeometry(0.84, 0.36, 0.64, 2, 0.08), white, CX + 2.4, 1.98, z);
    add(station, new THREE.BoxGeometry(0.06, 0.5, 0.38), dark, CX + 1.98, 1.4, z); add(station, new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), dark, CX + 2.0, 0.85, z + 0.36); }
  add(station, new RoundedBoxGeometry(11, 4.4, 7, 3, 0.15), cream, CX + 13.5, 1.5, -1); add(station, new RoundedBoxGeometry(11.4, 0.45, 7.4, 2, 0.1), teal, CX + 13.5, 3.75, -1);
  const winMat = new THREE.MeshStandardMaterial({ color: '#bfe3f5', emissive: '#ffd98a', emissiveIntensity: 0.25, roughness: 0.3 }); lamps.push(winMat);
  add(station, new THREE.BoxGeometry(0.1, 1.7, 4.2), winMat, CX + 7.96, 1.8, -1.6).castShadow = false; add(station, new THREE.BoxGeometry(0.1, 2.4, 1.1), teal, CX + 7.96, 1.2, 1.9);
  // the sign
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#cf3a2e'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f4f1ea'; g.fillRect(14, 14, 484, 228); g.fillStyle = '#cf3a2e'; g.fillRect(26, 26, 460, 204);
  g.fillStyle = '#fff8ea'; g.font = '800 170px -apple-system, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GAS', 256, 136);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const signMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.7 }); lamps.push(signMat);
  add(signPost, new THREE.CylinderGeometry(0.2, 0.26, 13, 8), steel, 0, 6.5, 0); add(signPost, new RoundedBoxGeometry(6.4, 3.3, 0.4, 2, 0.1), white, 0, 12.6, 0); const face = add(signPost, new THREE.PlaneGeometry(6.0, 3.0), signMat, 0, 12.6, 0.22); face.castShadow = false; const back = add(signPost, new THREE.PlaneGeometry(6.0, 3.0), signMat, 0, 12.6, -0.22); back.rotation.y = Math.PI; back.castShadow = false; }
const apronGeo = new THREE.BufferGeometry(), AP_ROWS = 34, apPos = new Float32Array(AP_ROWS * 2 * 3);
{ const idx = [], nor = new Float32Array(AP_ROWS * 6); for (let r = 0; r < AP_ROWS - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < AP_ROWS * 2; i++) nor[i * 3 + 1] = 1;
  apronGeo.setIndex(idx); apronGeo.setAttribute('position', new THREE.BufferAttribute(apPos, 3)); apronGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); }
const apron = new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({ color: '#8b8488', roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); apron.receiveShadow = true; apron.frustumCulled = false; apron.visible = false; scene.add(apron);
// ---------------------------------------------------------------- the story: the road home. Five stretches; a line or two at each stop.
const LAST = 5;
const STORY = { 1: 'I told him I\u2019d never come back. I meant it, too.', 2: 'Found a photo behind the visor. The day we fixed this car. He kept it running. I just drove it away.', 3: 'I\u2019ve got a whole speech ready. I keep practicing it.', 4: 'Second voicemail: \u201cI still watch the road at sundown. Habit, I guess.\u201d', 5: 'I never got to finish the speech.' };
const HOME_MI = [212, 164, 113, 58, 9];      // what the story says is left at the start of each stretch
function caption(kicker, text, secs) { const el = $('story'); if (!el) return; el.firstElementChild.textContent = kicker; el.lastElementChild.textContent = text; el.classList.add('show'); clearTimeout(caption.t); caption.t = setTimeout(() => el.classList.remove('show'), secs * 1000); }
// home: a house on a hill against the night sky, one porch light, and somebody who has been watching the road
const home = new THREE.Group(); home.visible = false; scene.add(home); let beacon = null, halo = null; const homeLamp = new THREE.PointLight('#ffb463', 0, 46, 1.6);
const HX = HW + 56, HY = 15, hillY = (x, z) => Math.max(0, HY * Math.exp(-Math.pow(Math.max(0, Math.hypot(x - HX - 2, z) - 12) / 20, 2)) - 0.8) + (Math.hypot(x - HX - 2, z) <= 12 ? 0 : 0);
const seq = { run: 0, stop: -1, door: 0, son: 0, hug: 0, P: [], L: 0 };      // the reunion: he runs down, the door opens, they meet
const people = { dad: null, son: null };
{ const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }), add = (geo, mat, x, y, z, parent = home) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const X = HX, Y = HY - 0.8, wood = M('#e9dcc6'), roof = M('#7a3b34'), trim = M('#5a4636'), sand = M('#b77a50', { roughness: 1 });
  { const pts = []; for (let r = 0; r <= 62; r += 2) pts.push(new THREE.Vector2(Math.max(0.01, r), hillY(HX + 2 + r, 0))); const h = add(new THREE.LatheGeometry(pts, 40), sand, HX + 2, -0.02, 0); h.castShadow = false; }      // the hill
  { const n = 16, pos = [], idx = [], uv = []; for (let i = 0; i <= n; i++) { const x = lerp(HW + 9, X - 9.5, i / n), z = 2.4 + Math.sin(i / n * 3.1) * 2.2; for (const w of [-1.55, 1.55]) { pos.push(x, hillY(x, z + w) + 0.07, z + w); uv.push(w < 0 ? 0 : 1, i / n * 9); } if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x2 = c.getContext('2d'), gr = x2.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(150,104,72,0)'); gr.addColorStop(0.2, 'rgba(150,104,72,1)'); gr.addColorStop(0.8, 'rgba(150,104,72,1)'); gr.addColorStop(1, 'rgba(150,104,72,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
    for (const tx of [38, 90]) { const t = x2.createLinearGradient(tx - 11, 0, tx + 11, 0); t.addColorStop(0, 'rgba(92,60,42,0)'); t.addColorStop(0.5, 'rgba(92,60,42,0.85)'); t.addColorStop(1, 'rgba(92,60,42,0)'); x2.fillStyle = t; x2.fillRect(tx - 11, 0, 22, 128); } for (let k = 0; k < 70; k++) { x2.fillStyle = `rgba(${k % 2 ? 190 : 70},${k % 2 ? 150 : 46},${k % 2 ? 110 : 34},0.2)`; x2.fillRect(26 + hash(k, 1, 7) * 76, hash(k, 2, 7) * 128, 3, 2); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; const d = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); d.receiveShadow = true; home.add(d);
    const bulb = new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }), stake = M('#3a2c24'); for (let i = 1; i < n; i += 2) { const sd = (i >> 1) % 2 ? 1 : -1, x = lerp(HW + 9, X - 9.5, i / n), z = 2.4 + Math.sin(i / n * 3.1) * 2.2 + sd * 2.1, y = hillY(x, z); add(new THREE.BoxGeometry(0.09, 0.62, 0.09), stake, x, y + 0.31, z); add(new THREE.SphereGeometry(0.1, 8, 6), bulb, x, y + 0.68, z).castShadow = false;
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb060', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); gl.position.set(x, y + 0.5, z); gl.scale.set(2.6, 1.7, 1); home.add(gl); } }      // the drive, winding down
  add(new THREE.BoxGeometry(8.5, 3.6, 7), wood, X + 3, Y + 1.8, -1); { const r = add(new THREE.ConeGeometry(6.6, 2.6, 4), roof, X + 3, Y + 4.9, -1); r.rotation.y = Math.PI / 4; r.scale.set(1.05, 1, 0.92); } add(new THREE.BoxGeometry(0.7, 1.6, 0.7), trim, X + 5, Y + 5.3, 0.6);
  add(new THREE.BoxGeometry(2.6, 0.25, 7.4), trim, X - 2.4, Y + 0.12, -1); add(new THREE.BoxGeometry(2.9, 0.18, 7.8), roof, X - 2.3, Y + 3.2, -1); for (const z of [-4.4, 2.4]) add(new THREE.BoxGeometry(0.2, 3.1, 0.2), wood, X - 3.5, Y + 1.6, z);
  const win = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb45a', emissiveIntensity: 0.4, roughness: 0.4 }); lamps.push(win);
  add(new THREE.BoxGeometry(0.1, 1.5, 1.6), win, X - 1.28, Y + 2.0, -3.2).castShadow = false; add(new THREE.BoxGeometry(0.1, 1.5, 1.6), win, X - 1.28, Y + 2.0, 1.4).castShadow = false; add(new THREE.BoxGeometry(0.12, 2.3, 1.1), trim, X - 1.28, Y + 1.3, -0.9);
  add(new THREE.BoxGeometry(0.34, 0.36, 0.7), M('#8c2f27'), HW + 7.4, 1.28, 4.9); add(new THREE.BoxGeometry(0.12, 1.15, 0.12), trim, HW + 7.4, 0.56, 4.9); add(new THREE.BoxGeometry(0.03, 0.3, 0.16), M('#d8b24a'), HW + 7.2, 1.5, 5.1);   // mailbox, flag up
  add(new THREE.BoxGeometry(9.6, 0.22, 8.1), roof, X + 3, Y + 3.62, -1); for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.5, 0.16, 2.4), trim, X - 3.95 - k * 0.5, Y - 0.02 - k * 0.2, -0.9); for (const z of [-2.1, 0.3]) add(new THREE.BoxGeometry(0.16, 3.1, 0.16), wood, X - 3.5, Y + 1.6, z); add(new THREE.BoxGeometry(0.08, 0.1, 7), wood, X - 3.5, Y + 1.05, -1);
  { const bark = M('#2e211b'), leaf = M('#2c3a2a', { roughness: 1, flatShading: true }), tx = X + 1.5, tz = 8.2, ty = hillY(tx, tz); const tr = add(new THREE.CylinderGeometry(0.34, 0.6, 5.4, 7), bark, tx, ty + 2.6, tz); tr.rotation.z = 0.06; for (const [dx, dy, dz, r] of [[0, 7.2, 0, 3.3], [-2.3, 6.2, 0.6, 2.4], [2.2, 6.5, -0.5, 2.6], [0.4, 9.2, 0.3, 2.3], [-1.2, 8.4, -1.4, 2.0], [1.5, 5.4, 1.5, 1.8]]) { const b = add(new THREE.IcosahedronGeometry(r, 0), leaf, tx + dx, ty + dy, tz + dz); b.rotation.set(dx, dy, dz); b.scale.y = 0.8; } }      // the old tree by the house
  { const sp = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff9a48', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -4 })); const x0 = X - 9, x1 = X - 15; sp.position.set(X - 11, (hillY(x0, -0.9) + hillY(x1, -0.9)) / 2 + 0.25, -0.9); sp.rotation.set(-Math.PI / 2, 0, 0); sp.rotateY(Math.atan2(hillY(x0, -0.9) - hillY(x1, -0.9), x0 - x1)); home.add(sp); }      // the porch light spilling down the slope
  add(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false }), X - 2.4, Y + 2.9, -0.9).castShadow = false; homeLamp.position.set(X - 3.2, Y + 2.7, -0.9); home.add(homeLamp);
  const sm = (c, o) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: o }));
  beacon = sm('#ffc27a', 1); halo = sm('#ff9a4a', 0.35); for (const b of [beacon, halo]) { b.position.set(X - 2.6, Y + 2.9, -0.9); home.add(b); }
  seq.porch = new THREE.Vector3(X - 3.3, Y + 0.25, -0.9); }
async function loadPeople() {
  const [dg, sg] = await Promise.all([load('mini_male_d'), load('mini_male_a')]);
  const mkp = (gltf, h) => { const g = gltf.scene, box = new THREE.Box3().setFromObject(g), k = h / (box.max.y - box.min.y); g.scale.setScalar(k); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material.metalness = 0; o.frustumCulled = false; } });
    const holder = new THREE.Group(); holder.add(g); const mixer = new THREE.AnimationMixer(g), acts = {}; for (const c of gltf.animations) acts[c.name] = mixer.clipAction(c);
    const p = { holder, g, mixer, acts, cur: '', play(n) { if (this.cur === n || !acts[n]) return; const a = acts[n]; a.reset().fadeIn(0.25).play(); if (this.cur) acts[this.cur].fadeOut(0.25); this.cur = n; } }; p.play('idle'); return p; };
  people.dad = mkp(dg, 1.78); people.son = mkp(sg, 1.74); home.add(people.dad.holder); scene.add(people.son.holder); people.son.holder.visible = false; people.dad.holder.position.copy(seq.porch); people.dad.holder.rotation.y = -Math.PI / 2; }
const _hv = new THREE.Vector3(), _hw = new THREE.Vector3();
const camC = new THREE.Vector3(), _qc = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const meetLamp = new THREE.PointLight('#ffc48a', 0, 17, 1.4); scene.add(meetLamp);      // the porch light reaching them: without it he is a silhouette
function homeReset() { seq.hugK = 0; meetLamp.intensity = 0; if (people.dad) people.dad.g.rotation.x = people.son.g.rotation.x = 0; seq.run = 0; seq.stop = -1; seq.door = 0; seq.son = 0; seq.hug = 0; seq.P.length = 0; const d = chassis.getObjectByName('Door_L'); if (d) d.rotation.y = 0; if (people.son) people.son.holder.visible = false; if (people.dad) { people.dad.holder.position.copy(seq.porch); people.dad.holder.rotation.y = -Math.PI / 2; people.dad.play('idle'); } }
function homeStep(dt, left, st) { if (!home.visible || !people.dad) return; const dad = people.dad, son = people.son; dad.mixer.update(dt); son.mixer.update(dt);
  const dist = home.position.distanceTo(camera.position), sc = 3 + dist * 0.03; beacon.scale.set(sc, sc, 1); halo.scale.set(sc * 3.2, sc * 3.2, 1); beacon.material.depthTest = halo.material.depthTest = dist < 160; homeLamp.intensity = 26;
  const arriving = (st === 'arrive' && left < 62) || (st === 'card' && run.card === 'arrive'); if (!arriving) return;
  if (!seq.P.length) {      // where they will meet: just ahead of the car's nose. His way there: porch → down the drive → across the lot
    roadAt(run.s1, A); const fx = Math.sin(A.th), fz = -Math.cos(A.th), cx = A.x + A.rx * (HW + 6.2), cz = A.z + A.rz * (HW + 6.2), W = (r, f, y) => new THREE.Vector3(cx + A.rx * r + fx * f, A.y + y, cz + A.rz * r + fz * f);
    seq.R = new THREE.Vector3(A.rx, 0, A.rz); seq.F = new THREE.Vector3(fx, 0, fz); seq.meetSon = W(0.3, 4.45, 0.08); seq.sonPath = [W(-1.3, 0.5, 0.08), W(-1.2, 3.3, 0.08), seq.meetSon]; const meetDad = home.worldToLocal(W(0.3, 5.2, 0.08)); seq.meetDad = meetDad.clone(); meetLamp.position.copy(W(-2.6, 4.9, 2.5));      // face to face along the road, so from the side you see them both, with the house behind
    seq.P.push(seq.porch.clone()); for (let i = 16; i >= 0; i--) { const x = lerp(HW + 9, HX - 9.5, i / 16), z = 2.4 + Math.sin(i / 16 * 3.1) * 2.2; seq.P.push(new THREE.Vector3(x, hillY(x, z) + 0.1, z)); } seq.P.push(meetDad);
    seq.L = 0; seq.D = [0]; for (let i = 1; i < seq.P.length; i++) { seq.L += seq.P[i].distanceTo(seq.P[i - 1]); seq.D.push(seq.L); } }
  meetLamp.intensity = 30 * smooth(-0.5, 2.5, seq.stop < 0 ? seq.run / 20 - 0.5 : 0.5 + seq.stop);
  // he runs
  const before = seq.run; seq.run = Math.min(seq.L, seq.run + dt * 8.6 * smooth(0, 0.6, seq.run + 0.2) * (1 - 0.3 * smooth(seq.L - 2, seq.L, seq.run))); if (seq.run < seq.L) { let i = 1; while (seq.D[i] < seq.run) i++; const t = (seq.run - seq.D[i - 1]) / (seq.D[i] - seq.D[i - 1]); dad.holder.position.lerpVectors(seq.P[i - 1], seq.P[i], t); _hv.subVectors(seq.P[i], seq.P[i - 1]); dad.holder.rotation.y = Math.atan2(_hv.x, _hv.z); dad.play('sprint'); }
  // the car has stopped: the door opens and he gets out
  if (car.v === 0 && st !== 'drive') { if (seq.stop < 0) seq.stop = 0; seq.stop += dt; const d = chassis.getObjectByName('Door_L'); seq.door = damp(seq.door, 1, 5, dt); if (d) d.rotation.y = seq.door * 1.15 * DOOR_SIGN;
    if (seq.stop > 0.55) { son.holder.visible = true; seq.son = Math.min(1, seq.son + dt / 2.7); const k = seq.son * 2, a = seq.sonPath[Math.min(1, Math.floor(k))], b = seq.sonPath[Math.min(2, Math.floor(k) + 1)], t = seq.son >= 1 ? 1 : k - Math.floor(k); son.holder.position.lerpVectors(a, b, t);
      if (seq.son < 1) { _hv.subVectors(b, a); son.holder.rotation.y = Math.atan2(_hv.x, _hv.z); son.play('walk'); } } }
  // they meet
  if (seq.run >= seq.L && seq.son >= 1) { seq.hug += dt; dad.holder.getWorldPosition(_hv); _hw.copy(seq.meetSon); son.holder.rotation.y = Math.atan2(_hv.x - _hw.x, _hv.z - _hw.z); dad.holder.rotation.y = son.holder.rotation.y + Math.PI - home.rotation.y; dad.play('holding-both'); son.play('holding-both');
    seq.hugK = damp(seq.hugK, 1, 7, dt); son.holder.position.copy(seq.meetSon).addScaledVector(seq.F, 0.2 * seq.hugK); dad.holder.position.copy(seq.meetDad); dad.holder.position.z += 0.2 * seq.hugK; dad.g.rotation.x = son.g.rotation.x = 0.2 * seq.hugK; }      // the last step is into each other
  else if (seq.run >= seq.L) dad.play('idle'); else if (seq.son >= 1) son.play('idle'); }
const DOOR_SIGN = +Q.get('door') || 1;
function placeMiles() { globalThis.__s1 = run.s1; globalThis.__home = run.leg === LAST; const len = run.s1 - run.s0, a = HOME_MI[run.leg - 1], b = HOME_MI[run.leg] || 0;
  [0.2, 0.62].forEach((f, k) => { let s = run.s0 + len * f, n = 0; while (canyonK(s, 1) > 0.03 && n++ < 14) s += 30; if (n > 14 || run.s1 - s < 320) return setMileSign(k, -1); setMileSign(k, s, Math.max(1, Math.round(lerp(a, b, (s - run.s0) / len)))); }); }
function placeStation(s1) {
  if (run.leg === LAST) { roadAt(s1, A); home.position.set(A.x, A.y, A.z); home.rotation.y = -A.th; home.visible = true; homeReset(); station.visible = signPost.visible = false; } else home.visible = false;
  if (run.leg !== LAST) { roadAt(s1, A); station.position.set(A.x, A.y, A.z); station.rotation.y = -A.th; station.visible = true;
  roadAt(s1 - 60, B); signPost.position.set(B.x + B.rx * (HW + 4), B.y - 0.4, B.z + B.rz * (HW + 4)); signPost.rotation.y = -B.th; signPost.visible = true; }
  for (let r = 0; r < AP_ROWS; r++) { roadAt(s1 - 86 + r * 4, B); const edge = smooth(0, 5, r) * smooth(0, 5, AP_ROWS - 1 - r); for (let k = 0; k < 2; k++) { const u = k ? HW + 1 + edge * 15 : HW - 0.3, o = (r * 2 + k) * 3; apPos[o] = B.x + B.rx * u; apPos[o + 1] = B.y + 0.06; apPos[o + 2] = B.z + B.rz * u; } }
  apronGeo.attributes.position.needsUpdate = true; apron.visible = true;
}
function startLeg(n, fresh) {
  for (const c of cars) scene.remove(c.g); cars.length = 0; cans.length = 0;
  run.leg = n; run.s0 = car.s; run.s1 = car.s + (n === LAST ? 1900 : TUNE.legLen + (n - 1) * TUNE.legGrow);
  if (n === 1 && !FREE && !startLeg.told) { startLeg.told = true; setTimeout(() => caption('Voicemail \u00b7 Dad', '\u201cKid, it\u2019s Dad. No speech. The porch light\u2019s on. Come home whenever.\u201d', 9), MANUAL ? 0 : 900); }
  { const tg = document.querySelector('#dist .tg'); if (tg) tg.textContent = FREE ? '' : n === LAST ? ' to home' : ' to gas'; }
  if (n === LAST && !FREE) { const cut = Math.ceil((car.s + 720) / STEP); if (NX.length > cut + 1) NX.length = NZ.length = NY.length = cut + 1;      // forget the road past what is on screen, and lay it again straighter
    STR.a = cut * STEP + 10; STR.b = run.s1 + 260; }
  run.fuel = 1; run.passed = run.close = run.scrapes = run.cans = 0; run.boost = 0; run.t = 0; run.dist0 = car.dist; run.state = 'drive'; run.card = ''; run.warned = false;
  if (fresh) { car.d = car.target = 0; car.dv = 0; car.v = 16; car.slip = 0; car.spinA = car.spinV = 0; run.wide = false; }
  if (FREE) { run.s1 = 1e9; setMileSign(0, -1); setMileSign(1, -1); home.visible = false; station.visible = signPost.visible = apron.visible = false; return; }
  if (!trafficSrc.length) { placeStation(run.s1); blockAt = -1; return; }
  const gap = n === LAST ? 260 : Math.max(TUNE.rowGapMin, TUNE.rowGap - (n - 1) * 10), vT = TUNE.trafficV + (n - 1) * 1.2; let seed = n * 1000 + Math.floor(car.s);
  const rnd = () => hash(seed++, 77, n);
  for (let s = run.s0 + 190; s < run.s1 + (n === LAST ? -700 : 300); s += gap * (0.75 + rnd() * 0.6)) { const two = rnd() < TUNE.pair + (n - 1) * 0.07, lane = Math.floor(rnd() * 3) - 1, v = vT + (rnd() - 0.5) * 2.4;
    const lanes = two ? [lane, lane === 0 ? (rnd() < 0.5 ? -1 : 1) : (rnd() < 0.5 ? 0 : -lane)] : [lane];
    lanes.forEach((l, i) => { if (Math.abs(s - run.s1) < 60 && l === 1) return; const c = trafficCar(trafficSrc[Math.floor(rnd() * trafficSrc.length)]); c.s = s + i * (4 + rnd() * 10); c.d = l * LANE; c.v = v; cars.push(c); }); }
  for (let s = run.s0 + 260; s < run.s1 - (n === LAST ? 1e9 : 220); s += TUNE.canEvery * (1 + (n - 1) * 0.1) * (0.85 + rnd() * 0.3)) cans.push({ s, d: (Math.floor(rnd() * 3) - 1) * LANE, taken: false, m: null });
  placeStation(run.s1); blockAt = -1; placeMiles();
  msg('gameplay_started');
}
const pop = (text) => { const el = $('pop'); el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); };
function closePass() { run.close++; run.boost = 1.2; audio.shot('whoosh', 0.8, 0.95 + Math.random() * 0.2); buzz(12); pop('Close pass'); }
function crash(c, dd) { run.state = 'crash'; run.t = 0; car.spinV = (dd >= 0 ? 1 : -1) * 5.5; c.v += 6; c.wob = 1; cam.kick = 2.4; audio.shot('crash', 1, 1); buzz([70, 40, 140]); msg('gameplay_stopped');
  for (let i = 0; i < 14; i++) puff(carRoot.position.x, carRoot.position.y + 0.8, carRoot.position.z, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, 2.2, 1.4); }
function hit(c, ds, dd) {
  if (ds < -2.4 && Math.abs(dd) < 1.5) { if (car.v - c.v > TUNE.crashClosing) return crash(c, dd); car.v = Math.max(0, c.v - 1); c.cool = T + 0.3; audio.shot('thump', 0.5, 1.2); return; }
  const side = dd >= 0 ? 1 : -1, nt = side > 0 ? Math.max(car.target, c.d + 2.6) : Math.min(car.target, c.d - 2.6);      // a glancing touch: pushed apart, a little speed lost
  car.d = c.d + side * 1.97; car.dv = side * 4; input.at += nt - car.target; car.target = nt; car.v *= 0.86; cam.kick = 1; c.wob = 1; c.touched = true; c.cool = T + 0.35; run.scrapes++; audio.shot('thump', 0.9, 1.35); buzz(45);
  for (let i = 0; i < 6; i++) puff(carRoot.position.x, carRoot.position.y + 0.9, carRoot.position.z, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 1.2, 0.6);
}
function trafficStep(dt) {
  const ls = 0.55 + night * 0.45;
  for (const c of cars) { c.s += c.v * dt; c.wob = damp(c.wob, 0, 4, dt);
    const near = c.s > car.s - 70 && c.s < car.s + 640; c.g.visible = near; if (!near) continue;
    roadAt(c.s, A); const slope = (roadAt(c.s + 2, B).y - roadAt(c.s - 2, B).y) / 4;
    c.g.position.set(A.x + A.rx * c.d, A.y, A.z + A.rz * c.d); c.g.rotation.set(-Math.atan(slope), Math.PI - A.th + Math.sin(T * 18) * c.wob * 0.09, Math.sin(T * 23) * c.wob * 0.07, 'YXZ');
    c.spin += c.v * dt / (0.29 * CS); for (const w of c.wheels) w.rotation.x = c.spin; for (const l of c.lights) l.scale.set(ls, ls, 1);
    if (run.state !== 'drive') continue;
    const ds = car.s - c.s, dd = car.d - c.d;
    if (!c.passed && ds > 1.2) { c.passed = true; run.passed++; if (Math.abs(dd) < 3.05 && !c.touched) closePass(); }
    if (Math.abs(ds) < 4.5 && Math.abs(dd) < 1.95 && !run.wide) { if (T > c.cool) hit(c, ds, dd);
      else if (run.state === 'drive') { const side = dd >= 0 ? 1 : -1; car.d = c.d + side * 1.97; if (car.dv * side < 0) car.dv = 0; } } }      // still leaning on it: metal does not pass through metal
  let used = 0;
  for (const k of cans) { const near = !k.taken && k.s > car.s - 20 && k.s < car.s + 520; if (!near) continue; if (used >= canPool.length) canPool.push(canMesh()); const m = canPool[used++];
    roadAt(k.s, A); m.holder.position.set(A.x + A.rx * k.d, A.y + 0.55 + Math.sin(T * 3 + k.s) * 0.12, A.z + A.rz * k.d); m.holder.visible = true; m.spin.rotation.y = T * 2.2 + k.s;
    if (run.state === 'drive' && Math.abs(car.s - k.s) < 2.8 && Math.abs(car.d - k.d) < 1.9) { k.taken = true; run.cans++; run.fuel = Math.min(1, run.fuel + TUNE.canFuel); if (run.fuel > 0.3) run.warned = false; audio.shot('pickup', 0.7, 1); buzz(15); pop('Fuel'); } }
  for (let i = used; i < canPool.length; i++) canPool[i].holder.visible = false;
}
// result card
function showCard(kind) { run.state = 'card'; run.card = kind; msg('gameplay_stopped'); $('hint').classList.add('off'); const homeNow = kind === 'arrive' && run.leg === LAST;
  $('card-kicker').textContent = homeNow ? 'Home' : kind === 'arrive' ? `Stop ${run.leg} of ${LAST - 1} \u00b7 ${HOME_MI[run.leg]} mi to home` : `Stretch ${run.leg} \u00b7 ${HOME_MI[run.leg - 1]} mi to home`;
  $('card-title').textContent = homeNow ? 'Welcome home.' : kind === 'arrive' ? 'Tank filled' : kind === 'crash' ? 'Wrecked' : 'Out of gas';
  $('card-story').textContent = kind === 'arrive' && !FREE ? STORY[run.leg] || '' : kind === 'arrive' ? '' : 'Back to the last stop. The road\u2019s still there.'; $('card').classList.toggle('home', homeNow);
  $('st-dist').textContent = ((car.dist - run.dist0) / 1609.34).toFixed(1) + ' mi'; $('st-pass').textContent = run.passed; $('st-close').textContent = run.close;
  $('card-go').textContent = homeNow ? 'Drive on' : kind === 'arrive' ? 'Keep driving' : 'Try again'; $('card').classList.remove('off');
  if (kind === 'arrive') { run.fuel = 1; if (!homeNow) audio.shot('pickup', 0.6, 0.8); if (run.leg > (store.best || 0)) store.best = run.leg; if (!FREE) { store.leg = homeNow ? 1 : run.leg + 1; save(); } } }
function cardGo() { if (run.state !== 'card') return; const kind = run.card; $('card').classList.add('off'); audio.start();
  if (kind === 'arrive' && run.leg === LAST) { FREE = true; startLeg(LAST + 1, false); car.target = LANE; }      // the story is told; the road is yours
  else if (kind === 'arrive') { interstitial(); startLeg(run.leg + 1, false); car.target = LANE; } else startLeg(run.leg, true); }
$('card-go').addEventListener('click', cardGo);
// first-visit hand: it drags across the real screen, through the same steering the finger uses
const demo = { on: false, t: 0 };
function startDemo() { if (run.state !== 'drive' || demo.on) return; demo.on = true; demo.t = 0; $('hand').classList.add('show'); $('hint').classList.remove('off'); }
function endDemo() { if (!demo.on) return; demo.on = false; $('hand').classList.remove('show'); $('hint').classList.add('off'); if (store.demo !== 'v1') { store.demo = 'v1'; save(); } }
function demoStep(dt) { if (!demo.on) return; demo.t += dt; const w = stage.clientWidth, h = stage.clientHeight, x = w / 2 + Math.sin(demo.t * 2.3) * w * 0.2 * smooth(0, 0.4, demo.t);
  $('hand').style.transform = `translate(${x.toFixed(1)}px, ${(h * 0.74).toFixed(1)}px)`; car.target = clamp((x - w / 2) / w * RANGE(), -LIMIT, LIMIT); if (demo.t > Math.PI * 4 / 2.3) { car.target = 0; endDemo(); } }
$('help').addEventListener('click', () => { audio.start(); startDemo(); });

// ---------------------------------------------------------------- input: grab anywhere and drag; the car's lane position follows
const input = { touchId: null, ax: 0, at: 0, used: false, keys: 0 };
const RANGE = () => (HW * 2 + 2) * 1.25;      // metres of sideways travel per screen width
const LIMIT = HW + 3.2;
function firstInput() { endDemo(); if (input.used) return; input.used = true; $('hint').classList.add('off'); audio.start(); }
const steerable = () => run.state === 'drive';
stage.addEventListener('touchstart', (e) => { if (e.target.closest('.btn, #card')) return; const t = e.changedTouches[0]; if (input.touchId === null) { input.touchId = t.identifier; input.ax = t.clientX; input.at = car.target; } firstInput(); }, { passive: true });
stage.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === input.touchId && steerable()) car.target = clamp(input.at + (t.clientX - input.ax) / stage.clientWidth * RANGE(), -LIMIT, LIMIT); }, { passive: true });
const touchEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === input.touchId) input.touchId = null; };
stage.addEventListener('touchend', touchEnd, { passive: true }); stage.addEventListener('touchcancel', touchEnd, { passive: true });
let lastTouch = 0; stage.addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true });
stage.addEventListener('mousemove', (e) => { if (performance.now() - lastTouch < 800 || !steerable() || demo.on) return; car.target = clamp((e.clientX / stage.clientWidth - 0.5) * RANGE(), -LIMIT, LIMIT); });
stage.addEventListener('mousedown', (e) => { if (!e.target.closest('.btn, #card')) firstInput(); });
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') input.keys |= 1; else if (k === 'arrowright' || k === 'd') input.keys |= 2; else { if ((k === 'enter' || k === ' ') && run.state === 'card') cardGo(); return; } firstInput(); });
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') input.keys &= ~1; else if (k === 'arrowright' || k === 'd') input.keys &= ~2; });
// keep the document parked in the middle of its scroll buffer (see index.html)
{ const SE = document.scrollingElement || document.documentElement; let t = null; const pin = () => { const max = SE.scrollHeight - SE.clientHeight; if (max > 0) SE.scrollTop = Math.min(120, Math.max(1, max - 1)); };
  const live = () => { if (!splash) pin(); };      // not while the platform splash is up: it is position:absolute and would slide off
  document.addEventListener('touchstart', live, { passive: true }); addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(live, 250); }, { passive: true }); addEventListener('resize', live); window.__pin = pin; }

// ---------------------------------------------------------------- sound: baked files only (tools/make-audio.py), looped and re-pitched
const audio = { ctx: null, on: false, muted: false, loops: {}, shots: {}, master: null,
  async start() { if (this.ctx || Q.has('nosound')) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC(); this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.master.connect(ctx.destination); ctx.resume && ctx.resume();
    const get = async (f) => ctx.decodeAudioData(await (await fetch('./audio/' + f)).arrayBuffer());
    try { for (const n of ['engine', 'wind', 'skid', 'gravel']) { const buf = await get(n + '.wav'), src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.master); src.start(); this.loops[n] = { src, g }; }
      for (const n of ['whoosh', 'thump', 'pickup', 'crash']) this.shots[n] = await get(n + '.mp3'); this.on = true;
      const m = ctx.createBufferSource(), mg = ctx.createGain(); m.buffer = await get('bgm.mp3'); m.loop = true; mg.gain.value = 0.42; m.connect(mg); mg.connect(this.master); m.start(); this.loops.bgm = { src: m, g: mg }; } catch (err) { console.warn('audio unavailable', err); } },
  set(n, gain, rate) { const l = this.loops[n]; if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(gain, t, 0.06); if (rate) l.src.playbackRate.setTargetAtTime(rate, t, 0.08); },
  shot(n, gain = 1, rate = 1) { const b = this.shots[n]; if (!b || !this.on) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.master); s.start(); },
  mute(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m || this.platformOff ? 0 : 1, this.ctx.currentTime, 0.03); $('mute-on').style.display = m ? 'none' : ''; $('mute-off').style.display = m ? '' : 'none'; if (store.muted !== m) { store.muted = m; save(); } },
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); } };
$('mute').addEventListener('click', () => { audio.start(); audio.mute(!audio.muted); });
let gestured = false; for (const ev of ['touchend', 'mousedown', 'keydown']) addEventListener(ev, () => { gestured = true; }, { passive: true, capture: true });
const buzz = (ms) => { if (!gestured) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };      // browsers warn about vibrating before the first tap

// ---------------------------------------------------------------- one step of the world
const cam = { th: 0, d: 0, y: 0, fov: 60, kick: 0, init: false, st: 0 }, camA = new THREE.Vector3(), camB = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const P = {}, F = {}; let blockAt = -1, T = 0, portrait = true;
function step(dt) {
  T += dt; run.t += dt; demoStep(dt);
  const st = run.state, driving = st === 'drive';
  // --- steering: the finger sets where the car should be; a damped spring carries the weight there
  if (input.keys && driving) car.target = clamp(car.target + ((input.keys & 2 ? 1 : 0) - (input.keys & 1 ? 1 : 0)) * 13 * dt, -LIMIT, LIMIT);
  if (st === 'arrive') car.target = HW + 6.2;
  const lim = run.wide ? HW + 7 : LIMIT, k = kappa(car.s), W = 6.2, Z = 0.78;
  const acc = st === 'crash' ? -car.dv * 3 : clamp(W * W * (car.target - car.d) - 2 * Z * W * car.dv, -34, 34);     // tyres only grip so much: big moves take a moment
  { const m = Math.min(11.5, car.v * 0.45 + 0.3); car.dv = clamp(car.dv + acc * dt, -m, m); }      // no sliding sideways faster than the wheels are rolling
  const push = run.wide ? 0 : -k * car.v * car.v * 0.22;       // the curve carries the car wide a little
  car.d = clamp(car.d + (car.dv + push) * dt, -lim - 0.5, lim + 0.5);
  car.aLat = damp(car.aLat, acc * 0.75 + k * car.v * car.v, 10, dt);   // sideways g: your steering + the bend itself
  // --- speed: it drives itself; dirt and hard sliding scrub a little off, a close pass gives a short push
  const offroad = run.wide ? 0 : smooth(HW - 0.9, HW + 0.6, Math.abs(car.d)); car.off = offroad; run.boost -= dt;
  let cruise = 0, rate = 5;
  if (driving) { cruise = lerp(TUNE.cruise + (run.leg - 1) * 1.6 + (run.boost > 0 ? 4.5 : 0), 17, offroad) - Math.abs(car.slip) * 9; rate = car.v < cruise ? (run.boost > 0 ? 1.8 : 0.5) : 1.3; }
  else if (st === 'arrive') { const left = run.s1 - car.s; cruise = left < 0.5 ? 0 : Math.min(car.v, left * 0.7 + 0.8); rate = 7; }
  else if (st === 'crash') { rate = 2.4; } else if (st === 'empty') { rate = 0.4; }
  const vPrev = car.v; car.v = damp(car.v, cruise, rate, dt); if (!driving && car.v < 0.08) car.v = 0;
  const aLong = (car.v - vPrev) / dt;
  car.s += car.v * dt; car.dist += car.v * dt;
  // --- the leg: fuel runs down; the station ends it
  if (driving) { if (!FREE) run.fuel -= dt / (run.leg === LAST ? TUNE.tank * 1.6 : TUNE.tank); if (run.fuel < 0.25 && !run.warned) { run.warned = true; pop('Low fuel'); buzz(30); } if (run.fuel <= 0) { run.fuel = 0; run.state = 'empty'; run.t = 0; msg('gameplay_stopped'); }
    else if (car.s > run.s1 - 78) { run.state = 'arrive'; run.t = 0; run.wide = true; input.touchId = null; endDemo(); }
    else if (run.wide && Math.abs(car.d) < HW - 0.5) run.wide = false; }
  else if (st === 'arrive' && car.v === 0 && run.t > 1 && (run.leg !== LAST || seq.hug > 2.2 || !people.dad)) showCard('arrive');
  else if (st === 'crash' && run.t > 1.7) showCard('crash');
  else if (st === 'empty' && car.v === 0) showCard('empty');
  setTime(((run.leg - 1) + clamp((car.s - run.s0) / (run.s1 - run.s0), 0, 1)) * 0.235 + (+Q.get('tod') || 0)); homeStep(dt, run.s1 - car.s, st);
  // --- the body: slide, lean, squat, bounce
  const over = Math.abs(car.aLat) - 5.2;
  car.slip = damp(car.slip, over > 0 && car.v > 8 ? clamp(over * 0.045, 0, 0.27) * Math.sign(car.aLat) : 0, over > 0 ? 7 : 3.2, dt);
  car.spinA += car.spinV * dt; car.spinV = damp(car.spinV, 0, 1.6, dt);
  car.yaw = Math.atan2(car.dv, Math.max(car.v, 6)) * 1.35 + car.slip + car.spinA;
  car.roll = damp(car.roll, clamp(-car.aLat * 0.0135, -0.16, 0.16), 7, dt);       // weight goes to the outside wheels
  car.pitch = damp(car.pitch, clamp(aLong * 0.012, -0.09, 0.06), 6, dt);
  const rough = offroad * (Math.sin(car.s * 1.9) + Math.sin(car.s * 3.1 + 1)) * 0.05 + Math.sin(car.s * 0.9) * 0.004;
  car.bv += (-(car.bounce - rough) * 140 - car.bv * 13) * dt; car.bounce += car.bv * dt;
  car.steer = damp(car.steer, clamp((car.target - car.d) * 0.16 + k * 6 - car.slip * 0.9, -0.5, 0.5), 12, dt);
  car.spin += car.v * dt / (0.288 * CS);
  // --- place it
  roadAt(car.s, P); const x = P.x + P.rx * car.d, z = P.z + P.rz * car.d;
  const gy = run.wide ? P.y + 0.06 * smooth(HW - 0.3, HW + 0.3, car.d) : lerp(P.y, terrainH(x, z, car.d, P.y) + 0.05, smooth(HW, HW + 1.5, Math.abs(car.d)));
  const slope = (roadAt(car.s + 2, F).y - roadAt(car.s - 2, F).y) / 4;
  carRoot.position.set(x, gy, z); carRoot.rotation.set(-Math.atan(slope), Math.PI - (P.th + car.yaw), 0, 'YXZ');
  chassis.rotation.set(car.pitch + car.bv * 0.012, 0, car.roll); chassis.position.y = car.bounce;
  for (const w of wheels) { w.rotation.x = car.spin; w.rotation.y = w.name[6] === 'F' ? car.steer : 0; }
  const braking = st === 'arrive' || st === 'crash' || aLong < -2.5, ts = braking ? 2.3 + night * 0.4 : 0.5 + night * 0.7; car.lamp = damp(car.lamp || 0.5, ts, braking ? 30 : 6, dt); for (const l of myLights) { const k = Math.min(car.lamp, 1.3) * 0.34; l.scale.set(k, k, 1); }
  blob.position.set(x, gy + 0.04, z); blob.rotation.set(-Math.PI / 2 + Math.atan(slope), 0, P.th + car.yaw, 'YXZ'); { const k = 1 - night * 0.72; for (const m of carMats) m.envMapIntensity = (m.name === 'Glass' ? 1.9 : m.name === 'Chrome' ? 1.3 : 1.1) * k; for (const m of myLamps) m.emissiveIntensity = car.lamp * 1.6; }
  head.intensity = night * 1150 * (run.leg === LAST && !FREE ? lerp(1, 0.4, smooth(2, 14, seq.run)) : 1) * (run.leg === LAST && seq.stop > 0 ? lerp(1, 0.12, smooth(0.2, 1.4, seq.stop)) : 1); boardLit.emissiveIntensity = night * 0.5; for (const m of nightGlow) m.opacity = m.userData.o * night; for (const m of boardMats) m.emissiveIntensity = night * 0.5; for (const m of lamps) m.emissiveIntensity = 0.3 + night * 1.6;
  // --- dust, tyre marks
  const sliding = Math.abs(car.slip) > 0.05 && car.v > 8, heavy = Math.abs(car.slip) > 0.11 && car.v > 8;
  const hx = Math.sin(P.th + car.yaw), hz = -Math.cos(P.th + car.yaw), sx = Math.cos(P.th + car.yaw), sz = Math.sin(P.th + car.yaw);
  for (let w = 0; w < 2; w++) { const side = w ? 0.85 : -0.85, wx = x - hx * 1.52 + sx * side, wz = z - hz * 1.52 + sz * side;
    if ((sliding || (offroad > 0.4 && car.v > 4)) && Math.random() < dt * (offroad > 0.4 ? 40 : 55)) puff(wx, gy + 0.2, wz, -hx * 2 - sx * car.slip * 14, -hz * 2 - sz * car.slip * 14, offroad > 0.4 ? 2.2 : 1.5, 1.2);
    if (heavy && offroad < 0.5) skidQuad(w, wx, gy, wz, sx, sz, clamp((Math.abs(car.slip) - 0.1) * 5, 0, 0.6)); else skLast[w] = null; }
  if (heavy && !car.skid) buzz(18); car.skid = heavy ? 1 : 0;
  if (offroad > 0.5 && !car.wasOff) { audio.shot('thump', 0.5, 0.9 + Math.random() * 0.2); buzz(25); } car.wasOff = offroad > 0.5;
  for (let i = 0; i < DUST; i++) { const p = dust[i]; if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt; }
    const u = 1 - Math.max(0, p.life) / p.max; dPos[i * 3] = p.x; dPos[i * 3 + 1] = p.life > 0 ? p.y : -999; dPos[i * 3 + 2] = p.z; dDat[i * 2] = p.size * (0.6 + u * 1.9); dDat[i * 2 + 1] = p.life > 0 ? 0.34 * (1 - u) * Math.min(1, u * 8) : 0; }
  dGeo.attributes.position.needsUpdate = dGeo.attributes.dat.needsUpdate = true;
  // --- the world window follows; then everyone else on the road
  const b = Math.floor(car.s / STEP / BLOCK); if (b !== blockAt) { blockAt = b; rebuild(b * BLOCK - BACK); }
  trafficStep(dt);
  // --- camera: low and behind, a beat late, already looking into the bend
  const DIST = portrait ? 10.6 : 8.6, HGT = portrait ? 3.5 : 2.9, look = roadAt(car.s + 26, F).th;
  if (!cam.init) { cam.th = lerp(P.th, look, 0.5); cam.d = car.d * 0.93; cam.y = gy; cam.init = true; }
  cam.th = damp(cam.th, lerp(P.th, look, 0.55) + (car.yaw - car.spinA) * 0.25, 3.2, dt); cam.d = damp(cam.d, car.d * 0.93, 9, dt); cam.y = damp(cam.y, gy, 5, dt); cam.kick = damp(cam.kick, 0, 3.5, dt);
  const speed01 = clamp((car.v - 20) / 20, 0, 1); cam.fov = damp(cam.fov, (portrait ? 62 : 48) + speed01 * 9 + (run.boost > 0 ? 3 : 0), 2, dt);
  const sh = speed01 * 0.028 + offroad * 0.07 * Math.min(1, car.v / 10) + Math.abs(car.slip) * 0.12 + cam.kick * 0.35, shx = Math.sin(T * 47) * Math.sin(T * 31 + 1) * sh, shy = Math.sin(T * 53 + 2) * Math.sin(T * 29) * sh;
  const cx = P.x + P.rx * cam.d - Math.sin(cam.th) * DIST, cz = P.z + P.rz * cam.d + Math.cos(cam.th) * DIST;
  camera.position.set(cx + shx, Math.max(cam.y + HGT, roadAt(car.s - DIST, F).y + 1.6) + shy, cz);
  roadAt(car.s + 20, F); const ld = lerp(cam.d, car.d, 0.45);
  camera.lookAt(F.x + F.rx * ld, lerp(gy, F.y, 0.5) + (portrait ? 3.4 : 0.9), F.z + F.rz * ld);
  camera.rotation.z += -car.aLat * 0.0022;                       // the horizon tips a touch into the bend
  // at the pumps the camera walks round to the road side, so the canopy frames the truck instead of hiding it
  cam.st = damp(cam.st, st === 'arrive' && run.s1 - car.s < 30 || st === 'card' && run.card === 'arrive' ? 1 : 0, st === 'drive' ? 2.2 : 1.3, dt);
  if (cam.st > 0.002) { const e = cam.st * cam.st * (3 - 2 * cam.st), fx = Math.sin(P.th), fz = -Math.cos(P.th), homeK = run.leg === LAST && seq.stop > 0 ? smooth(0.5, 7, seq.stop) : 0, side = (portrait ? 19 : 12) - homeK * (portrait ? 5 : 3), back = (portrait ? 4 : 1) - homeK * 1.5;
    camA.copy(camera.position); _qa.copy(camera.quaternion);
    camB.set(x - P.rx * side - fx * back, gy + (portrait ? 4.2 : 2.8), z - P.rz * side - fz * back); camera.position.copy(camB); const off = portrait ? 0.5 : -4.2;      // landscape: the card sits on the right, so the truck is framed to the left
    camera.lookAt(x + P.rx * 1.5 + fx * (off + homeK * 2.0), gy + (portrait ? -1.2 : 1.6) + (run.leg === LAST && !FREE ? (portrait ? 3.6 : 1.2) : 0), z + P.rz * 1.5 + fz * (off + homeK * 2.0));
    if (homeK > 0 && seq.meetSon) { const k2 = smooth(1.6, 5.6, seq.stop); if (k2 > 0) { _qc.copy(camera.quaternion); const m = seq.meetSon, D = portrait ? 6.6 : 5.4;      // …and then closes on the two of them, the house light above
        camC.set(m.x - seq.R.x * D + seq.F.x * 0.4, m.y + 1.3, m.z - seq.R.z * D + seq.F.z * 0.4); camera.position.copy(camC); camera.lookAt(m.x + seq.R.x * 20 - seq.F.x * (portrait ? 0.6 : 6), m.y + (portrait ? 2.6 : 2.6), m.z + seq.R.z * 20 - seq.F.z * (portrait ? 0.6 : 6));
        _qd.copy(camera.quaternion); camB.lerp(camC, k2); camera.position.copy(camB); camera.quaternion.slerpQuaternions(_qc, _qd, k2); } }
    camera.position.lerpVectors(camA, camB, e); _qb.copy(camera.quaternion); camera.quaternion.slerpQuaternions(_qa, _qb, e); }
  if (Math.abs(camera.fov - cam.fov) > 0.02) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position); far.position.set(camera.position.x, P.y - 9, camera.position.z);
  sun.target.position.set(x + hx * 14, gy, z + hz * 14); sun.position.copy(sun.target.position).addScaledVector(LIGHT, 200);
  fill.target.position.copy(carRoot.position); fill.position.set(camera.position.x, camera.position.y + 6, camera.position.z);
  // --- sound + numbers
  if (audio.on) { const sput = st === 'empty' ? 0.75 + Math.sin(T * 30) * 0.12 : 1;
    audio.set('engine', (0.2 + speed01 * 0.1) * (st === 'card' ? 0.6 : 1), (0.62 + car.v / 38 * 0.85 + Math.abs(car.slip) * 0.25 + (run.boost > 0 ? 0.08 : 0)) * sput); audio.set('wind', 0.03 + Math.pow(car.v / 38, 2) * 0.3);
    audio.set('skid', offroad < 0.5 && car.v > 8 ? clamp((Math.abs(car.slip) - 0.06) * 2.2, 0, 0.4) : 0, 0.9 + Math.abs(car.slip) * 0.5); audio.set('gravel', offroad * 0.5 * Math.min(1, car.v / 12), 0.8 + car.v / 40); }
  hud();
}
let hudT = 0, hudS = -1, hudD = '', hudF = -1;
function hud() { if (T - hudT < 0.1 && hudS >= 0) return; hudT = T; const mph = Math.round(car.v * 2.23694), mi = (FREE ? car.dist / 1609.34 : Math.max(0, (run.s1 - car.s) / 1609.34)).toFixed(1), f = Math.round(run.fuel * 100);
  if (mph !== hudS) { $('speed').textContent = hudS = mph; } if (mi !== hudD) { $('dist').firstChild.nodeValue = hudD = mi; }
  if (f !== hudF) { hudF = f; $('fuel-fill').style.width = f + '%'; $('fuel').classList.toggle('low', f < 25); } }

// ---------------------------------------------------------------- size, loop, boot
// --- look test (opt-in, ?post=1): bloom + colour grade + vignette, to measure whether phones can afford it. ?fps=1 prints the frame time.
let post = null; const draw = globalThis.__draw = () => { if (post) post.render(); else renderer.render(scene, camera); };
async function initPost() { if (Q.get('post') === '0' || (MANUAL && !Q.has('post'))) return;
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map((n) => import('three/addons/postprocessing/' + n + '.js')));
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.has('nomsaa') ? 0 : 4 }); post = new EffectComposer(renderer, rt);
  post.addPass(new RenderPass(scene, camera)); post.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), +Q.get('bloom') || 0.28, 0.55, 0.9)); post.addPass(new OutputPass());
  post.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, 1.12); c = mix(c * vec3(.94,.96,1.08), c * vec3(1.06,1.0,.92), smoothstep(.15,.75,l)); c = (c - .5) * 1.06 + .5; vec2 d = vUv - .5; c *= 1.0 - dot(d, d) * .55; gl_FragColor = vec4(c, 1.0); }' }));
  resize(); }
let fpsEl = null, fpsAcc = 0, fpsN = 0, fpsMax = 0;
function fpsTick(dt) { if (!Q.has('fps')) return; if (!fpsEl) { fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:9;font:600 13px ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.55);padding:4px 8px;border-radius:6px;pointer-events:none'; stage.appendChild(fpsEl); }
  fpsAcc += dt; fpsN++; fpsMax = Math.max(fpsMax, dt); if (fpsAcc >= 1) { fpsEl.textContent = (fpsN / fpsAcc).toFixed(0) + ' fps · worst ' + (fpsMax * 1000).toFixed(0) + ' ms · ' + renderer.domElement.width + 'x' + renderer.domElement.height + (post ? ' · post' : '') + ' · q' + quality.level; fpsAcc = fpsN = fpsMax = 0; } }
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); if (post) { post.setPixelRatio(renderer.getPixelRatio()); post.setSize(w, h); } camera.aspect = w / h; portrait = w / h < 1; camera.fov = cam.fov = portrait ? 62 : 48; camera.updateProjectionMatrix();
  dustPts.material.uniforms.px.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)) * 0.5; }
addEventListener('resize', resize);
let last = 0, paused = false, frames = 0;
// if the phone cannot keep up, give up sharpness first, then the shadow's softness — never the motion
const quality = { level: 0, acc: 0, n: 0, wait: 3 };
function watch(dt, force) { if (!force && (MANUAL || Q.has('dpr'))) return; if (quality.wait > 0) { quality.wait -= dt; return; } quality.acc += dt; quality.n++; if (quality.acc < 2) return; const avg = quality.acc / quality.n; quality.acc = quality.n = 0;
  if (avg > 1 / 42 && post) { post = null; quality.wait = 2; return; }      // the glow is the first thing to go on a slow phone
  if (avg > 1 / 42 && quality.level < 3) { quality.level++; quality.wait = 1.5; const pr = Math.min(window.devicePixelRatio || 1, 2);
    if (quality.level === 1) renderer.setPixelRatio(Math.min(pr, 1.5)); else if (quality.level === 2) { renderer.setPixelRatio(1); sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } else { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } resize(); } }
// The platform's own splash (Bridge shows "#loading-overlay" for a few seconds, also on the Pages preview) sits on top and
// swallows touches. The world waits behind it, so the hand demo and the first cars are not spent on a covered screen.
let splash = false, splashEnd = 0;
function splashGone() { if (!splash) return true; if (document.getElementById('loading-overlay') && performance.now() < splashEnd) return false; splash = false; window.__pin(); if (store.demo !== 'v1' && !Q.has('nodemo')) startDemo(); return true; }
function frame(t) { if (!MANUAL) requestAnimationFrame(frame); if (paused || !splashGone()) { last = t; return; } const dt = Math.min((t - last) / 1000 || 0.016, 0.05); last = t; step(dt); draw(); frames++; watch(dt); fpsTick(dt); }
document.addEventListener('visibilitychange', () => { paused = document.hidden; audio.pause(paused); });

const B_ = window.bridge || null; let bridgeReady = false, adOpen = false;
const msg = (name) => { (window.__msgs = window.__msgs || []).push(name); if (bridgeReady) { try { B_.platform.sendMessage(name); } catch (e) {} } };
// saved between visits: sound off, the hand already shown, the furthest leg reached (Bridge storage; plain localStorage outside Playgama)
const store = { muted: false, demo: '', best: 0, leg: 1 };
async function loadStore() { try { let v = bridgeReady ? await B_.storage.get('sundown') : localStorage.getItem('sundown'); if (typeof v === 'string') v = JSON.parse(v); if (v && typeof v === 'object') { store.muted = !!v.muted; store.demo = String(v.demo || ''); store.best = Math.max(0, parseInt(v.best, 10) || 0); store.leg = Math.max(1, parseInt(v.leg, 10) || 1); } } catch (e) {} }
function save() { try { const v = JSON.stringify(store); if (bridgeReady) { const p = B_.storage.set('sundown', v); p && p.catch && p.catch(() => {}); } else localStorage.setItem('sundown', v); } catch (e) {} }
function interstitial() { if (!bridgeReady) return; try { if (B_.advertisement.isInterstitialSupported) B_.advertisement.showInterstitial('leg_end'); } catch (e) {} }
async function boot() {
  resize();
  const init = B_ ? B_.initialize().then(() => { bridgeReady = true; }).catch(() => {}) : Promise.resolve();
  const TRAFFIC = ['hatchback_polvora', 'coupe_dengo', 'hatchback_pirulito', 'hatchback_fosforo', 'hatchback_jujuba', 'hatchback_cocada', 'minivan_pudim', 'hatchback_lampejo', 'hatchback_bombom'].map((n) => 'street_' + n);
  const [cactus, bush, bushL, rockS, rockL, rockT, , ...tr] = await Promise.all(['cactus', 'bush', 'bush_large', 'rock_small', 'rock_large', 'rock_tall'].map(load).concat([buildCar()], TRAFFIC.map(load)));
  for (const t of tr) { dress(t.scene, false); trafficSrc.push(t.scene); }
  INST = { cactus: new Inst(cactus.scene, 70), bush: new Inst(bush.scene, 260, { shadow: false }), bushL: new Inst(bushL.scene, 90), rockS: new Inst(rockS.scene, 70, { color: '#b9603f' }), rockL: new Inst(rockL.scene, 40, { color: '#c2633f' }), rockT: new Inst(rockT.scene, 24, { color: '#b5573a' }) };
  await Promise.race([init, new Promise((r) => setTimeout(r, 3000))]); await loadStore(); if (store.muted) audio.mute(true);
  await loadPeople();
  { const qs = +Q.get('stop'), from = qs >= 1 && qs <= LAST ? qs : (!FREE && !MANUAL && !Q.has('nodemo') && store.leg > 1 && store.leg <= LAST ? store.leg : 1); if (from > 1) { car.s += 400; tod = -1; } startLeg(from, false); if (qs === LAST) { car.s = run.s1 - 520; car.dist += 1380; for (const c of cars) scene.remove(c.g); cars.length = 0; } if (from > 1 && !qs) setTimeout(() => caption('Stretch ' + from + ' of ' + LAST, HOME_MI[from - 1] + ' mi to home. Picking up where you stopped.', 5), 900); }
  await initPost(); step(0.016); draw();
  $('load').classList.add('off'); if (MANUAL) window.__pin(); splash = !MANUAL; splashEnd = performance.now() + 8000;
  if (bridgeReady) { try { B_.platform.sendMessage('game_ready');
    B_.platform.on(B_.EVENT_NAME.PAUSE_STATE_CHANGED, (p) => { paused = !!p || document.hidden; audio.pause(paused); });
    B_.platform.on(B_.EVENT_NAME.AUDIO_STATE_CHANGED, (en) => { audio.platformOff = !en; audio.mute(audio.muted); });
    B_.advertisement.on(B_.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, (stt) => { adOpen = stt === 'opened'; paused = adOpen || document.hidden; audio.pause(paused); }); } catch (e) {} }
  if (!MANUAL) requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
  window.__ready = true;
}
window.__game = { slow() { const out = [[!!post, quality.level]]; for (let k = 0; k < 5; k++) { quality.wait = 0; quality.acc = quality.n = 0; for (let i = 0; i < 45; i++) watch(0.05, true); out.push([!!post, quality.level]); } return out; }, get side() { return { rail: railIM.count, fence: fencePostIM.count, refl: reflPostIM.count, boards: boards.filter((b) => b.visible).length, boardAhead: Math.min(1e9, ...boards.filter((b) => b.visible && b.userData.s > car.s).map((b) => b.userData.s - car.s)), miles: mileSigns.map((m) => m.s < 0 ? null : [Math.round(m.s - run.s0), m.miles]) }; }, get myLights() { return myLights.map((l) => l.position.toArray().map((x) => +x.toFixed(2))); }, get seq() { return seq; }, get people() { return people; }, get free() { return FREE; }, homeNdc() { camera.updateMatrixWorld(); const w = beacon.getWorldPosition(new THREE.Vector3()), v = w.clone().project(camera), o = roadAt(car.s + 400, {}), hz = new THREE.Vector3(o.x, o.y, o.z).project(camera); return [v.x, v.y, home.visible, v.y - hz.y]; }, car, cam, input, audio, camera, scene, renderer, run, cars, cans, TUNE, store, demo, startLeg, cardGo, startDemo, setTime, get tod() { return tod; }, LANE, station, get frames() { return frames; }, get splash() { return splash; }, get bridgeReady() { return bridgeReady; },
  roadAt: (s) => roadAt(s, {}), kappa, HW, LIMIT, quality,
  probe() { camera.updateMatrixWorld(); carRoot.updateMatrixWorld(true); const v = carRoot.position.clone().setY(carRoot.position.y + 1).project(camera), a = carRoot.localToWorld(new THREE.Vector3(-1.1, 1, 0)).project(camera), b = carRoot.localToWorld(new THREE.Vector3(1.1, 1, 0)).project(camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, w: Math.abs(a.x - b.x) / 2, dust: dust.filter((p) => p.life > 0).length, skids: skI, wheels: wheels.length, scrollTop: (document.scrollingElement || document.documentElement).scrollTop, state: run.state, fuel: run.fuel, carsNear: cars.filter((c) => c.g.visible).length, hint: !$('hint').classList.contains('off'), block: blockAt, inst: INST ? Object.fromEntries(Object.entries(INST).map(([k, v]) => [k, v.n])) : null, mesas: mesas.reduce((n, m) => n + m.count, 0), poles: poles.count }; },
  advance(sec, fn, draw = true) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { if (fn) fn(i / 60); step(1 / 60); } if (draw) { globalThis.__draw(); frames++; } },
  set paused(p) { paused = p; }, get paused() { return paused; } };
boot().catch((e) => { console.error(e); $('load').textContent = 'Could not start 3D on this device'; });
