import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createTextures } from './textures.js';
import { createMaterials } from './materials.js';
import { buildArchitecture } from './architecture.js';
import { buildNature, updateNature, spawnPondRipple } from './nature.js';
import { createAtmosphere } from './atmosphere.js';
import { createAmbience } from './audio.js';
import { CAMERA, COURT_CAMERA, COURT_CAMERA_MOBILE, SPOTS, isInPond } from './layout.js';

const stage = document.getElementById('stage');
const intro = document.getElementById('intro');
const enterBtn = document.getElementById('enter');
const enterBar = document.getElementById('enterBar');
const header = document.getElementById('uiHeader');
const poem = document.getElementById('poem');
const poemLineA = document.getElementById('poemLineA');
const poemLineB = document.getElementById('poemLineB');
const poemSource = document.getElementById('poemSource');
const hint = document.getElementById('hint');
const sceneMeta = document.getElementById('sceneMeta');
const hotspotsRoot = document.getElementById('hotspots');
const card = document.getElementById('card');
const cardClose = document.getElementById('cardClose');
const cardIndex = document.getElementById('cardIndex');
const cardKind = document.getElementById('cardKind');
const cardEn = document.getElementById('cardEn');
const cardTitle = document.getElementById('cardTitle');
const cardDesc = document.getElementById('cardDesc');
const cardQuote = document.getElementById('cardQuote');
const cardCoord = document.getElementById('cardCoord');
const gateCta = document.getElementById('gateCta');
const courtBack = document.getElementById('courtBack');
const poemKind = document.getElementById('poemKind');
const sceneVeil = document.getElementById('sceneVeil');
const veilTitle = document.getElementById('veilTitle');
const veilSub = document.getElementById('veilSub');
const toast = document.getElementById('toast');
const fallback = document.getElementById('fallback');
const soundBtn = document.getElementById('soundBtn');
const soundText = document.getElementById('soundText');
const windBtn = document.getElementById('windBtn');
const windText = document.getElementById('windText');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const timeButtons = Array.from(document.querySelectorAll('.time-btn'));
let windScale = 1.15;

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = prefersReducedMotion.matches;
prefersReducedMotion.addEventListener?.('change', (event) => {
  reducedMotion = event.matches;
});

const TIME_META = {
  dawn: {
    poem: ['风来疏竹', '风过而竹不留声', '《菜根谭》'],
    toast: '晨光入庭，露气未散',
    label: '晨',
  },
  dusk: {
    poem: ['疏影横斜水清浅', '暗香浮动月黄昏', '《山园小梅》'],
    toast: '暮色浸池，檐灯初上',
    label: '暮',
  },
  night: {
    poem: ['明月松间照', '清泉石上流', '《山居秋暝》'],
    toast: '月上粉墙，一园清寂',
    label: '夜',
  },
};

