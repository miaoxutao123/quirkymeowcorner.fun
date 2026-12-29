import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Audio } from './audio.js';
import { createSky, createWater, createClouds, createGulls, Particles, createFireflies, textSprite } from './env.js';
import { createLevels } from './levels/index.js';

const $ = (s) => document.querySelector(s);
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ====================================================================== 渲染基础
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
$('#app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cfe9f3', 55, 170);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);

const hemi = new THREE.HemisphereLight('#d6ecff', '#a08a68', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
sun.position.set(-20, 40, 26);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const SUN_DIR = sun.position.clone().normalize();

const sky = createSky(); scene.add(sky.mesh);
sky.uniforms.sunDir.value.copy(SUN_DIR);
const clouds = createClouds(); scene.add(clouds);
const gulls = createGulls(); scene.add(gulls);
const dust = new Particles(500, false); scene.add(dust.points);
const sparks = new Particles(1400, true); scene.add(sparks.points);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ====================================================================== 加载资源
const loader = new GLTFLoader();
const loadGLB = (url) => new Promise((res, rej) => loader.load(url, res, (e) => {
  if (e.total) $('#loadBar').style.width = `${Math.round((e.loaded / e.total) * 100)}%`;
}, rej));

let HM;
function terrainH(x, z) {
  const { size, n, data } = HM;
  const fx = (x + size) / (2 * size) * n, fz = (z + size) / (2 * size) * n;
  if (fx < 0 || fz < 0 || fx >= n || fz >= n) return -4;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, w = n + 1;
  const a = data[j * w + i], b = data[j * w + i + 1], c = data[(j + 1) * w + i], d = data[(j + 1) * w + i + 1];
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

const [worldGltf, clawdGltf, levelsGltf, hm] = await Promise.all([
  loadGLB('./assets/world.glb'), loadGLB('./assets/clawd.glb'), loadGLB('./assets/levels.glb'), fetch('./assets/heightmap.json').then((r) => r.json()),
]).catch((e) => { $('#loadText').textContent = '加载失败：' + e.message + '（请用本地服务器打开）'; throw e; });
HM = hm;

const water = createWater(HM); scene.add(water.mesh);
water.uniforms.sunDir.value.copy(SUN_DIR);
const fireflies = createFireflies(terrainH); scene.add(fireflies);

const world = worldGltf.scene;
scene.add(world);
world.updateMatrixWorld(true);
const W = (name) => world.getObjectByName(name);

// ====================================================================== 碰撞体
const colliders = [];
const TPL = {};
const toRemove = [];
world.traverse((o) => {
  if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  if (o.name.startsWith('TPL_')) { TPL[o.name.slice(4)] = o; toRemove.push(o); }
});
toRemove.forEach((o) => o.parent.remove(o));
[...levelsGltf.scene.children].forEach((o) => { if (o.name.startsWith('TPL_')) TPL[o.name.slice(4)] = o; });
const tpl = (name) => {
  const m = TPL[name].clone(true); m.position.set(0, 0, 0);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return m;
};
W('Terrain').castShadow = true;

function colliderFrom(o, type, tag = 'solid') {
  const b = new THREE.Box3().setFromObject(o);
  const c = { type, tag, obj: o, bottom: b.min.y, top: b.max.y };
  if (type === 'box') Object.assign(c, { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
  else Object.assign(c, { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, r: Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2 });
  return c;
}
[...world.children].forEach((o) => {
  if (!o.name.startsWith('COL_')) return;
  o.visible = false;
  const type = o.userData.solid === 'circle' ? 'circle' : 'box';
  colliders.push(colliderFrom(o, type, o.name === 'COL_Mushroom' ? 'mushroom' : 'solid'));
});

// ====================================================================== 主角 Clawd
const clawd = clawdGltf.scene.getObjectByName('Clawd');
scene.add(clawd);
clawd.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
function makeRig(root) {
  return {
    root, body: root.getObjectByName('Clawd_Body'),
    armL: root.getObjectByName('Clawd_Arm_L'), armR: root.getObjectByName('Clawd_Arm_R'),
    eyeL: root.getObjectByName('Clawd_Eye_L'), eyeR: root.getObjectByName('Clawd_Eye_R'),
    legs: [0, 1, 2, 3].map((i) => root.getObjectByName(`Clawd_Leg_${i}`)),
  };
}
const CP = makeRig(clawd);
// 克隆一只换色的 Clawd (Gemini 双子关用)
function makeTwin(color) {
  const root = clawd.clone(true);
  const rm = [];
  root.traverse((o) => {
    if (o.name === 'Hat' || o.name === 'Crown') rm.push(o);
    else if (o.isMesh && (o.material.name === 'clawd' || o.material.name === 'clawd_dark')) {
      const dark = o.material.name === 'clawd_dark';
      o.material = o.material.clone(); o.material.color.set(color); if (dark) o.material.color.multiplyScalar(0.75);
    }
  });
  rm.forEach((o) => o.removeFromParent());
  return makeRig(root);
}
// 派对帽 (集齐代币奖励)
const hat = new THREE.Group();
{
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffd23f' : '#4f7fd9'; g.fillRect(0, i * 8, 64, 8); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  cone.position.y = 0.25; cone.castShadow = true;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff5e7e' }));
  pom.position.y = 0.52;
  hat.add(cone, pom);
  hat.position.set(0.3, 0.62, 0); hat.rotation.z = -0.35;
  hat.visible = false; hat.name = 'Hat';
  CP.body.add(hat);
}
// 皇冠 (集齐 8 枚模型徽章奖励)
const crown = new THREE.Group();
{
  const gold = new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.8, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.4 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.12, 16, 1, true), gold); band.material.side = THREE.DoubleSide;
  crown.add(band);
  const gemCols = ['#5ab4ff', '#4fdc82', '#ff4f8b', '#ffffff', '#ff9d4d'];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), gold);
    sp.position.set(Math.cos(a) * 0.22, 0.13, Math.sin(a) * 0.22); crown.add(sp);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshStandardMaterial({ color: gemCols[i], emissive: gemCols[i], emissiveIntensity: 1 }));
    gem.position.set(Math.cos(a) * 0.235, 0.0, Math.sin(a) * 0.235); crown.add(gem);
  }
  crown.position.set(-0.08, 0.7, 0); crown.visible = false; crown.name = 'Crown';
  CP.body.add(crown);
}

// ====================================================================== 游戏状态
const S = {
  started: false, locked: true, ending: false, done: false, time: 0,
  crystals: { blue: false, green: false, orange: false }, inserted: 0,
  tokens: 0, pillarSeq: [], pillarsSolved: false, gateEverOpened: false,
  night: 0, nightTarget: 0, duckTalks: 0,
  level: null, badges: {}, chProg: {}, inputOverride: null, hubSeen: false,
};
const CRYSTAL_INFO = {
  blue: { color: '#5ab4ff', name: '蓝色' }, green: { color: '#4fdc82', name: '绿色' }, orange: { color: '#ff9d4d', name: '橙色' },
};

// ---------------------------------------------------------------- 水晶
const crystals = {};
for (const k of Object.keys(CRYSTAL_INFO)) {
  const m = TPL.Crystal.clone(true);
  const col = new THREE.Color(CRYSTAL_INFO[k].color);
  m.traverse((o) => {
    if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.1, flatShading: true });
  });
  const light = new THREE.PointLight(col, 4, 5, 2);
  m.add(light);
  scene.add(m);
  crystals[k] = { mesh: m, state: 'world', home: new V3(), phase: Math.random() * 6, light };
}
const lift = W('Lift');
const FOUNT = new V3(-12, 1, -1);
crystals.blue.home.set(FOUNT.x, 1.75, FOUNT.z);
crystals.green.home.set(13, 1.0 + 0.78 + 0.55, -5.4);
crystals.orange.home.set(14.4, 6.3 + 0.75, 16.9);
for (const k in crystals) crystals[k].mesh.position.copy(crystals[k].home);

// ---------------------------------------------------------------- 代币
const TOKEN_SPOTS = [
  [0, 3.2 + 0.36 + 0.6, -12.3], [9.7, 4.6 + 0.6, 14.2], [12.0, 5.4 + 0.6, 15.5], [0, 0.62 + 0.6, 25.6],
  [11.9, 1.0 + 0.6, -6.2], [16.0, 2.92 + 0.6, 1.2], [-12, 1.65 + 0.6, -2.6], [-19.5, null, 7.5],
  [18.5, null, -4.5], [-8, null, -14], [5.5, null, -18], [6.8, 5.6, 12.6],
];
// 代币可见性: 自发光金币 + 光晕 + 远处可见的光柱
const tokenMat = new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#ffb300', emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.25, flatShading: true });
const gradTex = (stops, w, h, radial) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const gr = radial ? g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2) : g.createLinearGradient(0, h, 0, 0);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const haloMat = new THREE.SpriteMaterial({ map: gradTex([[0, 'rgba(255,220,120,0.9)'], [0.4, 'rgba(255,200,80,0.35)'], [1, 'rgba(255,200,80,0)']], 128, 128, true), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
const beamMat = new THREE.MeshBasicMaterial({ map: gradTex([[0, 'rgba(255,215,100,0.55)'], [1, 'rgba(255,215,100,0)']], 4, 128, false), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide });
const beamGeo = new THREE.CylinderGeometry(0.12, 0.22, 7, 10, 1, true); beamGeo.translate(0, 3.5, 0);
const tokens = [];
function makeToken(pos, level = null, chapter = null) {
  const m = new THREE.Group();
  const coin = TPL.Token.clone(true); coin.position.set(0, 0, 0); coin.scale.setScalar(1.5);
  coin.traverse((o) => { if (o.isMesh) { o.material = tokenMat; o.castShadow = true; } });
  const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(1.7);
  m.add(coin, halo, new THREE.Mesh(beamGeo, beamMat));
  m.position.copy(pos);
  scene.add(m);
  const tk = { mesh: m, got: false, base: pos.y, level, chapter };
  tokens.push(tk);
  return tk;
}
TOKEN_SPOTS.forEach(([x, y, z]) => makeToken(new V3(x, y ?? terrainH(x, z) + 0.6, z)));
const ISLAND_TOKENS = tokens.length;
// 代币是否属于当前场景 (关卡 + 章节)
const tokenHere = (tk) => tk.level === S.level && (tk.chapter == null || (L && tk.chapter === L.chapter));

// ---------------------------------------------------------------- 终端屏幕
const screen = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 666;
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = W('TerminalScreen');
  mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const g = c.getContext('2d');
  const st = { lines: [], cursor: true, glow: 0.6 };
  st.draw = () => {
    const grd = g.createRadialGradient(512, 333, 50, 512, 333, 640);
    grd.addColorStop(0, '#1b2620'); grd.addColorStop(1, '#070a09');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 666);
    g.font = 'bold 42px "Cascadia Code", Consolas, monospace';
    g.textBaseline = 'top';
    let y = 50;
    for (const ln of st.lines) {
      g.fillStyle = ln.c || '#f0a27a';
      g.shadowColor = g.fillStyle; g.shadowBlur = 14 * st.glow;
      g.fillText(ln.t, 56, y); y += 62;
    }
    if (st.cursor) { g.fillStyle = '#f0a27a'; g.fillRect(56 + (st.cursorX || 0), y + 4, 24, 42); }
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let yy = 0; yy < 666; yy += 4) g.fillRect(0, yy, 1024, 2);
    tex.needsUpdate = true;
  };
  return st;
})();
function slotsLine() {
  return ['blue', 'green', 'orange'].map((k) => (S.crystals[k] ? '[◆]' : '[ ]')).join('  ');
}
function screenOffline() {
  const n = Object.values(S.crystals).filter(Boolean).length;
  screen.lines = [
    { t: 'CLAWD-OS v0.1        电量 ' + [0, 33, 66, 100][n] + '%', c: '#8a9a8e' },
    { t: '> 主终端离线' },
    { t: '> 需要 3 颗能量水晶来启动' },
    { t: '   ' + slotsLine(), c: n === 3 ? '#8be38b' : '#f0a27a' },
    { t: n === 3 ? '> 能量充足！请插入水晶 ' : '> 等待中 ' },
  ];
  screen.draw();
}
screenOffline();
const led = W('TerminalLED');
led.material = new THREE.MeshStandardMaterial({ color: '#ff5040', emissive: '#ff3020', emissiveIntensity: 2 });

