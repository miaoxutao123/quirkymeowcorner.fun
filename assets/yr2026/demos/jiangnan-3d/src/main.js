// 入口：搭建场景、加载进度、模式切换（自由探索 / 自动探索）、渲染循环
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// 净化：把 NaN/无穷值替换为 0，并限制过亮的 HDR 值，防止单个坏像素被泛光扩散成黑场
const SanitizeShader = {
  name: 'SanitizeShader',
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      bvec4 bad = bvec4(c.r != c.r || abs(c.r) > 1e4, c.g != c.g || abs(c.g) > 1e4, c.b != c.b || abs(c.b) > 1e4, c.a != c.a);
      if (any(bad)) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 64.0), 1.0);
    }`,
};
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { nextFrame } from './util.js';
import { createTextures } from './textures.js';
import { createMaterials, updateMaterials } from './materials.js';
import { Batch, Ctx } from './batch.js';
import { setDetail } from './architecture.js';
import { buildTown, BRIDGES } from './town.js';
import { buildGround, buildMountains } from './terrain.js';
import { buildVegetation, setVegetationTime } from './vegetation.js';
import { buildWater } from './water.js';
import { Atmosphere } from './sky.js';
import { Crowd } from './people.js';
import { Fleet } from './boats.js';
import { buildLanterns, LightPool, buildSmoke, buildPetals, buildRain, Birds, Kites, buildWaterwheel, addUmbrellas, shared } from './props.js';
import { FreeControls } from './controls.js';
import { AutoTour, BoatRide, FollowWalker } from './tour.js';
import { Minimap } from './minimap.js';
import { Ambience } from './audio.js';
import { rz, BANK, Z } from './world.js';

const $ = (id) => document.getElementById(id);
// 录制模式（?capture=1）：隐藏界面、停用自动循环，由外部脚本按固定步长逐帧渲染
const CAPTURE = new URLSearchParams(location.search).has('capture');
// 识别显卡：独立显卡默认“极致”画质
function detectGPU() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  } catch {
    return '';
  }
}
const GPU = detectGPU();
const DISCRETE = /NVIDIA|GeForce|RTX|Quadro|Radeon RX|Radeon Pro|Arc\(TM\) [AB]/i.test(GPU);
const QUALITY = localStorage.getItem('jn-quality') || (DISCRETE ? 'ultra' : 'medium');
const PRESET = {
  // 极致：级联阴影 + GTAO 环境光遮蔽 + 1.5 倍超采样 + 全分辨率倒影 + 真实几何瓦垄
  ultra: { dpr: 2.5, ss: 1.5, shadow: 4096, csm: true, gtao: true, bloom: true, bloomAlways: true, walkers: 620, msaa: 4, shadowEvery: 1, detail: 1, envEvery: 0.06, budget: 8.3e6, targetFps: 50 },
  // bloomAlways=false：白天直接渲染到画布（原生 MSAA），入夜才启用泛光后期
  high: { dpr: 1.75, shadow: 4096, bloom: true, bloomAlways: true, walkers: 460, msaa: 4, shadowEvery: 1, envEvery: 0.1, budget: 5e6, targetFps: 40 },
  medium: { dpr: 1.25, shadow: 2048, bloom: true, bloomAlways: false, walkers: 340, msaa: 2, shadowEvery: 3, envEvery: 0.3 },
  low: { dpr: 1, shadow: 0, bloom: false, bloomAlways: false, walkers: 200, msaa: 0, shadowEvery: 4, envEvery: 0.6 },
}[QUALITY];

const state = {
  mode: 'tour', // tour | free
  autoKind: 'scroll', // scroll | boat | follow
  hour: 9.5,
  timeFlow: true,
  daySeconds: 480,
  rain: false,
  time: 0,
};

// 像素比上限：超采样倍数，同时不超过该画质的像素预算（极致约 4K）
function dprCap() {
  let d = Math.min(window.devicePixelRatio * (PRESET.ss || 1), PRESET.dpr);
  if (PRESET.budget) d = Math.min(d, Math.sqrt(PRESET.budget / (window.innerWidth * window.innerHeight)));
  return Math.max(0.7, d);
}

function setProgress(p, text) {
  $('load-bar').style.width = Math.round(p * 100) + '%';
  if (text) $('load-text').textContent = text;
}

async function init() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
  renderer.setPixelRatio(dprCap());
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = PRESET.shadow > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  $('app').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 6000);
  camera.position.set(340, 95, 150);
  camera.layers.enable(1); // 图层 1：行人、粒子等不进入水面倒影的小物件

  setProgress(0.05, '研墨铺纸 · 绘制纹理');
  await nextFrame();
  const tex = createTextures();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const v of Object.values(tex)) for (const t of v.isTexture ? [v] : Object.values(v)) if (t && t.isTexture) t.anisotropy = Math.min(8, maxAniso);
  const { R, ground } = createMaterials(tex);

  setProgress(0.2, '营造屋舍 · 粉墙黛瓦');
  await nextFrame();
  setDetail(PRESET.detail || 0);
  if (PRESET.detail) R.tile.material.normalScale.set(0.45, 0.45);
  const deco = { lanterns: [], smokes: [], umbrellas: [], vendors: [], washers: [], stepsN: [], trees: [], gatherings: [], farms: [] };
  const batch = new Batch({ chunk: 96 });
  const root = new Ctx(batch);
  const net = buildTown(root, deco);
  addUmbrellas(root, deco.umbrellas);
  for (const bx of Object.values(BRIDGES)) {
    deco.gatherings.push({ x: bx + 6.5, z: Z.mainS[0] + 3.5, n: 3 });
    deco.gatherings.push({ x: bx - 6, z: Z.wfN[0] + 2.5, n: 4 });
  }
  deco.gatherings.push({ x: 25, z: -14, n: 5 }, { x: -170, z: 24, n: 3 }, { x: 150, z: -13.5, n: 4 });

  setProgress(0.45, '合批几何');
  await nextFrame();
  const town = batch.build(R, { castShadow: PRESET.shadow > 0 });
  scene.add(town);
  const groundMesh = buildGround(ground);
  scene.add(groundMesh);
  const mountains = buildMountains();
  scene.add(mountains);

  setProgress(0.6, '栽柳种桃');
  await nextFrame();
  const veg = buildVegetation(scene, deco.trees, tex, QUALITY);
  scene.add(veg);

  setProgress(0.7, '引水成河');
  await nextFrame();
  const water = buildWater(renderer, QUALITY);
  scene.add(water);
  water.getReflectionCamera(camera).layers.disable(1);
  const atmo = new Atmosphere(scene, renderer);
  atmo.setShadowSize(PRESET.csm ? 0 : PRESET.shadow);
  atmo.initEnvironment(renderer);

  setProgress(0.8, '行人舟楫');
  await nextFrame();
  const lanterns = buildLanterns(scene, deco.lanterns, tex);
  const lights = new LightPool(scene, lanterns.positions, QUALITY === 'low' ? 4 : 8);
  buildSmoke(scene, deco.smokes, tex);
  buildPetals(scene, tex);
  const rainFx = buildRain(scene);
  const birds = new Birds(scene);
  const kites = new Kites(scene);
  const wheel = deco.waterwheel ? buildWaterwheel(scene, deco.waterwheel, R) : null;
  const crowd = new Crowd(scene, net, deco, tex, { walkers: PRESET.walkers });
  const fleet = new Fleet(scene, R, lanterns.mat);

  setProgress(0.92, '展卷');
  await nextFrame();

  // 级联阴影（极致画质）：近处锐利、远处也有阴影
  let csm = null;
  if (PRESET.csm) {
    csm = new CSM({ maxFar: 700, cascades: 4, mode: 'practical', parent: scene, shadowMapSize: PRESET.shadow, lightDirection: new THREE.Vector3(-1, -1, -1).normalize(), camera, lightMargin: 250, lightFar: 3000, lightNear: 1 });
    csm.fade = true;
    for (const l of csm.lights) {
      l.shadow.bias = -0.00025;
      l.shadow.normalBias = 0.035;
    }
    atmo.sun.visible = false;
    const done = new Set();
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        if (done.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
        done.add(m);
        // 保留材质已有的着色器注入（风动、灯笼摇曳），与 CSM 串联
        const prev = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
        csm.setupMaterial(m);
        const csmFn = m.onBeforeCompile;
        if (prev) m.onBeforeCompile = (sh, r) => { csmFn(sh, r); prev(sh, r); };
      }
    });
  }

  // 后期：环境光遮蔽 + 泛光
  let composer = null, bloom = null, gtao = null;
  if (PRESET.bloom) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: PRESET.msaa });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(SanitizeShader));
    if (PRESET.gtao) {
      gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
      gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.6, thickness: 1.5, scale: 1.15, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 16 });
      gtao.blendIntensity = 0.9;
      // 法线/深度预渲染时隐藏水面（避免重复渲染倒影）、天空、粒子和透明镂空的叶片
      const hide = [];
      scene.traverse((o) => {
        if (o === scene) return;
        const m = o.material;
        if (o.isReflector || o.isPoints || o.isLine || o === atmo.dome || o.parent === mountains || (m && !Array.isArray(m) && (m.alphaTest > 0 || m.transparent || m.isShaderMaterial))) hide.push(o);
      });
      const orig = gtao.render.bind(gtao);
      gtao.render = (...a) => {
        const vis = hide.map((o) => o.visible);
        hide.forEach((o) => (o.visible = false));
        orig(...a);
        hide.forEach((o, i) => (o.visible = vis[i]));
      };
      composer.addPass(gtao);
    }
    composer.addPass(new ShaderPass(SanitizeShader));
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.2, 0.55, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
  }

  // 控制
  const free = new FreeControls(camera, renderer.domElement, {
    joystick: $('joystick'),
    onLock: (l) => document.body.classList.toggle('locked', l),
    onFly: (f) => {
      $('btn-fly').classList.toggle('on', f);
      $('btn-fly').textContent = f ? '飞行中' : '步行中';
    },
    touchUp: () => touchUD === 1,
    touchDown: () => touchUD === -1,
  });
  let touchUD = 0;
  const tour = new AutoTour(camera);
  const ride = new BoatRide(camera, fleet);
  const follow = new FollowWalker(camera, crowd);
  tour.onCaption = showCaption;
  const minimap = new Minimap($('minimap'));
  minimap.drawBase();
  minimap.path = tour.path();
  minimap.onClick = (x, z) => {
    if (state.mode !== 'free') setMode('free');
    free.teleport(x, z);
  };
  const audio = new Ambience();

  // 自动模式下拖动视角
  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (state.mode === 'free') return;
    drag = { x: e.clientX, y: e.clientY };
    tour.dragging = true;
  });
  window.addEventListener('pointerup', () => {
    drag = null;
    tour.dragging = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || state.mode === 'free') return;
    const dx = (e.clientX - drag.x) * 0.004, dy = (e.clientY - drag.y) * 0.004;
    drag = { x: e.clientX, y: e.clientY };
    const tgt = state.autoKind === 'scroll' ? tour : state.autoKind === 'boat' ? ride : follow;
    tgt.lookYaw -= dx;
    tgt.lookPitch = Math.max(-1.2, Math.min(1.2, tgt.lookPitch - dy));
  });

  function setMode(m, kind) {
    state.mode = m;
    if (kind) state.autoKind = kind;
    document.body.dataset.mode = m;
    $('btn-free').classList.toggle('on', m === 'free');
    $('btn-auto').classList.toggle('on', m === 'tour');
    document.querySelectorAll('[data-auto]').forEach((b) => b.classList.toggle('on', b.dataset.auto === state.autoKind));
    if (m === 'free') {
      free.enable(camera);
      hideCaption();
      toast('自由探索：点击画面锁定视角，WASD 行走，Shift 奔跑，F 切换飞行，Esc 释放鼠标');
    } else {
      free.disable();
      if (state.autoKind === 'boat') {
        ride.start();
        showCaption(['乘舟游河', '一篙春水，两岸人家；橹声欸乃，缓缓西行。', '']);
      } else if (state.autoKind === 'follow') {
        follow.start();
        showCaption(['随人漫步', '且随一位行人，穿街过巷，看市井百态。', '']);
      } else {
        tour.lastCap = -1;
        tour.smoothT = null;
      }
    }
  }

  // ---------- UI ----------
  $('btn-free').onclick = () => setMode('free');
  $('btn-auto').onclick = () => setMode('tour');
  document.querySelectorAll('[data-auto]').forEach((b) => (b.onclick = () => setMode('tour', b.dataset.auto)));
  $('btn-fly').onclick = () => free.toggleFly();
  $('btn-pause').onclick = () => {
    tour.paused = !tour.paused;
    $('btn-pause').textContent = tour.paused ? '继续' : '暂停';
  };
  $('tour-speed').oninput = (e) => (tour.speedMul = parseFloat(e.target.value));
  const hourEl = $('hour');
  hourEl.oninput = (e) => {
    state.hour = parseFloat(e.target.value);
    updateClock();
  };
  $('time-flow').onchange = (e) => (state.timeFlow = e.target.checked);
  $('btn-rain').onclick = () => {
    state.rain = !state.rain;
    atmo.rainTarget = state.rain ? 1 : 0;
    $('btn-rain').classList.toggle('on', state.rain);
    $('btn-rain').textContent = state.rain ? '烟雨' : '晴好';
  };
  $('btn-music').onclick = () => {
    const on = audio.toggle();
    $('btn-music').classList.toggle('on', on);
    $('btn-music').textContent = on ? '声·开' : '声·关';
  };
  $('quality').value = QUALITY;
  $('quality').onchange = (e) => {
    localStorage.setItem('jn-quality', e.target.value);
    location.reload();
  };
  $('btn-help').onclick = () => $('help').classList.toggle('show');
  $('help').onclick = () => $('help').classList.remove('show');
  for (const [id, v] of [['t-up', 1], ['t-down', -1]]) {
    const el = $(id);
    el.addEventListener('touchstart', (e) => { touchUD = v; e.preventDefault(); }, { passive: false });
    el.addEventListener('touchend', () => (touchUD = 0));
  }
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Digit1') setMode('free');
    if (e.code === 'Digit2') setMode('tour', 'scroll');
    if (e.code === 'Digit3') setMode('tour', 'boat');
    if (e.code === 'Digit4') setMode('tour', 'follow');
    if (e.code === 'KeyR') $('btn-rain').click();
    if (e.code === 'KeyM') $('btn-music').click();
    if (e.code === 'KeyH') $('btn-help').click();
    if (e.code === 'KeyT') {
      state.timeFlow = !state.timeFlow;
      $('time-flow').checked = state.timeFlow;
    }
    if (e.code === 'KeyN') {
      state.hour = state.hour > 7 && state.hour < 18 ? 20.5 : 9.5;
      updateClock();
    }
    if (e.code === 'KeyP' && state.mode === 'tour') $('btn-pause').click();
  });

  let capTimer = null;
  function showCaption(cap) {
    const el = $('caption');
    el.classList.remove('show');
    clearTimeout(capTimer);
    setTimeout(() => {
      $('cap-title').textContent = cap[0];
      $('cap-text').textContent = cap[1];
      $('cap-src').textContent = cap[2] ? '—— ' + cap[2] : '';
      el.classList.add('show');
      capTimer = setTimeout(() => el.classList.remove('show'), 9000);
    }, 450);
  }
  function hideCaption() {
    $('caption').classList.remove('show');
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
  }
  const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  function updateClock() {
    const h = state.hour;
    const idx = Math.floor(((h + 1) % 24) / 2);
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    $('clock').textContent = `${SHICHEN[idx]}时 · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    hourEl.value = h;
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    if (csm) csm.updateFrustums();
    if (bloom) bloom.setSize(window.innerWidth / 2, window.innerHeight / 2);
    water.resize();
  }
  window.addEventListener('resize', onResize);

  // ---------- 循环 ----------
  let lastT = performance.now();
  const focus = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  let frame = 0, fpsAcc = 0, fpsN = 0;
  let autoRes = localStorage.getItem('jn-autores') !== '0';
  const statEl = $('stats');
  renderer.info.autoReset = false;

  const prof = { upd: 0, ren: 0, n: 0 };
  const lastShadowPos = new THREE.Vector3(1e9, 0, 0);
  // 自适应分辨率：帧率长期偏低时降低像素比
  let maxDpr = dprCap();
  let dprNow = maxDpr, adaptT = 0, adaptFrames = 0;
  function adapt(dt) {
    adaptT += dt;
    adaptFrames++;
    if (adaptT < 2.5) return;
    const fps = adaptFrames / adaptT;
    adaptT = 0;
    adaptFrames = 0;
    let next = dprNow;
    const target = PRESET.targetFps || 28;
    maxDpr = dprCap();
    if (fps < target && dprNow > 0.7) next = Math.max(0.7, dprNow - 0.12);
    else if (fps > target * 1.7 && dprNow < maxDpr) next = Math.min(maxDpr, dprNow + 0.08);
    else if (dprNow > maxDpr) next = maxDpr;
    if (next !== dprNow) {
      dprNow = next;
      renderer.setPixelRatio(dprNow);
      if (composer) composer.setPixelRatio(dprNow);
      onResize();
    }
  }
  function tick(fixedDt) {
    const tA = performance.now();
    const now = performance.now();
    const dt = fixedDt !== undefined ? fixedDt : Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    state.time += dt;
    const t = state.time;
    if (state.timeFlow) {
      state.hour = (state.hour + dt * (24 / state.daySeconds)) % 24;
      if (frame % 15 === 0) updateClock();
    }
    // 相机
    if (state.mode === 'script') {
      // 相机由录制脚本直接设置
    } else if (state.mode === 'free') free.update(dt);
    else if (state.autoKind === 'boat') ride.update(dt, t);
    else if (state.autoKind === 'follow') follow.update(dt);
    else tour.update(dt);
    camera.updateMatrixWorld();

    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    focus.copy(camera.position).addScaledVector(fwd, Math.min(90, 30 + camera.position.y * 0.6));
    focus.y = BANK;
    // 阴影相机按纹素对齐
    const snap = 220 / (PRESET.shadow || 2048);
    focus.x = Math.round(focus.x / snap) * snap;
    focus.z = Math.round(focus.z / snap) * snap;
    atmo.update(state.hour, dt, focus, t);
    atmo.follow(camera);
    const S = atmo.state;
    atmo.updateEnvironment(state.hour, PRESET.envEvery, dt);
    if (csm) {
      csm.lightDirection.copy(S.sunDir).negate();
      for (const l of csm.lights) {
        l.color.copy(atmo.sun.color);
        l.intensity = atmo.sun.intensity;
      }
      csm.update();
    }

    shared.uTime.value = t;
    shared.uNight.value = S.night;
    shared.uRain.value = S.rain;
    shared.uCam.value.copy(camera.position);
    shared.uPixel.value = renderer.domElement.height * 0.00144;
    setVegetationTime(t, 1 + S.rain * 0.8);
    updateMaterials(R, S.night, S.rain);
    lanterns.mat.emissiveIntensity = 0.25 + S.night * 1.7;
    const wu = water.material.uniforms;
    wu.uTime.value = t;
    wu.uSunDir.value.copy(S.sunDir);
    wu.uSunColor.value.copy(S.sunColor);
    wu.uRain.value = S.rain;
    wu.uNight.value = S.night;
    wu.uDeep.value.setRGB(0.1, 0.2, 0.18).lerp(new THREE.Color(0.02, 0.035, 0.05), S.night);
    wu.uShallow.value.setRGB(0.2, 0.28, 0.23).lerp(new THREE.Color(0.03, 0.045, 0.06), S.night);
    const wk = fleet.wakes;
    wu.uBoatCount.value = wk.length;
    wk.forEach((w, i) => wu.uBoats.value[i].set(w[0], w[1], w[2], w[3]));
    for (const m of mountains.userData.mats) {
      m.uniforms.uHaze.value.copy(S.horizon);
      m.uniforms.uNight.value = S.night;
    }
    rainFx.visible = S.rain > 0.01;
    crowd.rain = S.rain;
    if (bloom) {
      bloom.strength = 0.12 + S.night * 0.45;
      bloom.threshold = S.night > 0.5 ? 0.82 : 0.95;
    }

    crowd.update(dt, camera.position, t);
    fleet.update(dt, t, camera.position);
    birds.update(t);
    kites.update(t);
    if (wheel) wheel.update(dt);
    lights.update(dt, camera.position, S.night);
    audio.update(S.night, S.rain);

    if (frame % 3 === 0) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      minimap.draw(camera.position, Math.atan2(dir.x, -dir.z), state.mode === 'free' ? 'free' : state.autoKind === 'scroll' ? 'tour' : 'other');
    }

    const tB = performance.now();
    renderer.info.reset();
    // 阴影：按间隔或视点明显移动时更新
    if (PRESET.shadow && (csm || frame % PRESET.shadowEvery === 0 || lastShadowPos.distanceToSquared(focus) > 4)) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowPos.copy(focus);
    }
    const useBloom = composer && (PRESET.bloomAlways || S.night > 0.2);
    if (useBloom) composer.render();
    else renderer.render(scene, camera);
    const tC = performance.now();
    prof.upd += tB - tA;
    prof.ren += tC - tB;
    prof.n++;

    frame++;
    if (autoRes) adapt(dt);
    fpsAcc += dt;
    fpsN++;
    if (fpsAcc > 0.5) {
      statEl.textContent = `${Math.round(fpsN / fpsAcc)} fps · ×${dprNow.toFixed(2)} · ${(renderer.info.render.triangles / 1e6).toFixed(2)}M 三角面 · ${renderer.info.render.calls} 批次`;
      fpsAcc = 0;
      fpsN = 0;
    }
    if (!CAPTURE) requestAnimationFrame(tick);
  }

  updateClock();
  setProgress(1, '');
  setMode('tour', 'scroll');
  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 1600);
  const dbg = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbg ? renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL) : GPU;
  console.log('GPU', gpuName, '画质', QUALITY);
  const short = (gpuName.match(/(NVIDIA [^(,]+|AMD [^(,]+|Intel[^(,]+)/) || [gpuName])[0].replace(/\s+/g, ' ').trim();
  $('gpu').textContent = 'GPU：' + short;
  if (!DISCRETE) setTimeout(() => toast('当前浏览器使用的是集成显卡。若本机有独立显卡，请用 start.bat 启动，或在 Windows“图形设置”中把浏览器设为“高性能”。'), 2500);
  window.__jn = { step: (dt) => tick(dt), prof, composer, csm, gtao, atmo, setAutoRes: (v) => (autoRes = v), scene, camera, renderer, crowd, fleet, tour, free, state, batchTris: batch.triangles };
  console.log('静态三角面', Math.round(batch.triangles), '灯笼', deco.lanterns.length, '树木', deco.trees.length, '行人', crowd.people.length);
  if (CAPTURE) {
    document.body.classList.add('capture');
    state.mode = 'script';
    state.timeFlow = false;
    autoRes = false;
    tour.onCaption = null;
    hideCaption();
    tick(1 / 24);
  } else tick();
}

init().catch((err) => {
  console.error(err);
  $('load-text').textContent = '加载失败：' + err.message;
});