const COURT_TIME_META = {
  dawn: {
    poem: ['竹径通幽处', '禅房花木深', '《题破山寺后禅院》'],
    toast: '竹露滴响，院门初开',
  },
  dusk: {
    poem: ['独坐幽篁里', '弹琴复长啸', '《竹里馆》'],
    toast: '暮色上阶，琴罢茶凉',
  },
  night: {
    poem: ['深林人不知', '明月来相照', '《竹里馆》'],
    toast: '月照空庭，竹影满墙',
  },
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uWarm: { value: 0.15 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uWarm;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = clamp(texel.rgb, 0.0, 1.0);
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 1.04);
      vec3 curved = col * col * (3.0 - 2.0 * col);
      col = mix(col, curved, 0.22);
      col.r += 0.009 * uWarm;
      col.b -= 0.008 * uWarm;
      col += vec3(0.013, 0.01, 0.003) * smoothstep(0.15, 0.92, vUv.y) * (0.45 + uWarm * 0.35);
      vec2 q = vUv - 0.5;
      float vignette = 1.0 - dot(q, q) * 0.22;
      col *= vignette;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

let renderer;
let scene;
let camera;
let composer;
let bloomPass;
let gradePass;
let atmosphere;
let nature;
let materials;
let ambience = null;
let entered = false;
let uiActive = false;
let cardOpen = false;
let activeSpot = -1;
let toastTimer = 0;
let elapsed = 0;
let introLift = 2.1;
let sceneMode = 'garden';
let sceneSwitching = false;
let savedGardenOrbit = null;

const gardenTarget = new THREE.Vector3().fromArray(CAMERA.target);
const courtTarget = new THREE.Vector3().fromArray(COURT_CAMERA.target);
const courtTargetMobile = new THREE.Vector3().fromArray(COURT_CAMERA_MOBILE.target);
let courtPortrait = false;
const baseTarget = gardenTarget.clone();
const lookTarget = baseTarget.clone();
const hotspotItems = [];
const mouse = new THREE.Vector2();
const parallax = new THREE.Vector2();
const projected = new THREE.Vector3();
const sphere = new THREE.Spherical();

const orbit = {
  theta: 0,
  phi: 0,
  radius: 0,
  targetTheta: 0,
  targetPhi: 0,
  targetRadius: 0,
  thetaMin: 0,
  thetaMax: 0,
  phiMin: 1.34,
  phiMax: 1.49,
  radiusMin: 12.6,
  radiusMax: 15.8,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function setProgress(percent, label) {
  if (enterBar) enterBar.style.width = `${percent}%`;
  const text = enterBtn?.querySelector('.enter-text');
  if (text && label) text.textContent = label;
}

function showToast(message, duration = 2800) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-show');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-show'), duration);
}