// ---------------------------------------------------------------- 石柱谜题
const PILLAR_GLYPH = ['"hi"', 'print', ')', '('];
const PILLAR_ORDER = [1, 3, 0, 2];
const pillars = [0, 1, 2, 3].map((i) => {
  const gem = W(`PillarGem_${i}`);
  gem.material = new THREE.MeshStandardMaterial({ color: '#5a5f66', roughness: 0.3, flatShading: true, emissive: '#000000' });
  const sp = textSprite(PILLAR_GLYPH[i]);
  sp.position.copy(gem.position).add(new V3(0, 0.85, 0));
  scene.add(sp);
  return { obj: W(`Pillar_${i}`), gem, sprite: sp, lit: false, flash: 0 };
});
function setGem(p, mode) {
  const m = p.gem.material;
  if (mode === 'lit') { m.color.set('#ffd27a'); m.emissive.set('#ffb43a'); m.emissiveIntensity = 2.2; p.sprite.redraw(undefined, '#2b2622', 'rgba(255,210,122,0.95)'); }
  else if (mode === 'bad') { m.color.set('#ff6b5a'); m.emissive.set('#ff3020'); m.emissiveIntensity = 2; }
  else if (mode === 'done') { m.color.set('#7fd0ff'); m.emissive.set('#5ab4ff'); m.emissiveIntensity = 2.5; p.sprite.redraw(undefined, '#0d2a3a', 'rgba(127,208,255,0.95)'); }
  else { m.color.set('#5a5f66'); m.emissive.set('#000000'); m.emissiveIntensity = 0; p.sprite.redraw(); }
}

// ---------------------------------------------------------------- 推箱子谜题
const CELL = 1.2, GX0 = 10.6, GZ0 = -2.4;
const cellPos = (i, j) => new V3(GX0 + i * CELL, 1.0, GZ0 + j * CELL);
const BLOCKED = new Set(['1,1', '3,3']);
const crateObj = W('Crate');
const crate = { i: 3, j: 2, start: [3, 2], moving: 0, from: new V3(), to: new V3(), push: 0, pushDir: null, bumpCd: 0 };
crateObj.position.copy(cellPos(crate.i, crate.j));
const crateCol = { type: 'box', tag: 'crate', bottom: 1.0, top: 2.1, minX: 0, maxX: 0, minZ: 0, maxZ: 0, onPush: (di, dj) => tryPushCrate(di, dj), pushState: crate };
colliders.push(crateCol);
const gateObj = W('Gate');
const gateCol = { type: 'box', tag: 'gate', minX: 12.4, maxX: 13.6, minZ: -3.12, maxZ: -2.88, bottom: 1.0, top: 2.8 };
colliders.push(gateCol);
const plateObj = W('Plate');
let plateGlow = null;
plateObj.traverse((o) => { if (o.isMesh && o.material.name === 'plate_glow') { o.material = o.material.clone(); plateGlow = o.material; } });
let gateOpen = 0, platePressed = false;

function tryPushCrate(di, dj) {
  if (crate.moving > 0) return;
  const ni = crate.i + di, nj = crate.j + dj;
  if (ni < 0 || ni > 4 || nj < 0 || nj > 4 || BLOCKED.has(`${ni},${nj}`)) {
    if (crate.bumpCd <= 0) { Audio.bump(); crate.bumpCd = 0.6; }
    return;
  }
  crate.from.copy(crateObj.position); crate.to.copy(cellPos(ni, nj));
  crate.i = ni; crate.j = nj; crate.moving = 1;
  Audio.push();
  dust.burst(crateObj.position.clone().add(new V3(0, 0.1, 0)), 10, { color: '#d9c7a0', speed: 1.5, up: 0.6, size: 0.35, life: 0.6, grav: -1 });
}

// ---------------------------------------------------------------- 其它可交互物
const mushCap = W('MushroomCap');
const bellBody = W('Bell_Body');
const leverHandle = W('Lever_Handle');
const fire = W('Fire');
const boat = W('Boat');
const duck = W('Duck');
const fountainWater = W('FountainWater');
fire.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissiveIntensity = 1.6; o.material.color.set('#ff8a2a'); } });
colliders.push({ type: 'box', tag: 'solid', minX: 10.9, maxX: 15.1, minZ: -7.3, maxZ: -2.75, bottom: 3.4, top: 3.7 }); // 宝库屋顶: 不能从墙头钻进去
const fireLight = new THREE.PointLight('#ff9a3c', 3, 9, 2); fireLight.position.copy(fire.position).add(new V3(0, 0.8, 0)); scene.add(fireLight);
const lanternMats = new Set();
world.traverse((o) => { if (o.isMesh && o.material.name === 'glow') lanternMats.add(o.material); });
const nightLights = [new V3(1.4, 2.7, 3.0), new V3(-5.5, 2.8, 3.0), new V3(6.0, 2.8, 4.5), new V3(0, 6, -12)].map((p) => {
  const l = new THREE.PointLight('#ffc86b', 0, 10, 2); l.position.copy(p); scene.add(l); return l;
});
let bellSwing = 0, mushSquash = 0, leverAnim = 0, duckHop = 0;

// ---------------------------------------------------------------- 花 & 蝴蝶
const flowers = [];
{
  const petalColors = ['#ff8fb1', '#ffffff', '#b28dff', '#ffb347', '#7fc8ff', '#ff6b6b'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const avoid = (x, z) => Math.hypot(x + 12, z + 1) < 7.5 || (x > 9 && x < 17 && z > -7.8 && z < 4) || Math.hypot(x, z - 8) < 3.5 ||
    Math.hypot(x, z + 15) < 6 || Math.abs(x) < 1.4 || Math.hypot(x - 6.8, z - 12.6) < 1.6 || Math.hypot(x - 5.5, z + 4.5) < 2.8;
  let tries = 0;
  for (let c = 0; c < 16 && tries < 2000; tries++) {
    const cx = Math.random() * 40 - 20, cz = Math.random() * 40 - 20, h = terrainH(cx, cz);
    if (h < 0.9 || h > 3.3 || avoid(cx, cz)) continue;
    c++;
    const pm = petalColors[c % petalColors.length];
    for (let k = 0; k < 7; k++) {
      const x = cx + (Math.random() - 0.5) * 3, z = cz + (Math.random() - 0.5) * 3, y = terrainH(x, z);
      if (y < 0.9 || avoid(x, z)) continue;
      const f = TPL.Flower.clone(true);
      f.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.material.name === 'petal') o.material = pm; } });
      const s = 0.9 + Math.random() * 0.6;
      f.scale.setScalar(s);
      f.position.set(x, y, z);
      f.rotation.y = Math.random() * 6;
      scene.add(f);
      flowers.push({ obj: f, base: y, tx: 0, tz: 0, hop: 0, hopDelay: 0 });
    }
  }
}
const butterflies = [];
{
  const geo = new THREE.CircleGeometry(0.13, 5, 0, Math.PI); geo.rotateZ(-Math.PI / 2); geo.translate(0.09, 0, 0);
  const cols = ['#ffd23f', '#ffffff', '#ff8fb1', '#7fc8ff'];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: cols[i % 4], side: THREE.DoubleSide, roughness: 0.8 });
    const l = new THREE.Mesh(geo, mat), r = new THREE.Mesh(geo, mat); r.scale.x = -1;
    l.rotation.x = r.rotation.x = -Math.PI / 2;
    const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(l); wr.add(r); g.add(wl, wr);
    const home = flowers[(Math.random() * flowers.length) | 0]?.obj.position.clone() ?? new V3(0, 1, 0);
    scene.add(g);
    butterflies.push({ g, wl, wr, home, ph: Math.random() * 10, pos: home.clone().add(new V3(0, 1, 0)), flee: new V3() });
  }
}

// ====================================================================== 玩家控制
const PH = 0.9, PR = 0.42, STEP = 0.36, BOUNCE = 13.8;
const PHYS_DEFAULT = { g: 22, jump: 7.2, swim: false, speed: 1, air: 7.5, maxFall: 60 };
const PHYS = { ...PHYS_DEFAULT };
function newBody(pos, facing = Math.PI) {
  return {
    pos: pos.clone(), vel: new V3(), onGround: false, ground: 'terrain', groundCol: null, facing, coyote: 0, jumpBuf: 0, swimCd: 0,
    walkPhase: 0, squash: 0, stepT: 0, blinkT: 2 + Math.random() * 2, celebrate: 0, wading: false, contact: null, justJumped: false,
  };
}
const player = Object.assign(newBody(new V3(0, 1, 9)), { lastSafe: new V3(0, 1, 9), safeT: 0, onGround: true });
const keys = new Set();
const touchMove = { x: 0, y: 0 };
const camCtl = { yaw: 0, pitch: 0.42, dist: 8.5, target: new V3(0, 2, 9), override: null, fixed: null, lock: null };
// 当前所在场景 (小岛或某个关卡) 的物理上下文
const ctx = { cols: colliders, ground: terrainH, killY: -0.6, interactables: null, collectors: [player] };
let L = null;   // 当前关卡对象, null = 在小岛上

