// Sundown Drive — stage 1a: the feel of driving. A winding desert highway at golden hour, one control (drag left/right).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const Q = new URLSearchParams(location.search);
const MANUAL = Q.has('manual');            // robot: frames advance only through __game.advance()
const stage = document.getElementById('stage'), canvas = document.getElementById('view');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- the road: an endless curve, defined by its heading
const STEP = 3, HW = 6.75, LANE = 3.7;      // node spacing (m), half road width incl. shoulders, lane width
const theta = (s) => 0.55 * Math.sin(s / 150) + 0.2 * Math.sin(s / 75 + 1.3) + 0.12 * Math.sin(s / 310 + 4);
const kappa = (s) => 0.55 / 150 * Math.cos(s / 150) + 0.2 / 75 * Math.cos(s / 75 + 1.3) + 0.12 / 310 * Math.cos(s / 310 + 4);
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
const SUN_AZ = -0.3, SUN_EL = 0.15;        // a little left of the road's mean heading, low over the horizon
const SUN = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));

const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sun: { value: SUN }, c0: { value: FOG }, c1: { value: new THREE.Color('#ff8a5c') }, c2: { value: new THREE.Color('#d9627c') }, c3: { value: new THREE.Color('#5a4a8c') }, c4: { value: new THREE.Color('#232a5c') }, glow: { value: new THREE.Color('#ffd9a0') } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun, c0, c1, c2, c3, c4, glow;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 n = normalize(d); float e = n.y;
      vec3 col = mix(c0, c1, smoothstep(0.0, 0.07, e)); col = mix(col, c2, smoothstep(0.05, 0.22, e)); col = mix(col, c3, smoothstep(0.18, 0.5, e)); col = mix(col, c4, smoothstep(0.45, 0.95, e));
      float sd = max(dot(n, sun), 0.0);
      col += glow * (pow(sd, 6.0) * 0.55 + pow(sd, 40.0) * 0.9);
      // long thin clouds, lit from below by the low sun
      float az = atan(n.x, -n.z); vec2 cp = vec2(az * 3.0, e * 22.0);
      float cl = smoothstep(0.52, 0.8, vn(cp) * 0.65 + vn(cp * vec2(2.3, 2.0) + 7.0) * 0.35) * smoothstep(0.03, 0.12, e) * (1.0 - smoothstep(0.3, 0.55, e));
      vec3 cc = mix(vec3(0.55, 0.28, 0.42), vec3(1.0, 0.72, 0.5), clamp(pow(sd, 3.0) * 1.3 + (0.2 - e), 0.0, 1.0));
      col = mix(col, cc, cl * 0.7);
      col += vec3(1.0, 0.93, 0.8) * smoothstep(0.99955, 0.9998, sd) * 3.0;   // the sun's disc
      if (e < 0.0) col = c0;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