function showFallback(error) {
  console.error(error);
  if (intro) {
    intro.classList.add('is-leaving');
    window.setTimeout(() => { intro.style.display = 'none'; }, 1400);
  }
  if (fallback) {
    fallback.hidden = false;
    fallback.style.display = 'grid';
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Hotspots                                  */
/* -------------------------------------------------------------------------- */

function buildHotspots() {
  for (let i = 0; i < SPOTS.length; i++) {
    const spot = SPOTS[i];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hotspot is-off';
    button.dataset.side = spot.labelSide;
    button.dataset.scope = spot.scope || 'garden';
    button.style.setProperty('--delay', `${i * 0.6}s`);
    button.setAttribute('aria-label', `查看${spot.name}的介绍`);
    button.innerHTML = `<span class="hotspot-ring" aria-hidden="true"></span><span class="hotspot-dot" aria-hidden="true"></span><span class="hotspot-label">${spot.name}</span>`;
    button.addEventListener('click', () => openCard(i));
    hotspotsRoot.appendChild(button);
    const inScene = (spot.scope || 'garden') === sceneMode;
    button.tabIndex = inScene ? 0 : -1;
    button.setAttribute('aria-hidden', inScene ? 'false' : 'true');
    hotspotItems.push({
      el: button,
      anchor: new THREE.Vector3().fromArray(spot.anchor),
      spot,
      inScene,
    });
  }
}

function updateHotspots() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  for (let i = 0; i < hotspotItems.length; i++) {
    const item = hotspotItems[i];
    projected.copy(item.anchor).project(camera);
    const x = (projected.x * 0.5 + 0.5) * width;
    const y = (-projected.y * 0.5 + 0.5) * height;
    const behind = projected.z < -1 || projected.z > 1;
    const marginX = Math.max(30, width * 0.045);
    const marginY = Math.max(70, height * 0.1);
    const offscreen = behind || x < marginX || x > width - marginX || y < marginY || y > height - marginY;
    item.el.classList.toggle('is-off', !uiActive || !item.inScene || offscreen);
    if (!offscreen) {
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
}

function openCard(index) {
  const item = hotspotItems[index];
  if (!item || !item.inScene) return;
  const spot = item.spot;
  activeSpot = index;
  cardIndex.textContent = spot.index;
  cardKind.textContent = spot.scope === 'court' ? '内园 · 一景' : '园中五景';
  cardEn.textContent = spot.en;
  cardTitle.textContent = spot.name;
  cardDesc.textContent = spot.desc;
  cardQuote.textContent = spot.quote;
  cardCoord.textContent = spot.coord;
  gateCta.hidden = !(spot.id === 'gate' && sceneMode === 'garden');
  card.classList.add('is-open');
  card.setAttribute('aria-hidden', 'false');
  cardOpen = true;
  for (const entry of hotspotItems) entry.el.classList.toggle('is-active', entry === item);
  window.setTimeout(() => cardClose.focus({ preventScroll: true }), 300);
}

function closeCard() {
  if (!cardOpen) return;
  cardOpen = false;
  activeSpot = -1;
  gateCta.hidden = true;
  card.classList.remove('is-open');
  card.setAttribute('aria-hidden', 'true');
  for (const entry of hotspotItems) entry.el.classList.remove('is-active');
}

/* -------------------------------------------------------------------------- */
/*                                    UI                                      */
/* -------------------------------------------------------------------------- */

let timeName = 'dawn';

function getTimeMeta(name) {
  const table = sceneMode === 'court' ? COURT_TIME_META : TIME_META;
  return table[name] || TIME_META.dawn;
}

function updateSceneCopy() {
  const meta = getTimeMeta(timeName);
  poemKind.textContent = sceneMode === 'court' ? '内园记' : '园记';
  poemLineA.textContent = meta.poem[0];
  poemLineB.textContent = meta.poem[1];
  poemSource.textContent = meta.poem[2];
  sceneMetaText.textContent = sceneMode === 'court' ? '别有洞天 · 竹里馆' : '一池三山 · 半亩方塘';
}

function applyTime(name, announce = true) {
  const meta = getTimeMeta(name);
  if (!TIME_META[name]) return;
  timeName = name;
  document.body.dataset.time = name;
  for (const button of timeButtons) {
    const active = button.dataset.time === name;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  updateSceneCopy();
  if (atmosphere) atmosphere.setTime(name);
  if (ambience) ambience.setMood(name);
  if (announce) showToast(meta.toast);
}

/* -------------------------------------------------------------------------- */
/*                                Scene switch                                */
/* -------------------------------------------------------------------------- */

function fovForWidth(width) {
  if (sceneMode === 'court') {
    return width < 700 ? 70 : width < 1080 ? 56 : 52;
  }
  return width < 700 ? 52 : width < 1080 ? 45 : 41;
}

function applyCourtOrbit() {
  courtPortrait = window.innerWidth < 700;
  const config = courtPortrait ? COURT_CAMERA_MOBILE : COURT_CAMERA;
  applyOrbitConfig(config, courtPortrait ? courtTargetMobile : courtTarget);
}

function applyScene(next) {
  sceneMode = next;
  document.body.dataset.scene = next;

  if (next === 'court') {
    savedGardenOrbit = { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius };
    applyCourtOrbit();
  } else {
    applyOrbitConfig(CAMERA, gardenTarget);
    if (savedGardenOrbit) {
      orbit.theta = orbit.targetTheta = clamp(savedGardenOrbit.theta, orbit.thetaMin, orbit.thetaMax);
      orbit.phi = orbit.targetPhi = clamp(savedGardenOrbit.phi, orbit.phiMin, orbit.phiMax);
      orbit.radius = orbit.targetRadius = clamp(savedGardenOrbit.radius, orbit.radiusMin, orbit.radiusMax);
    }
  }

  if (atmosphere) {
    atmosphere.water.visible = next !== 'court';
    atmosphere.setCourtMode(next === 'court');
  }
  if (camera) {
    camera.fov = fovForWidth(window.innerWidth);
    camera.updateProjectionMatrix();
  }

  for (const item of hotspotItems) {
    item.inScene = (item.spot.scope || 'garden') === next;
    item.el.tabIndex = item.inScene ? 0 : -1;
    item.el.setAttribute('aria-hidden', item.inScene ? 'false' : 'true');
  }
  updateSceneCopy();
}

function switchScene(next) {
  if (sceneSwitching || next === sceneMode) return;
  sceneSwitching = true;
  closeCard();
  const entering = next === 'court';
  sceneVeil.dataset.mode = entering ? 'enter' : 'return';
  veilTitle.textContent = entering ? '别有洞天' : '一池风月';
  veilSub.textContent = entering ? '竹里馆 · 内园' : '听雨园 · 外园';
  sceneVeil.classList.add('is-active');

  const reveal = reducedMotion ? 240 : 640;
  const fade = reducedMotion ? 430 : 1300;
  const done = reducedMotion ? 640 : 1980;
  window.setTimeout(() => applyScene(next), reveal);
  window.setTimeout(() => sceneVeil.classList.remove('is-active'), fade);
  window.setTimeout(() => {
    sceneSwitching = false;
    showToast(entering ? '穿门而入，院静人闲' : '回望一池风月，竹声在后', 3000);
  }, done);
}

function setupUI() {
  for (const button of timeButtons) {
    button.addEventListener('click', () => applyTime(button.dataset.time));
  }
  cardClose.addEventListener('click', closeCard);
  gateCta.addEventListener('click', () => switchScene('court'));
  courtBack.addEventListener('click', () => switchScene('garden'));

  if (windBtn) {
    windBtn.addEventListener('click', () => {
      const strong = windScale < 1.5;
      windScale = strong ? 2.05 : 1.15;
      windBtn.classList.toggle('is-on', strong);
      windBtn.setAttribute('aria-pressed', strong ? 'true' : 'false');
      if (windText) windText.textContent = strong ? '清风' : '微风';
      showToast(strong ? '清风穿竹，花叶满池' : '风势渐缓，竹影微摇');
    });
  }

  soundBtn.addEventListener('click', async () => {
    if (!ambience) ambience = createAmbience();
    soundBtn.disabled = true;
    let on;
    try {
      on = await ambience.toggle();
    } catch (error) {
      console.error(error);
      soundBtn.disabled = false;
      showToast('此浏览器未能唤出风声');
      return;
    }
    soundBtn.disabled = false;
    soundBtn.classList.toggle('is-on', on);
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', on ? '关闭环境音' : '开启环境音');
    soundText.textContent = on ? '闻' : '静';
    showToast(on ? '风声过竹，水声在池' : '园中复归安静');
  });

  fullscreenBtn.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      showToast('此浏览器暂不支持全屏');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreenBtn.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '全屏');
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeCard();
  });

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -((event.clientY / window.innerHeight) * 2 - 1);
  });

  enterBtn.addEventListener('click', enterGarden);
}