function insideXZ(c, x, z, m) {
  if (c.type === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + m;
  return x > c.minX - m && x < c.maxX + m && z > c.minZ - m && z < c.maxZ + m;
}
function groundAt(x, z, maxTop, cols = ctx.cols) {
  let g = ctx.ground(x, z), tag = 'terrain', col = null;
  for (const c of cols) {
    if (c.top <= maxTop && c.top > g && insideXZ(c, x, z, 0.22)) { g = c.top; tag = c.tag; col = c; }
  }
  return [g, tag, col];
}

function physicsStep(body, dt, move, running, cols = ctx.cols, quiet = false) {
  const p = body.pos, v = body.vel;
  const prevFeet = p.y;
  const speed = (running ? 7.2 : 4.4) * (body.wading ? 0.6 : 1) * PHYS.speed;
  const accel = body.onGround ? 14 : PHYS.air;
  v.x = damp(v.x, move.x * speed, accel, dt);
  v.z = damp(v.z, move.z * speed, accel, dt);
  body.swimCd -= dt;
  if (PHYS.swim) {
    // 游泳: 空格随时划水上浮
    if (body.jumpBuf > 0 && body.swimCd <= 0) {
      v.y = PHYS.jump; body.swimCd = 0.3; body.jumpBuf = 0; body.onGround = false; body.justJumped = true;
      if (!quiet) { Audio.swim(); for (let i = 0; i < 5; i++) sparks.emit(p.clone().add(new V3((Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5)), new V3(0, 1.5 + Math.random(), 0), '#bfe9ff', 0.15, 1.2, 1); }
    }
  } else if (body.jumpBuf > 0 && (body.onGround || body.coyote > 0)) {
    // 跳跃 (带土狼时间 + 输入缓冲)
    v.y = PHYS.jump; body.onGround = false; body.coyote = 0; body.jumpBuf = 0; body.justJumped = true;
    body.squash = -0.25;
    if (!quiet) { Audio.jump(); dust.burst(p.clone().add(new V3(0, 0.05, 0)), 6, { color: '#e9dcc0', speed: 1.2, up: 0.4, size: 0.3, life: 0.4, grav: -1 }); }
  }
  v.y = Math.max(v.y - PHYS.g * dt, -PHYS.maxFall);
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;

  // 头顶
  for (const c of cols) {
    if (c.bottom >= prevFeet + PH - 0.02 && c.bottom < p.y + PH && insideXZ(c, p.x, p.z, -0.05)) {
      p.y = c.bottom - PH; v.y = Math.min(v.y, 0);
    }
  }
  // 水平碰撞
  body.contact = null;
  for (const c of cols) {
    if (c.top <= p.y + STEP || c.bottom >= p.y + PH) continue;
    if (c.type === 'circle') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + PR;
      if (d < m && d > 1e-5) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    } else {
      const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < PR * PR) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2); p.x = cx + dx / d * PR; p.z = cz + dz / d * PR;
          body.contact = { c, nx: -dx / d, nz: -dz / d };
        } else {
          const l = p.x - c.minX, r = c.maxX - p.x, b = p.z - c.minZ, f = c.maxZ - p.z, m = Math.min(l, r, b, f);
          if (m === l) p.x = c.minX - PR; else if (m === r) p.x = c.maxX + PR; else if (m === b) p.z = c.minZ - PR; else p.z = c.maxZ + PR;
        }
      }
    }
  }
  // 地面
  const [gh, tag, gcol] = groundAt(p.x, p.z, Math.max(prevFeet, p.y) + STEP, cols);
  const wasGround = body.onGround;
  if (p.y <= gh) {
    if (v.y < -9 && !quiet) { body.squash = 0.35; Audio.land(); dust.burst(new V3(p.x, gh + 0.05, p.z), 12, { color: '#e9dcc0', speed: 2.2, up: 0.5, size: 0.35, life: 0.5, grav: -1 }); }
    p.y = gh;
    if (tag === 'mushroom' && v.y <= 0) {
      v.y = BOUNCE; body.onGround = false; mushSquash = 1; body.squash = -0.4; Audio.boing();
      sparks.burst(new V3(p.x, gh + 0.2, p.z), 18, { color: '#ffe0e6', speed: 3, up: 2, size: 0.25, life: 0.6 });
    } else {
      v.y = Math.max(v.y, 0); body.onGround = true; body.ground = tag; body.groundCol = gcol;
    }
  } else if (wasGround && v.y <= 0 && p.y - gh < 0.3 && !PHYS.swim) {
    p.y = gh; body.onGround = true; body.ground = tag; body.groundCol = gcol; v.y = 0;    // 下坡吸附
  } else {
    if (wasGround) body.coyote = 0.12;
    body.onGround = false; body.groundCol = null;
  }
}

// 读取方向输入, 返回世界空间移动向量
function readMove() {
  if (S.locked) return { move: new V3(), running: false };
  if (S.inputOverride) return S.inputOverride();
  let ix = 0, iy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  ix += touchMove.x; iy += touchMove.y;
  const il = Math.hypot(ix, iy);
  if (il > 1) { ix /= il; iy /= il; }
  const fw = new V3(-Math.sin(camCtl.yaw), 0, -Math.cos(camCtl.yaw));
  const rt = new V3(Math.cos(camCtl.yaw), 0, -Math.sin(camCtl.yaw));
  const move = fw.multiplyScalar(iy).add(rt.multiplyScalar(ix));
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(touchMove.x, touchMove.y) > 0.95;
  return { move, running };
}
function turnToward(body, move, dt) {
  if (move.lengthSq() > 0.01) {
    const target = Math.atan2(move.x, move.z);
    let d = target - body.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
    body.facing += d * (1 - Math.exp(-14 * dt));
  }
}

function updatePlayer(dt) {
  const p = player.pos, v = player.vel;
  const { move, running } = readMove();
  player.coyote -= dt; player.jumpBuf -= dt;
  if (PHYS.swim && keys.has('Space') && !S.locked) player.jumpBuf = 0.1;   // 按住空格持续划水
  // 站在移动平台上: 跟着平台走
  if (player.onGround && player.groundCol?.d) p.add(player.groundCol.d);
  player.justJumped = false;

  const sub = 3;
  for (let s = 0; s < sub; s++) physicsStep(player, dt / sub, move, running);
  if (L?.afterPlayer) L.afterPlayer(dt, move, running);

  // 推箱子: 贴着可推动的物体持续朝它走 (小岛木箱、GLM 字母箱共用)
  const ct = player.contact;
  if (ct && ct.c.onPush && player.onGround && move.lengthSq() > 0.2) {
    const st = ct.c.pushState;
    const ax = Math.abs(move.x) > Math.abs(move.z);
    const di = ax ? Math.sign(move.x) : 0, dj = ax ? 0 : Math.sign(move.z);
    const ccx = (ct.c.minX + ct.c.maxX) / 2, ccz = (ct.c.minZ + ct.c.maxZ) / 2;
    const aligned = ax ? Math.abs(p.z - ccz) < 0.5 : Math.abs(p.x - ccx) < 0.5;
    const facing = (di * ct.nx + dj * ct.nz) > 0.7;
    const key = `${di},${dj}`;
    if (aligned && facing) {
      if (st.pushDir !== key || st.pushCol !== ct.c) { st.pushDir = key; st.pushCol = ct.c; st.push = 0; }
      st.push += dt;
      if (st.push > 0.22) { ct.c.onPush(di, dj); st.push = -0.2; }
    } else st.push = 0;
  }

  turnToward(player, move, dt);

  if (!L) {
    // 涉水 / 落水
    player.wading = p.y < 0.05 && player.onGround;
    if (player.wading && Math.hypot(v.x, v.z) > 1 && Math.random() < 0.3) {
      dust.emit(new V3(p.x + (Math.random() - 0.5) * 0.6, 0.05, p.z + (Math.random() - 0.5) * 0.6), new V3(0, 1.5, 0), '#ffffff', 0.25, 0.4, -6);
    }
    if (p.y < -0.6 && !S.ending) respawn();
    if (player.onGround && p.y > 0.3 && player.ground !== 'mushroom' && player.ground !== 'crate') {
      player.safeT -= dt;
      if (player.safeT <= 0) { player.lastSafe.copy(p); player.safeT = 0.4; }
    }
  } else {
    player.wading = false;
    if (p.y < ctx.killY) hurt(L.fallText || '掉下去了！');
  }

  // 脚步
  const hs = Math.hypot(v.x, v.z);
  if (player.onGround && hs > 1.5) {
    player.walkPhase += dt * hs * 3.1;
    player.stepT -= dt * hs;
    if (player.stepT <= 0) {
      player.stepT = 1.6; Audio.step();
      if (!player.wading) dust.emit(new V3(p.x, p.y + 0.05, p.z), new V3((Math.random() - 0.5), 0.6, (Math.random() - 0.5)), '#eadfc6', 0.28, 0.45, -1);
    }
  } else player.walkPhase = damp(player.walkPhase, Math.round(player.walkPhase / Math.PI) * Math.PI, 10, dt);

  animateRig(CP, player, dt, hs);
}

// 关卡内受伤 / 掉落: 回到检查点
function hurt(msg, sound = 'zap') {
  if (respawning || !L) return;
  respawning = true;
  Audio[sound]?.();
  sparks.burst(player.pos.clone().add(new V3(0, 0.5, 0)), 24, { color: '#ffffff', speed: 3, up: 2, size: 0.3, life: 0.6, grav: -4 });
  if (msg) toast(msg);
  $('#fade').style.opacity = 0.7;
  setTimeout(() => {
    player.pos.copy(L.checkpoint); player.vel.set(0, 0, 0); player.onGround = false;
    L.onRespawn?.();
    $('#fade').style.opacity = 0; respawning = false;
  }, 420);
}

let respawning = false;
function respawn() {
  if (respawning) return;
  respawning = true;
  Audio.splash();
  sparks.burst(new V3(player.pos.x, 0.1, player.pos.z), 30, { color: '#d6f4ff', speed: 3, up: 4, size: 0.3, life: 0.8, grav: -12 });
  toast('扑通！Clawd 不会游泳……');
  $('#fade').style.opacity = 0.85;
  setTimeout(() => {
    player.pos.copy(player.lastSafe); player.vel.set(0, 0, 0);
    $('#fade').style.opacity = 0; respawning = false;
  }, 450);
}