scene.add(new THREE.HemisphereLight('#ffc9a6', '#8a4b3c', 1.15));
const sun = new THREE.DirectionalLight('#ffb070', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#9fa8ff', 0.55); scene.add(fill, fill.target);   // cool light from behind the camera keeps the car's tail readable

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
const far = new THREE.Mesh(new THREE.CircleGeometry(3500, 40), new THREE.MeshBasicMaterial({ color: FOG }));   // what lies past the rebuilt strip: haze
far.rotation.x = -Math.PI / 2; far.frustumCulled = false; scene.add(far);

function roadTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); const W = 512, H = 1024, m = W / (HW * 2);
  g.fillStyle = '#6b6770'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { const v = 70 + Math.random() * 70 | 0; g.fillStyle = `rgba(${v + 6},${v + 2},${v + 8},${0.2 + Math.random() * 0.25})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 3); }
  const sh = (HW - LANE * 1.5) * m;                                  // shoulder width in px
  g.fillStyle = 'rgba(140,124,118,.5)'; g.fillRect(0, 0, sh, H); g.fillRect(W - sh, 0, sh, H);
  for (let l = 0; l < 3; l++) for (const off of [-0.85, 0.85]) {     // darker wheel tracks in each lane
    const x = sh + (l + 0.5) * LANE * m + off * m; const gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(30,26,30,0)'); gr.addColorStop(0.5, 'rgba(30,26,30,.2)'); gr.addColorStop(1, 'rgba(30,26,30,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 28, H); }
  const lw = 0.26 * m;
  g.fillStyle = '#f3c44e'; g.fillRect(sh - lw / 2, 0, lw, H);         // left edge: solid yellow
  g.fillStyle = '#f4efe6'; g.fillRect(W - sh - lw / 2, 0, lw, H);     // right edge: solid white
  for (let l = 1; l < 3; l++) g.fillRect(sh + l * LANE * m - lw / 2, 0, lw, H * 0.25);   // lane dashes: 3 m on, 9 m off
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const rGeo = new THREE.BufferGeometry();
const rPos = new Float32Array(ROWS * 2 * 3), rUv = new Float32Array(ROWS * 2 * 2), rNor = new Float32Array(ROWS * 2 * 3);
{ const idx = []; for (let r = 0; r < ROWS - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < ROWS * 2; i++) rNor[i * 3 + 1] = 1;
  rGeo.setIndex(idx); rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3)); rGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2)); rGeo.setAttribute('normal', new THREE.BufferAttribute(rNor, 3)); }
const road = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.74, metalness: 0, side: THREE.DoubleSide }));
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
  rGeo.attributes.position.needsUpdate = rGeo.attributes.uv.needsUpdate = true;
  if (!INST) return;
  // --- roadside things, placed by a hash of their cell so they are always the same when you come back to them
  const c0 = Math.floor(i0 / BLOCK), cells = Math.floor(ROWS / BLOCK) - 1; for (const k in INST) INST[k].begin();
  let np = 0, nw = 0;
  for (let ci = c0; ci < c0 + cells; ci++) { const s0 = ci * BLOCK * STEP;
    for (let side = -1; side <= 1; side += 2) { const hs = side + 2;
      const put = (inst, k, uMin, uSpan, hMin, hSpan, fat = 1) => { const s = s0 + hash(ci, hs, k) * 12, r = hash(ci, hs, k + 50), u = side * (uMin + r * r * uSpan); roadAt(s, A); const x = A.x + A.rx * u, z = A.z + A.rz * u, h = hMin + hash(ci, hs, k + 90) * hSpan;
        inst.add(x, terrainH(x, z, u, A.y) - 0.05 * h, z, h * fat, h, h * fat, hash(ci, hs, k + 130) * 6.28, (hash(ci, hs, k + 170) - 0.5) * 0.12); };
      put(INST.bush, 1, HW + 2.5, 70, 0.45, 0.7, 1.5); put(INST.bush, 2, HW + 4, 90, 0.5, 0.9, 1.4); if (hash(ci, hs, 3) < 0.6) put(INST.bushL, 3, HW + 6, 60, 0.9, 0.9, 1.2);
      if (hash(ci, hs, 4) < 0.42) put(INST.cactus, 4, HW + 4.5, 55, 3.0, 3.2); if (hash(ci, hs, 5) < 0.2) put(INST.cactus, 5, HW + 20, 80, 2.4, 2.5);
      if (hash(ci, hs, 6) < 0.4) put(INST.rockS, 6, HW + 3, 50, 0.4, 0.8, 1.3); if (hash(ci, hs, 7) < 0.16) put(INST.rockL, 7, HW + 10, 70, 1.0, 2.2, 1.6); if (hash(ci, hs, 8) < 0.09) put(INST.rockT, 8, HW + 16, 80, 3.0, 5.0); }
    if (ci % POLE_EVERY === 0 && np < 24) { const u = HW + 6.5, at = (cc, o) => { roadAt(cc * BLOCK * STEP, o); o.px = o.x + o.rx * u; o.pz = o.z + o.rz * u; o.py = terrainH(o.px, o.pz, u, o.y) - 0.3; return o; };
      at(ci, A); at(ci + POLE_EVERY, B); const ry = -A.th;
      poles.setMatrixAt(np++, _m.compose(_v.set(A.px, A.py, A.pz), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)));
      for (const off of [-1.15, 1.15]) for (let k = 0; k < WIRE_SEG; k++) for (let e = 0; e < 2; e++) { const t = (k + e) / WIRE_SEG, sag = 4 * t * (1 - t) * 1.1;
        wirePos[nw++] = lerp(A.px + A.rx * off, B.px + B.rx * off, t); wirePos[nw++] = lerp(A.py, B.py, t) + 8.0 - sag; wirePos[nw++] = lerp(A.pz + A.rz * off, B.pz + B.rz * off, t); } } }
  for (const k in INST) INST[k].end(); poles.count = np; poles.instanceMatrix.needsUpdate = true; wires.geometry.setDrawRange(0, nw / 3); wires.geometry.attributes.position.needsUpdate = true;
  // --- mesas on the horizon (one cell = 96 m of road)
  const mc0 = Math.floor(i0 * STEP / 96) - 2, cnt = mesas.map(() => 0);
  for (let mc = mc0; mc < mc0 + 15; mc++) for (let side = -1; side <= 1; side += 2) { const hs = side + 7; if (mc < 0 || hash(mc, hs, 0) > 0.72) continue;
    const s = mc * 96 + hash(mc, hs, 1) * 96, far01 = hash(mc, hs, 2), u = side * (170 + far01 * 560), v = Math.floor(hash(mc, hs, 3) * 5.999), spire = v > 3;
    const R = spire ? 16 + hash(mc, hs, 4) * 22 : 45 + far01 * 60 + hash(mc, hs, 4) * 50, H = (spire ? 50 : 36) + hash(mc, hs, 5) * 55 + far01 * 30;
    roadAt(s, A); const x = A.x + A.rx * u, z = A.z + A.rz * u; let ok = true;
    for (let ss = Math.max(0, s - 900); ss < s + 900 && ok; ss += 45) { roadAt(ss, B); if (Math.hypot(B.x - x, B.z - z) < R * 1.5 + 40) ok = false; }
    if (!ok || cnt[v] >= 40) continue;
    mesas[v].setMatrixAt(cnt[v]++, _m.compose(_v.set(x, G(x, z) - 3, z), _q.setFromEuler(_e.set(0, hash(mc, hs, 6) * 6.28, 0)), _s.set(R, H, R * (0.7 + hash(mc, hs, 7) * 0.6)))); }
  mesas.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; });
}

// ---------------------------------------------------------------- the car
const car = { s: 90, d: 0, dv: 0, v: 26, target: 0, slip: 0, roll: 0, pitch: 0, yaw: 0, steer: 0, spin: 0, bounce: 0, bv: 0, off: 0, aLat: 0, dist: 0, skid: 0 };
const carRoot = new THREE.Group(), chassis = new THREE.Group(); carRoot.add(chassis); scene.add(carRoot);
const wheels = []; const CAR_SCALE = 2.0;
async function buildCar() {
  const g = (await load('truck')).scene; g.scale.setScalar(CAR_SCALE);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.metalness = 0; o.material.roughness = 0.55; } });
  carRoot.add(g); g.updateMatrixWorld(true);
  for (const o of [...g.children]) { if (/^wheel-(front|back)-(left|right)$/.test(o.name)) { o.rotation.order = 'YXZ'; wheels.push(o); } else chassis.attach(o); }
}
// dust: soft points, thrown up by the rear wheels when they slide or leave the tarmac
const DUST = 170, dPos = new Float32Array(DUST * 3), dDat = new Float32Array(DUST * 2), dust = [];
for (let i = 0; i < DUST; i++) dust.push({ life: 0, max: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, size: 1 });
const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('dat', new THREE.BufferAttribute(dDat, 2));
const dustPts = new THREE.Points(dGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, col: { value: new THREE.Color('#e9bb8c') } },
  vertexShader: 'attribute vec2 dat; uniform float px; varying float a; void main(){ a = dat.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = dat.x * px / -mv.z; }',
  fragmentShader: 'uniform vec3 col; varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float k = smoothstep(1.0, 0.1, r); gl_FragColor = vec4(col, k * a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }));
dustPts.frustumCulled = false; scene.add(dustPts); let dustI = 0;
function puff(x, y, z, vx, vz, size, life) { const p = dust[dustI = (dustI + 1) % DUST]; p.x = x; p.y = y; p.z = z; p.vx = vx + (Math.random() - 0.5) * 2; p.vz = vz + (Math.random() - 0.5) * 2; p.vy = 0.8 + Math.random() * 1.4; p.size = size * (0.7 + Math.random() * 0.6); p.life = p.max = life * (0.7 + Math.random() * 0.6); }
// skid marks: a ring buffer of dark quads laid on the tarmac
const SK = 260, skPos = new Float32Array(SK * 12), skCol = new Float32Array(SK * 16), skGeo = new THREE.BufferGeometry();
{ const idx = []; for (let i = 0; i < SK; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } skGeo.setIndex(idx); skGeo.setAttribute('position', new THREE.BufferAttribute(skPos, 3)); skGeo.setAttribute('color', new THREE.BufferAttribute(skCol, 4)); }
const skids = new THREE.Mesh(skGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
skids.frustumCulled = false; scene.add(skids); let skI = 0; const skLast = [null, null];
function skidQuad(w, x, y, z, rx, rz, alpha) { const L = skLast[w]; skLast[w] = { x, y, z, rx, rz, alpha }; if (!L) return; const o = skI * 12, c = skI * 16, hw = 0.15; skI = (skI + 1) % SK;
  const P = [[L.x - L.rx * hw, L.y, L.z - L.rz * hw, L.alpha], [L.x + L.rx * hw, L.y, L.z + L.rz * hw, L.alpha], [x - rx * hw, y, z - rz * hw, alpha], [x + rx * hw, y, z + rz * hw, alpha]];
  P.forEach((p, k) => { skPos[o + k * 3] = p[0]; skPos[o + k * 3 + 1] = p[1] + 0.03; skPos[o + k * 3 + 2] = p[2]; skCol[c + k * 4] = 0.07; skCol[c + k * 4 + 1] = 0.06; skCol[c + k * 4 + 2] = 0.07; skCol[c + k * 4 + 3] = p[3]; });
  skGeo.attributes.position.needsUpdate = skGeo.attributes.color.needsUpdate = true; }

// ---------------------------------------------------------------- input: grab anywhere and drag; the car's lane position follows
const input = { touchId: null, ax: 0, at: 0, used: false, keys: 0 };
const RANGE = () => (HW * 2 + 2) * 1.25;      // metres of sideways travel per screen width
const LIMIT = HW + 3.2;
function firstInput() { if (input.used) return; input.used = true; $('hint').classList.add('off'); audio.start(); }
stage.addEventListener('touchstart', (e) => { if (e.target.closest('.btn')) return; const t = e.changedTouches[0]; if (input.touchId === null) { input.touchId = t.identifier; input.ax = t.clientX; input.at = car.target; } firstInput(); }, { passive: true });
stage.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === input.touchId) car.target = clamp(input.at + (t.clientX - input.ax) / stage.clientWidth * RANGE(), -LIMIT, LIMIT); }, { passive: true });
const touchEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === input.touchId) input.touchId = null; };
stage.addEventListener('touchend', touchEnd, { passive: true }); stage.addEventListener('touchcancel', touchEnd, { passive: true });
let lastTouch = 0; stage.addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true });
stage.addEventListener('mousemove', (e) => { if (performance.now() - lastTouch < 800) return; car.target = clamp((e.clientX / stage.clientWidth - 0.5) * RANGE(), -LIMIT, LIMIT); });
stage.addEventListener('mousedown', (e) => { if (!e.target.closest('.btn')) firstInput(); });
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') input.keys |= 1; else if (k === 'arrowright' || k === 'd') input.keys |= 2; else return; firstInput(); });
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') input.keys &= ~1; else if (k === 'arrowright' || k === 'd') input.keys &= ~2; });
// keep the document parked in the middle of its scroll buffer (see index.html)
{ const SE = document.scrollingElement || document.documentElement; let t = null; const pin = () => { const max = SE.scrollHeight - SE.clientHeight; if (max > 0) SE.scrollTop = Math.min(120, Math.max(1, max - 1)); };
  document.addEventListener('touchstart', pin, { passive: true }); addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(pin, 250); }, { passive: true }); addEventListener('resize', pin); window.__pin = pin; }

// ---------------------------------------------------------------- sound: baked files only (tools/make-audio.py), looped and re-pitched
const audio = { ctx: null, on: false, muted: false, loops: {}, shots: {}, master: null,
  async start() { if (this.ctx || Q.has('nosound')) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC(); this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.master.connect(ctx.destination); ctx.resume && ctx.resume();
    const get = async (f) => ctx.decodeAudioData(await (await fetch('./audio/' + f)).arrayBuffer());
    try { for (const n of ['engine', 'wind', 'skid', 'gravel']) { const buf = await get(n + '.wav'), src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.master); src.start(); this.loops[n] = { src, g }; }
      for (const n of ['whoosh', 'thump']) this.shots[n] = await get(n + '.mp3'); this.on = true;
      const m = ctx.createBufferSource(), mg = ctx.createGain(); m.buffer = await get('bgm.mp3'); m.loop = true; mg.gain.value = 0.42; m.connect(mg); mg.connect(this.master); m.start(); this.loops.bgm = { src: m, g: mg }; } catch (err) { console.warn('audio unavailable', err); } },
  set(n, gain, rate) { const l = this.loops[n]; if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(gain, t, 0.06); if (rate) l.src.playbackRate.setTargetAtTime(rate, t, 0.08); },
  shot(n, gain = 1, rate = 1) { const b = this.shots[n]; if (!b || !this.on) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.master); s.start(); },
  mute(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m || this.platformOff ? 0 : 1, this.ctx.currentTime, 0.03); $('mute-on').style.display = m ? 'none' : ''; $('mute-off').style.display = m ? '' : 'none'; try { localStorage.setItem('sundown.mute', m ? '1' : '0'); } catch (e) {} },
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); } };
try { if (localStorage.getItem('sundown.mute') === '1') audio.mute(true); } catch (e) {}
$('mute').addEventListener('click', () => { audio.start(); audio.mute(!audio.muted); });
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

// ---------------------------------------------------------------- one step of the world
const cam = { th: 0, d: 0, y: 0, fov: 60, shake: 0, init: false };
const P = {}, F = {}; let blockAt = -1, T = 0, portrait = true;
function step(dt) {
  T += dt;
  // --- steering: the finger sets where the car should be; a damped spring carries the weight there
  if (input.keys) car.target = clamp(car.target + ((input.keys & 2 ? 1 : 0) - (input.keys & 1 ? 1 : 0)) * 13 * dt, -LIMIT, LIMIT);
  const k = kappa(car.s), W = 6.2, Z = 0.78;
  const acc = clamp(W * W * (car.target - car.d) - 2 * Z * W * car.dv, -34, 34);     // tyres only grip so much: big moves take a moment
  car.dv = clamp(car.dv + acc * dt, -11.5, 11.5);
  const push = -k * car.v * car.v * 0.22;                       // the curve carries the car wide a little
  car.d = clamp(car.d + (car.dv + push) * dt, -LIMIT - 0.5, LIMIT + 0.5);
  car.aLat = damp(car.aLat, acc * 0.75 + k * car.v * car.v, 10, dt);   // sideways g: your steering + the bend itself
  // --- speed: it drives itself; grass and hard sliding scrub a little off
  const offroad = smooth(HW - 0.9, HW + 0.6, Math.abs(car.d)); car.off = offroad;
  const cruise = lerp(31 + Math.min(7, car.dist / 600), 17, offroad) - Math.abs(car.slip) * 9;
  const vPrev = car.v; car.v = damp(car.v, cruise, car.v < cruise ? 0.45 : 1.3, dt);
  const aLong = (car.v - vPrev) / dt;
  car.s += car.v * dt; car.dist += car.v * dt;
  // --- the body: slide, lean, squat, bounce
  const over = Math.abs(car.aLat) - 5.2;
  car.slip = damp(car.slip, over > 0 ? clamp(over * 0.045, 0, 0.27) * Math.sign(car.aLat) : 0, over > 0 ? 7 : 3.2, dt);
  car.yaw = Math.atan2(car.dv, car.v) * 1.35 + car.slip;
  car.roll = damp(car.roll, clamp(-car.aLat * 0.0135, -0.16, 0.16), 7, dt);       // weight goes to the outside wheels
  car.pitch = damp(car.pitch, clamp(aLong * 0.012, -0.06, 0.06), 6, dt);
  const rough = offroad * (Math.sin(car.s * 1.9) + Math.sin(car.s * 3.1 + 1)) * 0.05 + Math.sin(car.s * 0.9) * 0.004;
  car.bv += (-(car.bounce - rough) * 140 - car.bv * 13) * dt; car.bounce += car.bv * dt;
  car.steer = damp(car.steer, clamp((car.target - car.d) * 0.16 + k * 6 - car.slip * 0.9, -0.5, 0.5), 12, dt);
  car.spin += car.v * dt / (0.3 * CAR_SCALE);
  // --- place it
  roadAt(car.s, P); const x = P.x + P.rx * car.d, z = P.z + P.rz * car.d;
  const gy = lerp(P.y, terrainH(x, z, car.d, P.y) + 0.05, smooth(HW, HW + 1.5, Math.abs(car.d)));
  const slope = (roadAt(car.s + 2, F).y - roadAt(car.s - 2, F).y) / 4;
  carRoot.position.set(x, gy, z); carRoot.rotation.set(-Math.atan(slope), Math.PI - (P.th + car.yaw), 0, 'YXZ');
  chassis.rotation.set(car.pitch + car.bv * 0.012, 0, car.roll); chassis.position.y = car.bounce;
  for (const w of wheels) { w.rotation.x = car.spin; w.rotation.y = w.name.includes('front') ? car.steer : 0; }
  // --- dust, tyre marks
  const sliding = Math.abs(car.slip) > 0.05, heavy = Math.abs(car.slip) > 0.11;
  const hx = Math.sin(P.th + car.yaw), hz = -Math.cos(P.th + car.yaw), sx = Math.cos(P.th + car.yaw), sz = Math.sin(P.th + car.yaw);
  for (let w = 0; w < 2; w++) { const side = w ? 0.85 : -0.85, wx = x - hx * 1.52 + sx * side, wz = z - hz * 1.52 + sz * side;
    if ((sliding || offroad > 0.4) && Math.random() < dt * (offroad > 0.4 ? 40 : 55)) puff(wx, gy + 0.2, wz, -hx * 2 - sx * car.slip * 14, -hz * 2 - sz * car.slip * 14, offroad > 0.4 ? 2.2 : 1.5, 1.2);
    if (heavy && offroad < 0.5) skidQuad(w, wx, gy, wz, sx, sz, clamp((Math.abs(car.slip) - 0.1) * 5, 0, 0.6)); else skLast[w] = null; }
  if (heavy && !car.skid) buzz(18); car.skid = heavy ? 1 : 0;
  if (offroad > 0.5 && !car.wasOff) { audio.shot('thump', 0.5, 0.9 + Math.random() * 0.2); buzz(25); } car.wasOff = offroad > 0.5;
  for (let i = 0; i < DUST; i++) { const p = dust[i]; if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt; }
    const u = 1 - Math.max(0, p.life) / p.max; dPos[i * 3] = p.x; dPos[i * 3 + 1] = p.life > 0 ? p.y : -999; dPos[i * 3 + 2] = p.z; dDat[i * 2] = p.size * (0.6 + u * 1.9); dDat[i * 2 + 1] = p.life > 0 ? 0.34 * (1 - u) * Math.min(1, u * 8) : 0; }
  dGeo.attributes.position.needsUpdate = dGeo.attributes.dat.needsUpdate = true;
  // --- the world window follows
  const b = Math.floor(car.s / STEP / BLOCK); if (b !== blockAt) { blockAt = b; rebuild(b * BLOCK - BACK); }
  // --- camera: low and behind, a beat late, already looking into the bend
  const DIST = portrait ? 15.5 : 11.5, HGT = portrait ? 5.4 : 4.2, look = roadAt(car.s + 26, F).th;
  if (!cam.init) { cam.th = lerp(P.th, look, 0.5); cam.d = car.d * 0.8; cam.y = gy; cam.init = true; }
  cam.th = damp(cam.th, lerp(P.th, look, 0.55) + car.yaw * 0.25, 3.2, dt); cam.d = damp(cam.d, car.d * 0.88, 4.5, dt); cam.y = damp(cam.y, gy, 5, dt);
  const speed01 = clamp((car.v - 20) / 20, 0, 1); cam.fov = damp(cam.fov, (portrait ? 62 : 48) + speed01 * 9, 2, dt);
  const sh = speed01 * 0.028 + offroad * 0.07 + Math.abs(car.slip) * 0.12, shx = Math.sin(T * 47) * Math.sin(T * 31 + 1) * sh, shy = Math.sin(T * 53 + 2) * Math.sin(T * 29) * sh;
  const cx = P.x + P.rx * cam.d - Math.sin(cam.th) * DIST, cz = P.z + P.rz * cam.d + Math.cos(cam.th) * DIST;
  camera.position.set(cx + shx, Math.max(cam.y + HGT, roadAt(car.s - DIST, F).y + 1.6) + shy, cz);
  roadAt(car.s + 20, F); const ld = lerp(cam.d, car.d, 0.45);
  camera.lookAt(F.x + F.rx * ld, lerp(gy, F.y, 0.5) + (portrait ? 3.4 : 0.9), F.z + F.rz * ld);
  camera.rotation.z += -car.aLat * 0.0022;                       // the horizon tips a touch into the bend
  if (Math.abs(camera.fov - cam.fov) > 0.02) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position); far.position.set(camera.position.x, P.y - 9, camera.position.z);
  sun.target.position.set(x + hx * 14, gy, z + hz * 14); sun.position.copy(sun.target.position).addScaledVector(SUN, 200);
  fill.target.position.copy(carRoot.position); fill.position.set(camera.position.x, camera.position.y + 6, camera.position.z);
  // --- sound + numbers
  if (audio.on) { audio.set('engine', 0.2 + speed01 * 0.1, 0.72 + car.v / 38 * 0.75 + Math.abs(car.slip) * 0.25); audio.set('wind', 0.05 + Math.pow(car.v / 38, 2) * 0.3);
    audio.set('skid', offroad < 0.5 ? clamp((Math.abs(car.slip) - 0.06) * 2.2, 0, 0.4) : 0, 0.9 + Math.abs(car.slip) * 0.5); audio.set('gravel', offroad * 0.5, 0.8 + car.v / 40); }
  hud();
}
let hudT = 0, hudS = -1, hudD = -1;
function hud() { if (T - hudT < 0.1 && hudS >= 0) return; hudT = T; const mph = Math.round(car.v * 2.23694), mi = (car.dist / 1609.34).toFixed(1);
  if (mph !== hudS) { $('speed').textContent = hudS = mph; } if (mi !== hudD) { $('dist').firstChild.nodeValue = hudD = mi; } }

// ---------------------------------------------------------------- size, loop, boot
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; portrait = w / h < 1; camera.fov = cam.fov = portrait ? 62 : 48; camera.updateProjectionMatrix();
  dustPts.material.uniforms.px.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)) * 0.5; }
addEventListener('resize', resize);
let last = 0, paused = false, frames = 0;
// if the phone cannot keep up, give up sharpness first, then the shadow's softness — never the motion
const quality = { level: 0, acc: 0, n: 0, wait: 3 };
function watch(dt) { if (MANUAL || Q.has('dpr')) return; if (quality.wait > 0) { quality.wait -= dt; return; } quality.acc += dt; quality.n++; if (quality.acc < 2) return; const avg = quality.acc / quality.n; quality.acc = quality.n = 0;
  if (avg > 1 / 42 && quality.level < 3) { quality.level++; quality.wait = 1.5; const pr = Math.min(window.devicePixelRatio || 1, 2);
    if (quality.level === 1) renderer.setPixelRatio(Math.min(pr, 1.5)); else if (quality.level === 2) { renderer.setPixelRatio(1); sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } else { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } resize(); } }
function frame(t) { if (!MANUAL) requestAnimationFrame(frame); if (paused) { last = t; return; } const dt = Math.min((t - last) / 1000 || 0.016, 0.05); last = t; step(dt); renderer.render(scene, camera); frames++; watch(dt); }
document.addEventListener('visibilitychange', () => { paused = document.hidden; audio.pause(paused); });

const B_ = window.bridge || null; let bridgeReady = false;
async function boot() {
  resize();
  const init = B_ ? B_.initialize().then(() => { bridgeReady = true; }).catch(() => {}) : Promise.resolve();
  const [cactus, bush, bushL, rockS, rockL, rockT] = await Promise.all(['cactus', 'bush', 'bush_large', 'rock_small', 'rock_large', 'rock_tall'].map(load).concat([buildCar()]));
  INST = { cactus: new Inst(cactus.scene, 70), bush: new Inst(bush.scene, 260, { shadow: false }), bushL: new Inst(bushL.scene, 90), rockS: new Inst(rockS.scene, 70, { color: '#b9603f' }), rockL: new Inst(rockL.scene, 40, { color: '#c2633f' }), rockT: new Inst(rockT.scene, 24, { color: '#b5573a' }) };
  await Promise.race([init, new Promise((r) => setTimeout(r, 3000))]);
  step(0.016); renderer.render(scene, camera);
  $('load').classList.add('off'); window.__pin();
  if (bridgeReady) { try { B_.platform.sendMessage('game_ready');
    B_.platform.on(B_.EVENT_NAME.PAUSE_STATE_CHANGED, (p) => { paused = !!p || document.hidden; audio.pause(paused); });
    B_.platform.on(B_.EVENT_NAME.AUDIO_STATE_CHANGED, (en) => { audio.platformOff = !en; audio.mute(audio.muted); }); } catch (e) {} }
  if (!MANUAL) requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
  window.__ready = true;
}
window.__game = { car, cam, input, audio, camera, scene, renderer, get frames() { return frames; }, get bridgeReady() { return bridgeReady; },
  roadAt: (s) => roadAt(s, {}), kappa, HW, LIMIT, quality,
  probe() { const v = carRoot.position.clone().setY(carRoot.position.y + 1).project(camera), a = carRoot.localToWorld(new THREE.Vector3(-1.1, 1, 0)).project(camera), b = carRoot.localToWorld(new THREE.Vector3(1.1, 1, 0)).project(camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, w: Math.abs(a.x - b.x) / 2, dust: dust.filter((p) => p.life > 0).length, skids: skI, wheels: wheels.length, scrollTop: (document.scrollingElement || document.documentElement).scrollTop, hint: !$('hint').classList.contains('off'), block: blockAt, inst: INST ? Object.fromEntries(Object.entries(INST).map(([k, v]) => [k, v.n])) : null, mesas: mesas.reduce((n, m) => n + m.count, 0), poles: poles.count }; },
  advance(sec, fn) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { if (fn) fn(i / 60); step(1 / 60); } renderer.render(scene, camera); frames++; },
  set paused(p) { paused = p; }, get paused() { return paused; } };
boot().catch((e) => { console.error(e); $('load').textContent = 'Could not start 3D on this device'; });