function hideHint() {
  if (entered) hint.classList.add('ui-hidden');
}

function enterGarden() {
  if (!entered) {
    entered = true;
    intro.classList.add('is-leaving');
    window.setTimeout(() => { intro.style.display = 'none'; }, 1500);
    window.setTimeout(() => header.classList.remove('ui-hidden'), 280);
    window.setTimeout(() => poem.classList.remove('ui-hidden'), 540);
    window.setTimeout(() => sceneMeta.classList.remove('ui-hidden'), 760);
    window.setTimeout(() => hint.classList.remove('ui-hidden'), 1100);
    window.setTimeout(() => {
      uiActive = true;
    }, 1400);
    window.setTimeout(() => showToast('池畔风起，随意走走', 3000), 2200);
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Camera                                    */
/* -------------------------------------------------------------------------- */

function applyOrbitConfig(config, target) {
  const initialOffset = new THREE.Vector3().fromArray(config.position).sub(target);
  const initial = new THREE.Spherical().setFromVector3(initialOffset);
  orbit.theta = initial.theta;
  orbit.phi = clamp(initial.phi, config.phiMin, config.phiMax);
  orbit.radius = clamp(initial.radius, config.radiusMin, config.radiusMax);
  orbit.targetTheta = orbit.theta;
  orbit.targetPhi = orbit.phi;
  orbit.targetRadius = orbit.radius;
  orbit.phiMin = config.phiMin;
  orbit.phiMax = config.phiMax;
  orbit.radiusMin = config.radiusMin;
  orbit.radiusMax = config.radiusMax;
  if (Number.isFinite(config.thetaMinOffset)) {
    orbit.thetaMin = initial.theta + config.thetaMinOffset;
    orbit.thetaMax = initial.theta + config.thetaMaxOffset;
  } else {
    orbit.thetaMin = initial.theta - config.thetaRange;
    orbit.thetaMax = initial.theta + config.thetaRange;
  }
  baseTarget.copy(target);
  lookTarget.copy(target);
}

let dragLast = null;
let dragStart = null;
let dragMoved = false;
let dragging = false;
const pointers = new Map();
let pinchDistance = 0;
const raycaster = new THREE.Raycaster();
const tapNdc = new THREE.Vector2();
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.04);
const waterHit = new THREE.Vector3();

function setupControls(canvas) {
  const pinchSpan = () => {
    const entries = Array.from(pointers.values());
    if (entries.length < 2) return 0;
    return Math.hypot(entries[0].x - entries[1].x, entries[0].y - entries[1].y);
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    closeCard();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { canvas.setPointerCapture?.(event.pointerId); } catch (_) {}
    if (pointers.size === 1) {
      dragLast = { x: event.clientX, y: event.clientY };
      dragStart = { x: event.clientX, y: event.clientY };
      dragMoved = false;
      dragging = true;
      canvas.classList.add('is-dragging');
    } else if (pointers.size === 2) {
      pinchDistance = pinchSpan();
      dragging = false;
    }
    hideHint();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1 && dragLast) {
      const dx = event.clientX - dragLast.x;
      const dy = event.clientY - dragLast.y;
      if (dragStart && Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) > 6) {
        dragMoved = true;
      }
      orbit.targetTheta = clamp(orbit.targetTheta - dx * 0.0026, orbit.thetaMin, orbit.thetaMax);
      orbit.targetPhi = clamp(orbit.targetPhi + dy * 0.0020, orbit.phiMin, orbit.phiMax);
      dragLast = { x: event.clientX, y: event.clientY };
    } else if (pointers.size === 2) {
      const span = pinchSpan();
      if (pinchDistance > 0 && span > 0) {
        orbit.targetRadius = clamp(orbit.targetRadius * (pinchDistance / span), orbit.radiusMin, orbit.radiusMax);
      }
      pinchDistance = span;
    }
    if (previous) hideHint();
  });

  const release = (event) => {
    if (!dragMoved && entered && sceneMode === 'garden' && nature && pointers.size === 1) {
      tapNdc.x = (event.clientX / window.innerWidth) * 2 - 1;
      tapNdc.y = -((event.clientY / window.innerHeight) * 2 - 1);
      raycaster.setFromCamera(tapNdc, camera);
      if (raycaster.ray.intersectPlane(waterPlane, waterHit) && isInPond(waterHit.x, waterHit.z, 0.1)) {
        spawnPondRipple(nature, waterHit.x, waterHit.z, 5.2, true);
      }
    }
    pointers.delete(event.pointerId);
    if (pointers.size === 0) {
      dragging = false;
      dragLast = null;
      dragStart = null;
      pinchDistance = 0;
      canvas.classList.remove('is-dragging');
    } else if (pointers.size === 1) {
      const entry = Array.from(pointers.values())[0];
      dragLast = { x: entry.x, y: entry.y };
      pinchDistance = 0;
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    orbit.targetRadius = clamp(orbit.targetRadius + event.deltaY * 0.0035, orbit.radiusMin, orbit.radiusMax);
    hideHint();
  }, { passive: false });
}