function animateRig(CP, player, dt, hs) {
  const t = performance.now() / 1000;
  CP.root.position.copy(player.pos);
  CP.root.rotation.y = player.facing;
  const ph = player.walkPhase;
  const amp = clamp(hs / 4.4, 0, 1.3);
  const air = !player.onGround;
  // 腿: 对角线成对摆动
  CP.legs.forEach((l, i) => {
    const s = (i === 0 || i === 3) ? 1 : -1;
    const target = air ? (i < 2 ? -0.5 : 0.5) : Math.sin(ph) * 0.7 * amp * s;
    l.rotation.x = damp(l.rotation.x, target, 20, dt);
  });
  // 手臂
  const cel = player.celebrate > 0;
  const armWave = cel ? Math.sin(t * 14) * 0.5 + 1.0 : air ? 0.9 : Math.sin(ph) * 0.25 * amp;
  CP.armL.rotation.z = damp(CP.armL.rotation.z, cel || air ? armWave : 0, 16, dt);
  CP.armR.rotation.z = damp(CP.armR.rotation.z, cel || air ? -armWave : 0, 16, dt);
  CP.armL.rotation.x = damp(CP.armL.rotation.x, cel || air ? 0 : Math.sin(ph) * 0.5 * amp, 16, dt);
  CP.armR.rotation.x = damp(CP.armR.rotation.x, cel || air ? 0 : -Math.sin(ph) * 0.5 * amp, 16, dt);
  // 身体: 弹跳、挤压拉伸
  player.squash = damp(player.squash, 0, 9, dt);
  let sq = player.squash;
  if (air) sq += clamp(-player.vel.y * 0.015, -0.18, 0.18);
  const breathe = Math.sin(t * 2.2) * 0.015 * (hs < 0.5 ? 1 : 0);
  CP.body.scale.set(1 + sq * 0.5, 1 - sq + breathe, 1 + sq * 0.5);
  CP.body.position.y = 0.26 + Math.abs(Math.sin(ph)) * 0.06 * amp + (cel ? Math.abs(Math.sin(t * 9)) * 0.12 : 0);
  CP.body.rotation.x = damp(CP.body.rotation.x, clamp(hs * 0.025, 0, 0.18), 8, dt);
  // 眨眼
  player.blinkT -= dt;
  const blink = player.blinkT < 0.12 ? 0.15 : 1;
  if (player.blinkT < 0) player.blinkT = 2 + Math.random() * 3;
  CP.eyeL.scale.y = CP.eyeR.scale.y = blink;
  player.celebrate -= dt;
}

// ====================================================================== 相机
function updateCamera(dt) {
  const tgt = camCtl.target;
  if (camCtl.override) {
    const o = camCtl.override;
    camera.position.lerp(o.pos, 1 - Math.exp(-2.5 * dt));
    tgt.lerp(o.look, 1 - Math.exp(-2.5 * dt));
    camera.lookAt(tgt);
    return;
  }
  if (camCtl.fixed) {
    // 关卡固定机位 (俯视解谜关)
    const f = camCtl.fixed;
    // 竖屏/窄屏时把机位拉远, 保证场地完整可见
    const k = Math.pow(Math.max(1, 1.5 / camera.aspect), 0.55);
    const want = f.look.clone().add(f.pos.clone().sub(f.look).multiplyScalar(k));
    camera.position.lerp(want, 1 - Math.exp(-4 * dt));
    tgt.lerp(f.look, 1 - Math.exp(-4 * dt));
    camera.lookAt(tgt);
    return;
  }
  if (camCtl.lock) { camCtl.yaw = camCtl.lock.yaw; camCtl.pitch = camCtl.lock.pitch; camCtl.dist = camCtl.lock.dist; }
  const want = player.pos.clone().add(new V3(0, 1.1, 0));
  tgt.x = damp(tgt.x, want.x, 10, dt); tgt.z = damp(tgt.z, want.z, 10, dt); tgt.y = damp(tgt.y, want.y, 5, dt);
  const cp = Math.cos(camCtl.pitch);
  const pos = new V3(Math.sin(camCtl.yaw) * cp, Math.sin(camCtl.pitch), Math.cos(camCtl.yaw) * cp).multiplyScalar(camCtl.dist).add(tgt);
  const floor = L ? -1e9 : Math.max(terrainH(pos.x, pos.z), 0) + 0.5;
  if (pos.y < floor) pos.y = floor;
  camera.position.copy(pos);
  camera.lookAt(tgt);
}
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  drag = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!drag || camCtl.fixed || camCtl.lock) return;
  camCtl.yaw -= (e.clientX - drag.x) * 0.006;
  camCtl.pitch = clamp(camCtl.pitch + (e.clientY - drag.y) * 0.004, 0.08, 1.25);
  drag = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', () => { drag = null; });
renderer.domElement.addEventListener('wheel', (e) => { camCtl.dist = clamp(camCtl.dist + e.deltaY * 0.01, 3.5, 16); e.preventDefault(); }, { passive: false });

// ====================================================================== UI: 提示 / 对话 / 吐司
let toastTimer = 0;
function toast(msg, ms = 2400) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
const dlg = { queue: [], cur: null, shown: 0, onDone: null };
function say(lines, onDone) {
  dlg.queue = lines.slice(); dlg.onDone = onDone || null;
  S.locked = true; nextLine();
}
function nextLine() {
  const el = $('#dialog');
  if (dlg.cur && dlg.shown < dlg.cur.text.length) { dlg.shown = dlg.cur.text.length; renderDlg(); return; }
  dlg.cur = dlg.queue.shift();
  if (!dlg.cur) {
    el.classList.add('hidden'); if (!S.ending) S.locked = false;
    const f = dlg.onDone; dlg.onDone = null; f && f();
    return;
  }
  dlg.shown = 0; el.classList.remove('hidden');
  el.querySelector('.who').textContent = dlg.cur.who;
  if (dlg.cur.who === '调试鸭') { Audio.quack(); duckHop = 1; }
  renderDlg();
}
function renderDlg() {
  const txt = dlg.cur.text.slice(0, Math.floor(dlg.shown));
  $('#dialog .text').innerHTML = txt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/`([^`]*)`/g, '<code>$1</code>');
}
function dialogOpen() { return !$('#dialog').classList.contains('hidden'); }
$('#dialog').addEventListener('click', nextLine);

function updateHud() {
  document.querySelectorAll('.slot').forEach((el) => el.classList.toggle('got', S.crystals[el.dataset.k]));
  $('#tok span').textContent = `${S.tokens}/${tokens.length}`;
  $('#badge span').textContent = `${Object.keys(S.badges).length}/8`;
  const n = Object.values(S.crystals).filter(Boolean).length;
  let obj;
  if (L) obj = `<b>${L.title}</b>${L.chapters?.length > 1 ? `（第 ${L.chapter + 1}/${L.chapters.length} 章）` : ''}　按 <kbd>Esc</kbd> 离开`;
  else if (S.done) obj = '<b>完成！</b> 终端已重启。去东北边的星环传送门挑战 AI 模型关卡吧！';
  else if (n === 3) obj = '<b>目标：</b>回到北边山顶，把水晶交给终端';
  else obj = `<b>目标：</b>找回能量水晶（${n}/3）`;
  $('#objective').innerHTML = obj;
}

// ====================================================================== 互动
const D = (who, text) => ({ who, text });
const crystalCount = () => Object.values(S.crystals).filter(Boolean).length;
const interactables = [
  { obj: duck, r: 2.4, label: '和调试鸭聊天', act: talkDuck },
  { obj: W('HintTablet'), r: 2.2, label: '阅读石碑', act: () => say([
    D('古老的石碑', '『最短的问候，由四段咒语组成。』'),
    D('古老的石碑', '『先念出它的名字，再张开嘴，说出问候，最后合上嘴。』'),
    D('Clawd', '……念出名字、张嘴、问候、闭嘴？广场上的四根石柱好像各写着一个词。'),
  ]) },
  ...pillars.map((p, i) => ({ obj: p.obj, r: 1.9, label: () => `唤醒石柱「${PILLAR_GLYPH[i]}」`, act: () => touchPillar(i), enabled: () => !S.pillarsSolved && !p.lit })),
  { obj: W('Lever'), r: 1.8, label: '拉下拉杆（木箱复位）', act: pullLever },
  { obj: W('BellFrame'), r: 2.2, label: '敲钟', act: ringBell },
  { obj: W('Signpost'), r: 2.0, label: '查看路牌', act: () => say([D('路牌', '↑ 北：主终端（山顶）\n← 西：喷泉广场　　→ 东：石院与宝库\n↘ 东南：大红蘑菇　　↓ 南：码头')]) },
  { obj: W('Campfire'), r: 2.0, label: '烤烤火', act: () => {
    sparks.burst(fire.position.clone().add(new V3(0, 0.6, 0)), 40, { color: '#ffb347', speed: 1.5, up: 3, size: 0.18, life: 1.2, grav: 1 });
    say([D('Clawd', '篝火噼啪作响，暖洋洋的。小短手刚好够得着烤一颗棉花糖。')]);
  } },
  { obj: boat, r: 2.6, label: '看看小船', act: () => say([D('Clawd', '一艘小红船。船底有个洞……看来今天出不了海了。')]) },
  { obj: W('Terminal'), pos: new V3(0, 3.2, -11.2), r: 2.8, label: () => crystalCount() === 3 ? '插入能量水晶' : '查看终端', act: useTerminal, enabled: () => !S.done && !S.ending },
];
interactables.forEach((it) => { if (!it.pos) it.pos = it.obj.position.clone(); });
let curInteract = null;

function findInteract() {
  let best = null, bd = 1e9;
  for (const it of (ctx.interactables || interactables)) {
    if (it.enabled && !it.enabled()) continue;
    const dx = it.pos.x - player.pos.x, dz = it.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d < it.r && Math.abs(it.pos.y - player.pos.y) < 2.2 && d < bd) { bd = d; best = it; }
  }
  return best;
}
function doInteract() {
  if (dialogOpen()) { nextLine(); return; }
  if (S.locked || !curInteract) return;
  curInteract.act();
}
$('#prompt').addEventListener('click', doInteract);

function talkDuck() {
  S.duckTalks++;
  const c = S.crystals;
  const lines = [];
  if (S.done) lines.push(D('调试鸭', '嘎嘎！终端亮了！你真是一只了不起的 Clawd。'));
  else if (crystalCount() === 3) lines.push(D('调试鸭', '三颗都齐了！快去北边山顶的终端！'));
  else {
    lines.push(D('调试鸭', `还差 ${3 - crystalCount()} 颗水晶。让我想想……`));
    if (!c.blue) lines.push(D('调试鸭', S.pillarsSolved ? '喷泉里升起了水晶，跳上喷泉边沿就能拿到。' : '西边喷泉旁的石碑写着唤醒石柱的顺序。想想写一行 `print("hi")` 的时候，先写什么？'));
    if (!c.green) lines.push(D('调试鸭', S.gateEverOpened ? '宝库门开了？那就快进去吧！' : '石院里的压力板能打开宝库大门。可你总不能一直站在上面吧？也许木箱能替你站岗。推歪了就拉一下门口的拉杆。'));
    if (!c.orange) lines.push(D('调试鸭', '东南边的红蘑菇弹力惊人！跳上去，在空中按方向键飘向石台。'));
  }
  if (S.duckTalks % 3 === 0 && !S.done) lines.push(D('调试鸭', '小知识：把问题讲给鸭子听，问题往往就自己解决了。嘎。'));
  if (Object.keys(S.badges).length < 8 && S.duckTalks % 2 === 1) lines.push(D('调试鸭', `东北边那座紫色石拱门是「星环传送门」，里面有 8 个 AI 模型的试炼关卡。你已经拿到 ${Object.keys(S.badges).length}/8 枚徽章。`));
  if (S.tokens < tokens.length && S.tokens > 0 && S.duckTalks % 2 === 0) lines.push(D('调试鸭', `你已经捡到 ${S.tokens} 枚代币了。代币头顶有金色光柱，右上角小地图上也有金点。靠近时还会听到叮叮声。`));
  say(lines);
}

function touchPillar(i) {
  const p = pillars[i];
  const step = S.pillarSeq.length;
  if (PILLAR_ORDER[step] === i) {
    S.pillarSeq.push(i); p.lit = true; setGem(p, 'lit'); Audio.note(step);
    sparks.burst(p.gem.position, 16, { color: '#ffd27a', speed: 2, up: 1, size: 0.22, life: 0.7, grav: -2 });
    if (S.pillarSeq.length === 4) solvePillars();
  } else {
    Audio.wrong();
    pillars.forEach((q) => { q.lit = false; q.flash = 0.8; setGem(q, 'bad'); });
    S.pillarSeq = [];
    toast('石柱暗了下去……顺序好像不对。');
  }
}
function solvePillars() {
  S.pillarsSolved = true;
  setTimeout(() => {
    Audio.solve(); pillars.forEach((q) => setGem(q, 'done'));
    toast('喷泉里升起了一颗蓝色水晶！', 3000);
    liftAnim = 0.0001;
  }, 500);
}
let liftAnim = 0;

function pullLever() {
  Audio.lever(); leverAnim = 1;
  if (S.crystals.green) { toast('咔哒。宝库已经空了。'); return; }
  crate.i = crate.start[0]; crate.j = crate.start[1]; crate.moving = 0;
  crateObj.position.copy(cellPos(crate.i, crate.j));
  sparks.burst(crateObj.position.clone().add(new V3(0, 0.6, 0)), 20, { color: '#ffffff', speed: 2, up: 1, size: 0.3, life: 0.6, grav: -1 });
  toast('咔哒！木箱回到了原位。');
}
function ringBell() {
  Audio.bell(); bellSwing = 1;
  flowers.forEach((f) => { f.hopDelay = Math.random() * 0.5; f.hop = 1; });
  butterflies.forEach((b) => b.flee.set((Math.random() - 0.5) * 6, 4, (Math.random() - 0.5) * 6));
  toast('叮——！花儿们被吓得跳了起来。');
}
function useTerminal() {
  const n = crystalCount();
  if (n < 3) {
    say([D('终端', `屏幕上闪着一行字：需要 3 颗能量水晶。\n你现在有 ${n} 颗。`)]);
    return;
  }
  startEnding();
}

// ====================================================================== 收集
function collect(dt) {
  collectTokens();
  if (L) return;
  const center = player.pos.clone().add(new V3(0, 0.45, 0));
  for (const k in crystals) {
    const c = crystals[k];
    if (c.state !== 'world') continue;
    if (k === 'blue' && liftAnim < 1) continue;
    const d = c.mesh.position;
    const reach = k === 'blue' ? (player.pos.y > 1.55 ? 2.6 : 0) : 1.2;   // 蓝水晶: 站上喷泉池沿即可拿到
    if (Math.hypot(d.x - center.x, d.z - center.z) < reach && Math.abs(d.y - center.y) < 1.5) {
      c.state = 'carry'; S.crystals[k] = true;
      Audio.collect(); player.celebrate = 1.2;
      sparks.burst(d.clone(), 40, { color: CRYSTAL_INFO[k].color, speed: 4, up: 2, size: 0.3, life: 0.9, grav: -3 });
      const n = crystalCount();
      toast(`获得 ${CRYSTAL_INFO[k].name}能量水晶（${n}/3）${n === 3 ? ' —— 回终端去！' : ''}`, 3000);
      screenOffline(); updateHud();
    }
  }
}
function collectTokens() {
  for (const body of ctx.collectors) {
    const center = body.pos.clone().add(new V3(0, 0.45, 0));
    for (const tk of tokens) {
      if (tk.got || !tokenHere(tk)) continue;
      const d = tk.mesh.position;
      if (Math.hypot(d.x - center.x, d.z - center.z) < 0.9 && Math.abs(d.y - center.y) < 1.0) {
        tk.got = true; S.tokens++;
        Audio.token();
        sparks.burst(d.clone(), 24, { color: '#ffd84a', speed: 2.5, up: 1.5, size: 0.25, life: 0.7, grav: -4 });
        tk.mesh.visible = false;
        updateHud();
        const el = $('#tok'); el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
        if (S.tokens === tokens.length) {
          hat.visible = true; Audio.fanfare(); player.celebrate = 2;
          toast(`集齐全部 ${tokens.length} 枚代币！Clawd 获得了派对帽 🎉`, 3500);
        } else toast(`代币 ${S.tokens}/${tokens.length}`, 1200);
      }
    }
  }
}
// 靠近未收集的代币时播放提示音, 越近越响越快
let chimeT = 0;
function tokenChime(dt) {
  chimeT -= dt;
  if (chimeT > 0) return;
  let best = 1e9;
  for (const tk of tokens) {
    if (tk.got || !tokenHere(tk)) continue;
    best = Math.min(best, tk.mesh.position.distanceTo(player.pos));
  }
  if (best < 11) { Audio.twinkle(0.012 + (1 - best / 11) * 0.04); chimeT = 0.5 + best * 0.13; }
  else chimeT = 0.5;
}

// ====================================================================== 结局
function startEnding() {
  S.ending = true; S.locked = true;
  $('#prompt').classList.add('hidden');
  camCtl.override = { pos: new V3(5.5, 7.5, -3.0), look: new V3(0, 5.0, -14) };
  player.pos.set(0, 3.2, -9.6); player.vel.set(0, 0, 0); player.facing = Math.PI;
  const order = ['blue', 'green', 'orange'];
  order.forEach((k, i) => {
    setTimeout(() => {
      const c = crystals[k]; c.state = 'fly'; c.flyT = 0; c.flyFrom = c.mesh.position.clone();
      c.flyTo = W(`Socket_${i}`).position.clone().add(new V3(0, 1.15, 0));
    }, 900 + i * 700);
  });
  setTimeout(bootSequence, 900 + 3 * 700 + 600);
}
async function bootSequence() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const lines = [
    { t: '$ clawd --boot', c: '#8a9a8e' },
    { t: '✻ 注入能量水晶 ··· 3/3' },
    { t: '✻ 编译 hello.world ··· 完成' },
    { t: '✻ 连接小岛网络 ··· 完成' },
    { t: '  hello, world!  ✓', c: '#8be38b' },
    { t: '  谢谢你，Clawd ♥', c: '#ffd27a' },
  ];
  screen.lines = []; screen.draw();
  for (const ln of lines) {
    const full = ln.t; const cur = { t: '', c: ln.c }; screen.lines.push(cur);
    for (let i = 1; i <= full.length; i++) { cur.t = full.slice(0, i); screen.cursorX = 0; screen.draw(); Audio.type(); await wait(38); }
    await wait(260);
  }
  led.material.color.set('#5dff8a'); led.material.emissive.set('#20ff60');
  S.done = true; updateHud();
  Audio.fanfare(); player.celebrate = 6;
  beam.visible = true; beamT = 0;
  fireworksT = 7;
  lanternMats.forEach((m) => { m.emissiveIntensity = 8; });
  await wait(3800);
  camCtl.override = null; camCtl.yaw = 0; camCtl.pitch = 0.35; camCtl.dist = 9;
  const sec = Math.floor(S.time);
  $('#eTime').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  $('#eTok').textContent = `${S.tokens}/${tokens.length}`;
  $('#eHint').textContent = '主线完成！东北边的星环传送门通往 8 个 AI 模型关卡，每关都有徽章和隐藏代币。集齐 8 枚徽章，Clawd 会得到一顶皇冠。';
  $('#end').classList.remove('hidden');
}
$('#bEnd').addEventListener('click', () => { $('#end').classList.add('hidden'); S.ending = false; S.locked = false; });

const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 60, 16, 1, true),
  new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
beam.position.set(0, 3.2 + 4.6 + 30, -15.5); beam.visible = false; scene.add(beam);
let beamT = 0, fireworksT = 0, fwCd = 0;

// ====================================================================== 传送门 & 关卡系统
const portalMats = [];
function portalMaterial(color) {
  const m = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; uniform vec3 color; varying vec2 vUv;
      void main(){
        vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 11.0 - time * 3.0) * 0.5 + 0.5;
        float sw2 = sin(a * 5.0 - r * 7.0 + time * 2.0) * 0.5 + 0.5;
        vec3 c = mix(color * 0.55, vec3(1.0), sw * 0.45 * (1.0 - r)) + color * smoothstep(0.6, 1.0, r) * 0.9 + sw2 * 0.12;
        float alpha = smoothstep(1.0, 0.9, r) * (0.7 + 0.3 * sw);
        gl_FragColor = vec4(c, alpha);
      }`,
  });
  portalMats.push(m);
  return m;
}
function makePortalDisc(color) {
  const d = new THREE.Mesh(new THREE.CircleGeometry(1.36, 40), portalMaterial(color));
  d.position.y = 1.75; d.renderOrder = 3;
  return d;
}
// 小岛上的星环传送门
const hubPortal = W('HubPortal');
hubPortal.add(makePortalDisc('#9b7bff'));
{
  const s = textSprite('✦ 星环传送门 · AI 模型试炼', { scale: 0.9, bg: 'rgba(60,40,120,0.85)' });
  s.position.copy(hubPortal.position).add(new V3(0, 4.3, 0)); scene.add(s);
}
const HUB_PORTAL_FRONT = hubPortal.position.clone().add(new V3(0, 0.2, 2.2));
let portalCd = 0;

const levelApi = {
  THREE, scene, camera, player, S, Audio, sparks, dust, keys, touchMove, camCtl, PHYS, ctx,
  tpl, textSprite, toast, say, D, newBody, physicsStep, animateRig, makeTwin, makePortalDisc, portalMaterial, turnToward,
  cloneWorld: (name) => { const m = W(name).clone(true); m.position.set(0, 0, 0); return m; },
  hurt, enterLevel: (id, opts) => enterLevel(id, opts), exitLevel: () => exitLevel(), goIsland: () => goIsland(),
  winLevel: (text) => winLevel(text), winChapter: (text) => winChapter(text), setHud: (html) => setLevelHud(html), updateHud: () => updateHud(),
  levelList: () => MODEL_LEVELS, get level() { return L; }, PHYS_DEFAULT,
};
const LEVELS = createLevels(levelApi);
const MODEL_LEVELS = Object.values(LEVELS).filter((l) => l.id !== 'hub');
for (const lv of Object.values(LEVELS)) {
  (lv.tokens || []).forEach(([x, y, z, ch]) => makeToken(lv.origin.clone().add(new V3(x, y, z)), lv.id, ch ?? null));
}