function updateCamera(dt, time) {
  const motion = reducedMotion ? 0.25 : 1;
  const smooth = 1 - Math.exp(-4.2 * dt);
  const parallaxSmooth = 1 - Math.exp(-2.1 * dt);

  if (entered) {
    introLift += (0 - introLift) * (1 - Math.exp(-1.35 * dt));
  }
  const targetParallaxX = entered && !dragging ? mouse.x * 0.02 : 0;
  const targetParallaxY = entered && !dragging ? mouse.y * 0.012 : 0;
  parallax.x += (targetParallaxX - parallax.x) * parallaxSmooth;
  parallax.y += (targetParallaxY - parallax.y) * parallaxSmooth;

  orbit.theta += (orbit.targetTheta - orbit.theta) * smooth;
  orbit.phi += (orbit.targetPhi - orbit.phi) * smooth;
  orbit.radius += (orbit.targetRadius - orbit.radius) * smooth;

  const idleTheta = Math.sin(time * 0.11) * 0.009 * motion;
  const idlePhi = Math.cos(time * 0.085) * 0.005 * motion;
  const idleRadius = Math.sin(time * 0.062 + 0.8) * 0.05 * motion;
  sphere.radius = orbit.radius + introLift + idleRadius;
  sphere.phi = clamp(orbit.phi + parallax.y + idlePhi, orbit.phiMin - 0.02, orbit.phiMax + 0.02);
  sphere.theta = orbit.theta + parallax.x + idleTheta;

  camera.position.setFromSpherical(sphere).add(baseTarget);
  lookTarget.set(
    baseTarget.x + parallax.x * 3.2,
    baseTarget.y + parallax.y * 2.4,
    baseTarget.z
  );
  camera.lookAt(lookTarget);
}