let transitioning = false;
const refreshTokens = () => tokens.forEach((tk) => { tk.mesh.visible = !tk.got && tokenHere(tk); });
refreshTokens();
const fadeTo = (v, ms = 320) => new Promise((r) => { $('#fade').style.opacity = v; setTimeout(r, ms); });
const islandOnly = () => [world, water.mesh, clouds, gulls, fireflies, ...flowers.map((f) => f.obj), ...butterflies.map((b) => b.g),
  ...Object.values(crystals).map((c) => c.mesh), beam, fireLight, ...nightLights, ...pillars.map((p) => p.sprite)];
function setIslandVisible(v) { islandOnly().forEach((o) => { o.visible = v; }); if (v) beam.visible = S.done; }

function setLevelHud(html) {
  const el = $('#lvl');
  if (html == null) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.classList.toggle('side', !!L?.hudSide);
  const chs = L?.chapters;
  el.querySelector('.lt').textContent = L ? L.title + (chs && chs.length > 1 ? `　第 ${L.chapter + 1}/${chs.length} 章 · ${chs[L.chapter].name}` : '') : '';
  el.querySelector('.lt').style.color = L ? (L.hudColor || L.color) : '';
  el.querySelector('.lo').innerHTML = html;
}

function leaveCurrentLevel() {
  if (!L) return;
  L.exit?.();
  scene.remove(L.group);
  L = null; S.level = null; S.inputOverride = null;
  ctx.collectors = [player];
  camCtl.fixed = null; camCtl.lock = null;
  Object.assign(PHYS, PHYS_DEFAULT);
}
async function enterLevel(id, opts = {}) {
  if (transitioning) return;
  transitioning = true;
  Audio.portal();
  await fadeTo(1);
  const fromIsland = !L;
  leaveCurrentLevel();
  if (fromIsland) { setIslandVisible(false); S.islandReturn = HUB_PORTAL_FRONT.clone(); }
  const lv = LEVELS[id];
  if (!lv.built) { lv.group = new THREE.Group(); lv.cols = []; lv.interactables = []; lv.build(); lv.built = true; }
  scene.add(lv.group);
  L = lv; S.level = id;
  if (lv.chapters) { lv.chapter = Math.min(S.chProg[id] || 0, lv.chapters.length - 1); lv.loadChapter?.(lv.chapter); }
  refreshTokens();
  ctx.cols = lv.cols; ctx.ground = () => -1000; ctx.killY = lv.killY ?? lv.origin.y - 12; ctx.interactables = lv.interactables;
  Object.assign(PHYS, PHYS_DEFAULT, lv.phys || {});
  applyEnv(lv.env);
  placeAtStart(lv);
  lv.enter?.(opts);
  snapCamera();
  updateHud();
  if (!lv.hudSet) setLevelHud(lv.desc);
  await fadeTo(0);
  transitioning = false; portalCd = 1.2;
  sayIntros(lv);
}
function placeAtStart(lv) {
  player.pos.copy(lv.start); player.vel.set(0, 0, 0); player.facing = lv.startFacing ?? Math.PI; player.onGround = false;
  lv.checkpoint = lv.start.clone();
  camCtl.yaw = lv.camYaw ?? player.facing + Math.PI; camCtl.pitch = lv.camPitch ?? 0.42; camCtl.dist = lv.camDist ?? 8.5;
  camCtl.fixed = lv.camera ? { pos: lv.origin.clone().add(lv.camera.pos), look: lv.origin.clone().add(lv.camera.look) } : null;
  camCtl.lock = lv.camLock || null;
}
function snapCamera() {
  camCtl.target.copy(player.pos).add(new V3(0, 1.1, 0));
  if (camCtl.fixed) { camera.position.copy(camCtl.fixed.pos); camCtl.target.copy(camCtl.fixed.look); }
}
// 关卡开场白 + 当前章节的开场白 (各只说一次)
function sayIntros(lv) {
  const lines = [];
  if (lv.intro && !lv.introShown) { lv.introShown = true; lines.push(...lv.intro); }
  const ch = lv.chapters?.[lv.chapter];
  if (ch?.intro && !ch.introShown) { ch.introShown = true; lines.push(...ch.intro.map((t) => D(lv.short, t))); }
  if (lines.length) say(lines);
}
// 章节通关: 不是最后一章就进入下一章, 最后一章颁发徽章
function winChapter(text) {
  const lv = L; if (!lv || lv.won || transitioning) return;
  const n = lv.chapters ? lv.chapters.length : 1;
  if (!lv.chapters || lv.chapter >= n - 1) { winLevel(text); return; }
  lv.won = true;
  Audio.solve(); player.celebrate = 2;
  sparks.burst(player.pos.clone().add(new V3(0, 2, 0)), 50, { color: lv.color, speed: 4, up: 2, size: 0.32, life: 1, grav: -3 });
  S.chProg[lv.id] = Math.max(S.chProg[lv.id] || 0, lv.chapter + 1);
  const next = lv.chapters[lv.chapter + 1];
  say([D(lv.title, text), D('系统', `✔ 第 ${lv.chapter + 1} 章完成！下一章：第 ${lv.chapter + 2} 章「${next.name}」`)], () => gotoChapter(lv.chapter + 1));
}
async function gotoChapter(i) {
  const lv = L; if (!lv || transitioning) return;
  transitioning = true;
  Audio.portal();
  await fadeTo(1);
  S.inputOverride = null; ctx.collectors = [player];
  Object.assign(PHYS, PHYS_DEFAULT, lv.phys || {});
  lv.chapter = i; lv.won = false;
  lv.loadChapter(i);
  refreshTokens();
  placeAtStart(lv);
  lv.enter?.({ chapter: i });
  snapCamera();
  updateHud();
  await fadeTo(0);
  transitioning = false;
  sayIntros(lv);
}
function exitLevel() {
  if (!L || transitioning) return;
  if (L.id === 'hub') goIsland();
  else enterLevel('hub', { returnFrom: L.id });
}
async function goIsland() {
  if (transitioning) return;
  transitioning = true;
  Audio.portal();
  await fadeTo(1);
  leaveCurrentLevel();
  ctx.cols = colliders; ctx.ground = terrainH; ctx.killY = -0.6; ctx.interactables = null;
  setIslandVisible(true); refreshTokens();
  scene.fog.near = 55; scene.fog.far = 170;
  applyNight(S.night);
  player.pos.copy(S.islandReturn || HUB_PORTAL_FRONT); player.vel.set(0, 0, 0); player.facing = 0;
  camCtl.yaw = Math.PI; camCtl.pitch = 0.42; camCtl.dist = 8.5;
  camCtl.target.copy(player.pos).add(new V3(0, 1.1, 0));
  setLevelHud(null); updateHud();
  await fadeTo(0);
  transitioning = false; portalCd = 1.5;
}
function winLevel(text) {
  const lv = L; if (!lv || lv.won) return;
  lv.won = true;
  const first = !S.badges[lv.id];
  S.badges[lv.id] = true;
  S.chProg[lv.id] = 0;   // 再次进入从第 1 章开始
  Audio.badge(); player.celebrate = 3;
  for (let i = 0; i < 4; i++) setTimeout(() => sparks.burst(player.pos.clone().add(new V3((Math.random() - 0.5) * 3, 2.5 + Math.random(), (Math.random() - 0.5) * 3)), 50, { color: lv.color, speed: 5, up: 1, size: 0.35, life: 1.2, grav: -3 }), i * 250);
  updateHud();
  const n = Object.keys(S.badges).length;
  const chs = lv.chapters?.length > 1 ? `全部 ${lv.chapters.length} 章通关！` : '';
  const lines = [D(lv.title, text), D('系统', first ? `🏅 ${chs}获得「${lv.short}」徽章！（${n}/8）` : `${chs}再次通关！`)];
  if (first && n === 8) lines.push(D('系统', '👑 集齐全部 8 枚 AI 模型徽章！Clawd 获得了皇冠！'));
  say(lines, () => {
    lv.won = false;
    if (n === 8) { crown.visible = true; Audio.fanfare(); }
    exitLevel();
  });
}

// 关卡环境: 天空、雾、灯光
function applyEnv(e) {
  sky.uniforms.top.value.set(e.top); sky.uniforms.horizon.value.set(e.hor); sky.uniforms.bottom.value.set(e.bot);
  sky.uniforms.night.value = e.stars ?? 0;
  sky.uniforms.sunColor.value.set(e.sunDisc ?? '#000000');
  scene.fog.color.set(e.fog[0]); scene.fog.near = e.fog[1]; scene.fog.far = e.fog[2];
  hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2];
  sun.color.set(e.sun[0]); sun.intensity = e.sun[1];
  renderer.toneMappingExposure = e.exp ?? 1;
}