/* -------------------------------------------------------------------------- */
/*                                   Resize                                   */
/* -------------------------------------------------------------------------- */

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (!renderer || !camera) return;
  if (sceneMode === 'court' && entered && (width < 700) !== courtPortrait) {
    applyCourtOrbit();
  }
  const dpr = Math.min(window.devicePixelRatio || 1, width < 760 ? 1.5 : 1.8);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.fov = fovForWidth(width);
  camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
  }
  if (atmosphere) atmosphere.resize(width, height);
}

/* -------------------------------------------------------------------------- */
/*                                    Boot                                    */
/* -------------------------------------------------------------------------- */

async function boot() {
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
  } catch (error) {
    showFallback(error);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute('aria-label', '听雨园三维场景，可拖动环顾');
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(41, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.layers.enable(1);
  applyOrbitConfig(CAMERA, gardenTarget);
  updateCamera(0.016, 0);
  setProgress(6, '铺纸研墨');
  await nextFrame();

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = createTextures(anisotropy);
  materials = createMaterials(textures);
  setProgress(26, '砌粉墙');
  await nextFrame();

  const architecture = buildArchitecture(materials);
  scene.add(architecture.group);
  setProgress(48, '叠石理水');
  await nextFrame();

  nature = buildNature(materials);
  scene.add(nature.group);
  setProgress(64, '引泉听风');
  await nextFrame();

  const buffer = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  composer = new EffectComposer(renderer, buffer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  const renderPass = new RenderPass(scene, camera);
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.2,
    0.65,
    0.85
  );
  gradePass = new ShaderPass(GradeShader);
  gradePass.renderToScreen = true;
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  composer.addPass(gradePass);

  atmosphere = createAtmosphere({
    scene,
    renderer,
    M: materials,
    lanterns: architecture.lanterns,
    bloomPass,
  });

  buildHotspots();
  setupUI();
  setupControls(renderer.domElement);
  applyTime('dawn', false);
  onResize();
  window.addEventListener('resize', onResize);
  window.__garden = {
    scene,
    camera,
    renderer,
    composer,
    atmosphere,
    nature,
    materials,
    orbit,
    switchScene,
    settleIntro() { introLift = 0; },
    get time() { return timeName; },
    get sceneMode() { return sceneMode; },
  };
  setProgress(84, '点染灯影');
  await nextFrame();

  try {
    await renderer.compileAsync(scene, camera);
  } catch (error) {
    console.warn('着色器预编译未完成，将按需编译。', error);
  }
  renderer.compile(scene, camera);
  composer.render();
  setProgress(100, '推门入园');
  await nextFrame();

  enterBtn.disabled = false;
  let lastFrame = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    elapsed += dt;
    updateCamera(dt, elapsed);
    updateNature(nature, elapsed, dt, reducedMotion ? 0.35 : 1, windScale);
    atmosphere.update(dt, reducedMotion ? 0.35 : 1, camera, windScale);
    gradePass.uniforms.uTime.value = elapsed;
    gradePass.uniforms.uWarm.value = atmosphere.getWarmth();
    updateHotspots();
    composer.render();
  });
}

boot().catch((error) => showFallback(error));