// ---------------------------------------------------------------- 小地图
const mm = $('#minimap'), mmg = mm.getContext('2d');
const MM = 150, MM_R = 27;
const mmBg = document.createElement('canvas'); mmBg.width = mmBg.height = MM;
{
  const g = mmBg.getContext('2d'), img = g.createImageData(MM, MM);
  for (let j = 0; j < MM; j++) for (let i = 0; i < MM; i++) {
    const x = (i / MM * 2 - 1) * MM_R, z = (j / MM * 2 - 1) * MM_R, h = terrainH(x, z);
    let c;
    if (h < -0.8) c = [38, 120, 180]; else if (h < 0) c = [70, 175, 200]; else if (h < 0.6) c = [232, 214, 160];
    else c = [110 + h * 10, 170 + h * 8, 90];
    const k = (j * MM + i) * 4; img.data.set([c[0], c[1], c[2], 255], k);
  }
  g.putImageData(img, 0, 0);
}
let mmT = 0;
function drawMinimap(dt, t) {
  mmT -= dt; if (mmT > 0) return; mmT = 0.08;
  const g = mmg;
  g.clearRect(0, 0, MM, MM);
  g.save(); g.beginPath(); g.arc(MM / 2, MM / 2, MM / 2 - 2, 0, Math.PI * 2); g.clip();
  let toPx;
  if (!L) {
    g.drawImage(mmBg, 0, 0);
    toPx = (x, z) => [(x / MM_R + 1) / 2 * MM, (z / MM_R + 1) / 2 * MM];
  } else {
    g.fillStyle = 'rgba(20,18,40,0.92)'; g.fillRect(0, 0, MM, MM);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    for (const r of [25, 50]) { g.beginPath(); g.arc(MM / 2, MM / 2, r, 0, Math.PI * 2); g.stroke(); }
    const R = L.radarRange || 30;
    toPx = (x, z) => [MM / 2 + (x - player.pos.x) / R * MM / 2, MM / 2 + (z - player.pos.z) / R * MM / 2];
  }
  const dot = (x, z, col, r = 3.5, shape = 'dot') => {
    const [px, py] = toPx(x, z);
    g.fillStyle = col;
    g.beginPath();
    if (shape === 'diamond') { g.moveTo(px, py - r * 1.4); g.lineTo(px + r, py); g.lineTo(px, py + r * 1.4); g.lineTo(px - r, py); }
    else if (shape === 'ring') { g.lineWidth = 2.5; g.strokeStyle = col; g.arc(px, py, r, 0, Math.PI * 2); g.stroke(); return; }
    else g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  };
  if (!L) {
    dot(0, -15.5, '#2b2622', 4);
    dot(hubPortal.position.x, hubPortal.position.z, '#9b7bff', 5, 'ring');
    for (const k in crystals) if (crystals[k].state === 'world') dot(crystals[k].home.x, crystals[k].home.z, CRYSTAL_INFO[k].color, 4, 'diamond');
  } else (L.radar?.() || []).forEach((m) => dot(m.x, m.z, m.c, m.r || 4, m.shape));
  const pulse = 3 + Math.sin(t * 6) * 0.8;
  for (const tk of tokens) {
    if (tk.got || !tokenHere(tk)) continue;
    g.shadowColor = '#ffcf3a'; g.shadowBlur = 6;
    dot(tk.mesh.position.x, tk.mesh.position.z, '#ffcf3a', pulse);
    g.shadowBlur = 0;
  }
  // 玩家箭头
  const [px, py] = toPx(player.pos.x, player.pos.z);
  g.translate(px, py); g.rotate(-player.facing + Math.PI);
  g.fillStyle = '#d97757'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2.5); g.lineTo(-5, 5); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ====================================================================== 昼夜
const DAY ={ top: '#4aa6e8', hor: '#e2f1f3', bot: '#bfe3ee', fog: '#cfe8f1', hemiS: '#d6ecff', hemiG: '#a08a68', hemiI: 1.15, sunC: '#fff0d8', sunI: 2.6, exp: 1.0 };
const NIGHT = { top: '#0b1430', hor: '#3a3f6e', bot: '#14204a', fog: '#1d2550', hemiS: '#5a6fb0', hemiG: '#2a2a3a', hemiI: 0.45, sunC: '#a8bcff', sunI: 0.5, exp: 1.15 };
const tmpA = new THREE.Color(), tmpB = new THREE.Color();
const mixC = (a, b, t, out) => out.copy(tmpA.set(a)).lerp(tmpB.set(b), t);
function applyNight(t) {
  mixC(DAY.top, NIGHT.top, t, sky.uniforms.top.value);
  mixC(DAY.hor, NIGHT.hor, t, sky.uniforms.horizon.value);
  mixC(DAY.bot, NIGHT.bot, t, sky.uniforms.bottom.value);
  sky.uniforms.night.value = t; water.uniforms.night.value = t * 0.6;
  mixC(DAY.fog, NIGHT.fog, t, scene.fog.color);
  mixC(DAY.hemiS, NIGHT.hemiS, t, hemi.color); mixC(DAY.hemiG, NIGHT.hemiG, t, hemi.groundColor);
  hemi.intensity = lerp(DAY.hemiI, NIGHT.hemiI, t);
  mixC(DAY.sunC, NIGHT.sunC, t, sun.color); sun.intensity = lerp(DAY.sunI, NIGHT.sunI, t);
  sky.uniforms.sunColor.value.copy(sun.color).multiplyScalar(1 - t * 0.7);
  renderer.toneMappingExposure = lerp(DAY.exp, NIGHT.exp, t);
  if (!S.done) lanternMats.forEach((m) => { m.emissiveIntensity = lerp(0.8, 5, t); });
  nightLights.forEach((l) => { l.intensity = t * 6; });
  fireLight.intensity = 2 + t * 5;
}
applyNight(0);
function toggleNight() {
  S.nightTarget = S.nightTarget > 0.5 ? 0 : 1;
  $('#bNight').textContent = S.nightTarget ? '☀️' : '🌙';
  Audio.blip();
}

// ====================================================================== 输入
addEventListener('keydown', (e) => {
  if (e.repeat && (e.code === 'Space' || e.code === 'KeyE')) return;
  keys.add(e.code);
  if (!S.started) return;
  if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter' || e.code === 'KeyF') {
    if (dialogOpen()) { nextLine(); e.preventDefault(); return; }
  }
  if (e.code === 'Escape' && L && !S.locked) { exitLevel(); return; }
  if (L?.onKey && !S.locked && L.onKey(e.code)) { e.preventDefault(); return; }
  if (e.code === 'Space') { player.jumpBuf = S.locked ? 0 : 0.15; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'KeyF') doInteract();
  if (e.code === 'KeyN') { if (L) toast('关卡里不能切换昼夜'); else toggleNight(); }
  if (e.code === 'KeyM') muteToggle();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function muteToggle() { const m = Audio.toggleMute(); $('#bSound').textContent = m ? '🔇' : '🔊'; }
$('#bSound').addEventListener('click', muteToggle);
$('#bExit').addEventListener('click', () => { if (!S.locked) exitLevel(); });
$('#bNight').addEventListener('click', toggleNight);
$('#bHelp').addEventListener('click', () => { $('#help').classList.remove('hidden'); S.lockedBeforeHelp = S.locked; S.locked = true; });
$('#bHelpClose').addEventListener('click', () => { $('#help').classList.add('hidden'); S.locked = S.lockedBeforeHelp || dialogOpen(); });

// 触屏
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) {
  const joy = $('#joy'), knob = joy.querySelector('i');
  let jid = null, jc = null;
  joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; joy.setPointerCapture(jid); });
  joy.addEventListener('pointermove', (e) => {
    if (e.pointerId !== jid) return;
    let dx = (e.clientX - jc.x) / 50, dy = (e.clientY - jc.y) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    touchMove.x = dx; touchMove.y = -dy; knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
  });
  const jEnd = () => { jid = null; touchMove.x = touchMove.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', jEnd); joy.addEventListener('pointercancel', jEnd);
  $('#tJump').addEventListener('pointerdown', (e) => { e.preventDefault(); if (dialogOpen()) nextLine(); else if (!S.locked) player.jumpBuf = 0.15; });
  $('#tAct').addEventListener('pointerdown', (e) => { e.preventDefault(); doInteract(); });
  let camTouch = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') camTouch = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!camTouch || e.pointerId !== camTouch.id) return;
    camCtl.yaw -= (e.clientX - camTouch.x) * 0.008; camCtl.pitch = clamp(camCtl.pitch + (e.clientY - camTouch.y) * 0.005, 0.08, 1.25);
    camTouch.x = e.clientX; camTouch.y = e.clientY;
  });
  renderer.domElement.addEventListener('pointerup', (e) => { if (camTouch && e.pointerId === camTouch.id) camTouch = null; });
  $('#prompt kbd').textContent = '互动';
}

// ====================================================================== 开始
$('#loading').classList.add('hidden');
$('#start').classList.remove('hidden');
$('#bStart').addEventListener('click', () => {
  Audio.init();
  $('#start').classList.add('hidden'); $('#hud').classList.remove('hidden');
  if (isTouch) $('#touch').classList.remove('hidden');
  S.started = true; updateHud();
  setTimeout(() => say([
    D('调试鸭', '嘎！Clawd，你终于醒了！'),
    D('调试鸭', '昨晚一场风暴，把北边山顶主终端的三颗能量水晶吹散了。没有它们，终端开不了机。'),
    D('调试鸭', '一颗沉在西边的喷泉里，一颗锁在东边石院的宝库中，还有一颗……卡在东南方高高的石柱顶上。'),
    D('调试鸭', '找齐之后回终端那里。卡住了就来问我——我可是专业的调试鸭！'),
    D('调试鸭', '哦对了，东北边新冒出来一座紫色的「星环传送门」，通往 8 个 AI 模型的试炼关卡。随时可以去玩！'),
    D('调试鸭', '金币一样的代币头顶都有光柱，右上角的小地图也会标出来。'),
  ]), 600);
});

// ====================================================================== 主循环
const clock = new THREE.Clock();
let simT = 0;
function tick() {
  frame(Math.min(clock.getDelta(), 1 / 30));
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
function frame(dt) {
  simT += dt;
  const t = simT;
  if (S.started && !S.done && !S.ending) S.time += dt;

  // 动态碰撞体
  const cp = crateObj.position;
  Object.assign(crateCol, { minX: cp.x - 0.56, maxX: cp.x + 0.56, minZ: cp.z - 0.56, maxZ: cp.z + 0.56, bottom: cp.y, top: cp.y + 1.1 });
  gateCol.bottom = gateObj.position.y; gateCol.top = gateObj.position.y + 1.8;

  if (L && L.update) L.update(dt, t);
  if (S.started) updatePlayer(dt);
  else animateRig(CP, player, dt, 0);
  updateCamera(dt);
  if (S.started && !S.ending) { collect(dt); tokenChime(dt); }

  // 传送门
  portalMats.forEach((m) => { m.uniforms.time.value = t; });
  portalCd -= dt;
  if (!L && S.started && !S.locked && !transitioning && portalCd <= 0) {
    const hp = hubPortal.position;
    if (Math.hypot(player.pos.x - hp.x, player.pos.z - hp.z) < 0.9 && player.pos.y < hp.y + 1.5) enterLevel('hub');
  }
  // 阴影相机跟随玩家
  const sc = new V3(Math.round(player.pos.x / 4) * 4, Math.round(player.pos.y / 4) * 4, Math.round(player.pos.z / 4) * 4);
  sun.target.position.copy(sc); sun.position.copy(sc).addScaledVector(SUN_DIR, 60);
  if (S.started) drawMinimap(dt, t);

  // 互动提示
  if (S.started && !S.locked) {
    const it = findInteract();
    if (it !== curInteract) {
      curInteract = it;
      const el = $('#prompt');
      if (it) { el.querySelector('span').textContent = typeof it.label === 'function' ? it.label() : it.label; el.classList.remove('hidden'); }
      else el.classList.add('hidden');
    }
  } else if (curInteract) { curInteract = null; $('#prompt').classList.add('hidden'); }

  // 对话打字机
  if (dlg.cur && dlg.shown < dlg.cur.text.length) {
    const before = Math.floor(dlg.shown);
    dlg.shown = Math.min(dlg.cur.text.length, dlg.shown + dt * 45);
    if (Math.floor(dlg.shown) !== before) { renderDlg(); if (before % 3 === 0) Audio.type(); }
  }

  // 木箱 & 压力板 & 大门
  crate.bumpCd -= dt;
  if (crate.moving > 0) {
    crate.moving -= dt / 0.28;
    const k = 1 - Math.max(crate.moving, 0); const e = k * k * (3 - 2 * k);
    crateObj.position.lerpVectors(crate.from, crate.to, e);
  }
  const pc = plateObj.position;
  const crateOnPlate = crate.i === 0 && crate.j === 0 && crate.moving <= 0;
  const playerOnPlate = Math.hypot(player.pos.x - pc.x, player.pos.z - pc.z) < 0.6 && Math.abs(player.pos.y - 1.0) < 0.3;
  const pressed = crateOnPlate || playerOnPlate || S.crystals.green;
  if (pressed !== platePressed) {
    platePressed = pressed; Audio.gate();
    if (pressed && !S.gateEverOpened) { S.gateEverOpened = true; toast('宝库的门打开了！'); }
  }
  plateObj.position.y = damp(plateObj.position.y, pressed ? 0.94 : 1.0, 12, dt);
  if (plateGlow) plateGlow.emissiveIntensity = pressed ? 3 : 0.2;
  gateOpen = damp(gateOpen, pressed ? 1 : 0, pressed ? 3.5 : 5, dt);
  gateObj.position.y = 1.0 - gateOpen * 1.86;

  // 喷泉升降台
  if (liftAnim > 0 && liftAnim < 1) {
    liftAnim = Math.min(1, liftAnim + dt / 2.2);
    if (Math.random() < 0.6) sparks.emit(new V3(FOUNT.x + (Math.random() - 0.5) * 0.6, 1.6, FOUNT.z + (Math.random() - 0.5) * 0.6), new V3((Math.random() - 0.5) * 1.5, 4 + Math.random() * 2, (Math.random() - 0.5) * 1.5), '#bfe9ff', 0.25, 1, -9);
  }
  const le = liftAnim * liftAnim * (3 - 2 * liftAnim);
  lift.position.y = 1.1 + le * 1.0;
  if (crystals.blue.state === 'world') crystals.blue.home.y = 1.75 + le * 1.0;
  fountainWater.position.y = 1.52 + Math.sin(t * 2) * 0.01;

  // 水晶动画
  let carryIdx = 0;
  for (const k in crystals) {
    const c = crystals[k], m = c.mesh;
    m.rotation.y += dt * 1.6;
    if (c.state === 'world') {
      m.position.set(c.home.x, c.home.y + Math.sin(t * 2 + c.phase) * 0.12, c.home.z);
    } else if (c.state === 'carry') {
      const a = t * 1.8 + carryIdx * (Math.PI * 2 / 3);
      const want = new V3(player.pos.x + Math.cos(a) * 0.95, player.pos.y + 1.25 + Math.sin(t * 3 + carryIdx) * 0.1, player.pos.z + Math.sin(a) * 0.95);
      m.position.lerp(want, 1 - Math.exp(-8 * dt));
      m.scale.setScalar(0.65); c.light.intensity = 1.5;
      carryIdx++;
    } else if (c.state === 'fly') {
      c.flyT = Math.min(1, c.flyT + dt / 0.9);
      const e = c.flyT * c.flyT * (3 - 2 * c.flyT);
      m.position.lerpVectors(c.flyFrom, c.flyTo, e); m.position.y += Math.sin(e * Math.PI) * 1.5;
      m.scale.setScalar(lerp(0.65, 1, e));
      if (c.flyT >= 1) { c.state = 'socket'; Audio.collect(); sparks.burst(m.position.clone(), 30, { color: CRYSTAL_INFO[k].color, speed: 3, up: 2, size: 0.3, life: 0.8 }); }
    } else if (c.state === 'socket') {
      m.position.y = c.flyTo.y + Math.sin(t * 3) * 0.05; c.light.intensity = 6;
    }
  }

  // 代币
  tokens.forEach((tk, i) => { if (!tk.got) { tk.mesh.rotation.y = t * 2 + i; tk.mesh.position.y = tk.base + Math.sin(t * 2.5 + i) * 0.1; } });

  // 屏幕光标闪烁
  if (!S.ending && !S.done) {
    const on = Math.floor(t * 2) % 2 === 0;
    if (on !== screen.cursor) { screen.cursor = on; screen.cursorX = screen.lines.length ? 0 : 0; screen.draw(); }
    led.material.emissiveIntensity = 1 + Math.sin(t * 5) * 0.8;
  } else if (S.done) {
    const on = Math.floor(t * 2) % 2 === 0;
    if (on !== screen.cursor) { screen.cursor = on; screen.draw(); }
  }

  // 石柱闪红
  pillars.forEach((p) => { if (p.flash > 0) { p.flash -= dt; if (p.flash <= 0) setGem(p, 'off'); } });

  // 道具动画
  if (bellSwing > 0) { bellSwing = Math.max(0, bellSwing - dt * 0.35); bellBody.rotation.x = Math.sin(t * 9) * 0.5 * bellSwing; }
  if (mushSquash > 0) { mushSquash = Math.max(0, mushSquash - dt * 2.2); const s = Math.sin(mushSquash * Math.PI * 3) * mushSquash; mushCap.scale.set(1 + s * 0.2, 1 - s * 0.45, 1 + s * 0.2); }
  if (leverAnim > 0) { leverAnim = Math.max(0, leverAnim - dt * 1.2); leverHandle.rotation.x = Math.sin(leverAnim * Math.PI) * 0.9; }
  if (duckHop > 0) { duckHop = Math.max(0, duckHop - dt * 2.5); duck.position.y = 1.0 + Math.sin(duckHop * Math.PI) * 0.25; duck.scale.set(1, 1 - Math.sin(duckHop * Math.PI * 2) * 0.08, 1); }
  else duck.rotation.z = Math.sin(t * 1.3) * 0.04;
  fire.scale.set(1 + Math.sin(t * 17) * 0.08, 1 + Math.sin(t * 23) * 0.15 + Math.sin(t * 7) * 0.1, 1 + Math.cos(t * 19) * 0.08);
  fireLight.intensity += Math.sin(t * 25) * 0.25;
  if (Math.random() < dt * 6) sparks.emit(fire.position.clone().add(new V3((Math.random() - 0.5) * 0.3, 0.6, (Math.random() - 0.5) * 0.3)), new V3((Math.random() - 0.5) * 0.4, 1.5 + Math.random(), (Math.random() - 0.5) * 0.4), '#ffb347', 0.12, 1.4, 0.3);
  boat.position.y = -0.15 + Math.sin(t * 1.2) * 0.08; boat.rotation.z = Math.sin(t * 0.9) * 0.05; boat.rotation.x = Math.sin(t * 1.1) * 0.03;

  // 花: 被 Clawd 拨开 / 钟声跳跃
  if (!L) for (const f of flowers) {
    const o = f.obj; const dx = o.position.x - player.pos.x, dz = o.position.z - player.pos.z; const d = Math.hypot(dx, dz);
    let tx = 0, tz = 0;
    if (d < 1.0 && Math.abs(o.position.y - player.pos.y) < 0.8) { const k = (1 - d) * 1.1; tx = dz / (d + 1e-3) * k; tz = -dx / (d + 1e-3) * k; }
    f.tx = damp(f.tx, tx, 10, dt); f.tz = damp(f.tz, tz, 10, dt);
    o.rotation.x = f.tx + Math.sin(t * 1.7 + o.position.x) * 0.05; o.rotation.z = -f.tz;
    if (f.hop > 0) {
      if (f.hopDelay > 0) f.hopDelay -= dt;
      else { f.hop = Math.max(0, f.hop - dt * 2); o.position.y = f.base + Math.sin((1 - f.hop) * Math.PI) * 0.6; }
    }
  }
  // 蝴蝶
  if (!L) for (const b of butterflies) {
    const tt = t * 0.6 + b.ph;
    const want = b.home.clone().add(new V3(Math.sin(tt) * 2.2, 0.9 + Math.sin(tt * 1.7) * 0.4, Math.cos(tt * 0.8) * 2.2)).add(b.flee);
    const pd = b.pos.distanceTo(player.pos.clone().add(new V3(0, 0.5, 0)));
    if (pd < 1.5) b.flee.add(b.pos.clone().sub(player.pos).setY(0.6).normalize().multiplyScalar(dt * 8));
    b.flee.multiplyScalar(1 - dt * 0.4);
    const prev = b.pos.clone();
    b.pos.lerp(want, 1 - Math.exp(-2 * dt));
    b.g.position.copy(b.pos);
    const mv = b.pos.clone().sub(prev); if (mv.lengthSq() > 1e-6) b.g.rotation.y = Math.atan2(mv.x, mv.z);
    const f = Math.sin(t * 22 + b.ph) * 0.9; b.wl.rotation.z = f; b.wr.rotation.z = -f;
  }

  // 结局特效
  if (beam.visible) { beamT += dt; beam.material.opacity = Math.min(0.45, beamT * 0.3) * (0.8 + Math.sin(t * 6) * 0.2); beam.rotation.y += dt; }
  if (fireworksT > 0) {
    fireworksT -= dt; fwCd -= dt;
    if (fwCd <= 0) {
      fwCd = 0.35 + Math.random() * 0.3;
      const col = ['#ff9d4d', '#5ab4ff', '#4fdc82', '#ffd27a', '#ff6b9a'][(Math.random() * 5) | 0];
      sparks.burst(new V3((Math.random() - 0.5) * 16, 14 + Math.random() * 6, -15 + (Math.random() - 0.5) * 8), 70, { color: col, speed: 7, up: 0, size: 0.45, life: 1.6, grav: -3 });
      Audio.firework();
    }
  }

  // 昼夜
  if (!L && Math.abs(S.night - S.nightTarget) > 0.001) { S.night = damp(S.night, S.nightTarget, 1.8, dt); applyNight(S.night); }

  // 环境
  if (!L) { clouds.update(dt); gulls.update(t); fireflies.update(t, S.night); }
  water.uniforms.time.value = t;
  sky.mesh.position.copy(camera.position);
  dust.update(dt); sparks.update(dt);
  sparks.points.material.uniforms.scale.value = dust.points.material.uniforms.scale.value = innerHeight * 0.9;

}
camCtl.target.copy(player.pos).add(new V3(0, 1.1, 0));
tick();

// 调试用
window.__game = { S, player, crate, crystals, tokens, colliders, terrainH, camCtl, renderer, scene, camera, LEVELS, ctx, enterLevel, goIsland, get L() { return L; },
  sim: (sec, dt = 1 / 60) => { for (let i = 0; i < sec / dt; i++) frame(dt); renderer.render(scene, camera); }, keys,
  // 调试: 跳过当前所有对话 (会执行对话结束后的回调, 比如进入下一章)
  skipDialog: () => { let n = 0; while (!$('#dialog').classList.contains('hidden') && n++ < 50) nextLine(); } };
