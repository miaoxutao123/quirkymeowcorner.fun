import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { pondShapePoints } from './layout.js';

/* -------------------------------------------------------------------------- */
/*                              Time-of-day presets                           */
/* -------------------------------------------------------------------------- */

const PRESETS = {
  dawn: {
    skyTop: '#66879c',
    skyHorizon: '#e8dcc2',
    skyBottom: '#b3b1a0',
    cloudColor: '#d9c8ae',
    cloudAmount: 0.6,
    stars: 0,
    glow: 0.68,
    sunPos: [9.2, 7.2, 6.2],
    sunColor: '#ffe0b4',
    sunIntensity: 2.7,
    hemiSky: '#c6d6d3',
    hemiGround: '#80795f',
    hemiIntensity: 0.98,
    courtSky: '#fff3df',
    courtGround: '#8d846a',
    courtAmb: 0.72,
    fillColor: '#d5ddd2',
    fillIntensity: 0.38,
    rimColor: '#ffe8c8',
    rimIntensity: 0.3,
    fogColor: '#cdcebd',
    fogDensity: 0.0118,
    exposure: 1.0,
    bloom: 0.17,
    bloomThreshold: 0.86,
    bloomRadius: 0.62,
    warmth: 0.2,
    lantern: 0.0,
    window: 0.0,
    waterDeep: '#1d2d26',
    waterShallow: '#4e6154',
    waterTint: '#a9bcac',
    canopyColor: '#b9c4ad',
    canopyLightColor: '#cfd3b6',
    canopyOpacity: 0.8,
    sparkle: 0.2,
    ripple: 0.75,
    mist: 0.55,
    mistColor: '#e8e6d7',
    dapple: 0.5,
    petal: 1,
    dust: 0.3,
    firefly: 0,
  },
  dusk: {
    skyTop: '#77839a',
    skyHorizon: '#f3c79a',
    skyBottom: '#a78873',
    cloudColor: '#f7d9b6',
    cloudAmount: 0.4,
    stars: 0.08,
    glow: 0.85,
    sunPos: [-11.4, 4.6, -4.2],
    sunColor: '#ffb277',
    sunIntensity: 2.55,
    hemiSky: '#d3bda9',
    hemiGround: '#5d5747',
    hemiIntensity: 0.68,
    courtSky: '#ffddb8',
    courtGround: '#7a6653',
    courtAmb: 0.58,
    fillColor: '#c3ccc9',
    fillIntensity: 0.52,
    rimColor: '#ffcb96',
    rimIntensity: 0.42,
    fogColor: '#d3b59a',
    fogDensity: 0.019,
    exposure: 1.0,
    bloom: 0.3,
    bloomThreshold: 0.8,
    bloomRadius: 0.72,
    warmth: 0.85,
    lantern: 0.32,
    window: 0.2,
    waterDeep: '#26312d',
    waterShallow: '#776254',
    waterTint: '#d0b295',
    canopyColor: '#a08a6c',
    canopyLightColor: '#bfa582',
    canopyOpacity: 0.78,
    sparkle: 0.6,
    ripple: 1.1,
    mist: 0.46,
    mistColor: '#ecd2b8',
    dapple: 0.72,
    petal: 1,
    dust: 0.45,
    firefly: 0.04,
  },
  night: {
    skyTop: '#020712',
    skyHorizon: '#16303f',
    skyBottom: '#060d12',
    cloudColor: '#22333f',
    cloudAmount: 0.1,
    stars: 1.0,
    glow: 0.4,
    sunPos: [-8.0, 4.63, -22.1],
    sunColor: '#d3e2f0',
    sunIntensity: 1.15,
    hemiSky: '#31485c',
    hemiGround: '#141a16',
    hemiIntensity: 0.46,
    courtSky: '#9fbcd6',
    courtGround: '#262d2c',
    courtAmb: 0.34,
    fillColor: '#5f7a96',
    fillIntensity: 0.26,
    rimColor: '#a8c4dc',
    rimIntensity: 0.3,
    fogColor: '#0d1a23',
    fogDensity: 0.02,
    exposure: 1.1,
    bloom: 0.38,
    bloomThreshold: 0.66,
    bloomRadius: 0.72,
    warmth: -0.45,
    lantern: 0.9,
    window: 0.85,
    waterDeep: '#061319',
    waterShallow: '#1c303a',
    waterTint: '#8ba6b8',
    canopyColor: '#263531',
    canopyLightColor: '#2c3d3a',
    canopyOpacity: 0.46,
    sparkle: 0.5,
    ripple: 0.9,
    mist: 0.6,
    mistColor: '#a9bec9',
    dapple: 0.12,
    petal: 0.7,
    dust: 0.18,
    firefly: 1,
  },
};

const COLOR_KEYS = [
  'skyTop', 'skyHorizon', 'skyBottom', 'cloudColor',
  'sunColor', 'hemiSky', 'hemiGround', 'fillColor', 'rimColor',
  'courtSky', 'courtGround',
  'fogColor', 'waterDeep', 'waterShallow', 'waterTint', 'mistColor',
  'canopyColor', 'canopyLightColor',
];

const NUMBER_KEYS = [
  'cloudAmount', 'stars', 'glow', 'sunIntensity', 'hemiIntensity', 'fillIntensity',
  'rimIntensity', 'fogDensity', 'exposure', 'bloom', 'bloomThreshold', 'bloomRadius',
  'warmth', 'lantern', 'window', 'sparkle', 'ripple', 'mist', 'dapple', 'petal',
  'dust', 'firefly', 'canopyOpacity', 'courtAmb',
];

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* -------------------------------------------------------------------------- */
/*                                    Sky                                     */
/* -------------------------------------------------------------------------- */

function createSky(tex) {
  const uniforms = {
    uTop: { value: new THREE.Color(PRESETS.dawn.skyTop) },
    uHorizon: { value: new THREE.Color(PRESETS.dawn.skyHorizon) },
    uBottom: { value: new THREE.Color(PRESETS.dawn.skyBottom) },
    uCloud: { value: new THREE.Color(PRESETS.dawn.cloudColor) },
    uCloudAmount: { value: PRESETS.dawn.cloudAmount },
    uSunColor: { value: new THREE.Color(PRESETS.dawn.sunColor) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.6, 0.5).normalize() },
    uGlow: { value: PRESETS.dawn.glow },
    uStars: { value: 0 },
    uTime: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform vec3 uCloud;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uCloudAmount;
      uniform float uGlow;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldPosition;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPosition - cameraPosition);
        float up = clamp(dir.y, 0.0, 1.0);

        vec3 col = mix(uHorizon, uTop, pow(up, 0.5));
        vec3 below = mix(uHorizon, uBottom, clamp(-dir.y * 2.6, 0.0, 1.0));
        col = mix(below, col, smoothstep(-0.05, 0.07, dir.y));
        col += uSunColor * exp(-max(dir.y, 0.0) * 6.5) * uGlow * 0.09;

        if (uStars > 0.001) {
          vec2 sphere = vec2(atan(dir.z, dir.x) * 34.0, asin(clamp(dir.y, -1.0, 1.0)) * 34.0);
          vec2 cell = floor(sphere);
          vec2 local = fract(sphere);
          float h = hash21(cell);
          vec2 starPos = vec2(hash21(cell + 19.7), hash21(cell + 73.1));
          float star = smoothstep(0.972, 1.0, h) * (1.0 - smoothstep(0.02, 0.16, length(local - starPos)));
          float twinkle = 0.62 + 0.38 * sin(uTime * 1.4 + h * 61.0);
          star *= smoothstep(0.02, 0.2, dir.y) * twinkle * uStars;
          col += vec3(0.8, 0.88, 1.0) * star * 0.9;
        }

        vec2 cuv = dir.xz / (max(dir.y, 0.0) + 0.26);
        float c1 = fbm(cuv * 1.05 + vec2(uTime * 0.004, uTime * 0.0015));
        float c2 = fbm(cuv * 2.5 - vec2(uTime * 0.006, 0.0));
        float cloud = smoothstep(0.51, 0.72, c1 * 0.85 + c2 * 0.3);
        float cloudShade = smoothstep(0.45, 0.86, c1);
        cloud *= smoothstep(0.01, 0.07, dir.y) * (1.0 - smoothstep(0.42, 0.85, dir.y));
        cloud *= uCloudAmount;
        vec3 cloudCol = mix(uCloud * 0.82, uCloud * 1.08, cloudShade);
        col = mix(col, cloudCol, clamp(cloud, 0.0, 0.75));

        vec3 sunDir = normalize(uSunDir);
        float sunDot = max(dot(dir, sunDir), 0.0);
        float disc = smoothstep(0.99945, 0.99982, sunDot);
        float halo = pow(sunDot, 22.0) * 0.5 + pow(sunDot, 5.0) * 0.14;
        col += uSunColor * (disc * 2.6 + halo * uGlow);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(62, 48, 32), material);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.name = 'sky';
  return { mesh, uniforms };
}

/* -------------------------------------------------------------------------- */
/*                                   Pond                                     */
/* -------------------------------------------------------------------------- */

const WaterShader = {
  name: 'GardenWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x33433a) },
    uShallow: { value: new THREE.Color(0x7c8872) },
    uTint: { value: new THREE.Color(0xe7ece6) },
    uSunColor: { value: new THREE.Color(0xffe5c0) },
    uSparkle: { value: 0.5 },
    uRipple: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPosition;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uTint;
    uniform vec3 uSunColor;
    uniform float uSparkle;
    uniform float uRipple;
    varying vec4 vUv;
    varying vec3 vWorldPosition;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    vec3 sampleReflection(vec2 uv) {
      uv = clamp(uv, vec2(0.002), vec2(0.998));
      vec3 col = texture2D(tDiffuse, uv).rgb * 0.5;
      col += texture2D(tDiffuse, uv + vec2(0.0016, 0.0)).rgb * 0.14;
      col += texture2D(tDiffuse, uv - vec2(0.0016, 0.0)).rgb * 0.14;
      col += texture2D(tDiffuse, uv + vec2(0.0, 0.0034)).rgb * 0.11;
      col += texture2D(tDiffuse, uv - vec2(0.0, 0.0034)).rgb * 0.11;
      return col * 0.9;
    }

    void main() {
      vec2 p = vWorldPosition.xz;
      float t = uTime;
      float n1 = noise(p * 1.1 + vec2(t * 0.055, t * 0.03));
      float n2 = noise(p * 2.8 - vec2(t * 0.11, t * 0.075));
      float n3 = noise(p * 7.2 + vec2(t * 0.24, t * 0.15));
      vec2 curl = vec2(n1 - n2, n2 - n3);
      vec2 uv = vUv.xy / max(vUv.w, 0.0001);
      vec3 reflection = sampleReflection(uv + curl * 0.0032 * uRipple);
      reflection = pow(max(reflection, vec3(0.0)), vec3(1.14)) * 1.05;

      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.6);
      vec3 body = mix(uDeep, uShallow, 0.33 + n1 * 0.24 + n2 * 0.09);
      vec3 col = mix(body, reflection * uTint, 0.26 + fresnel * 0.5);
      col *= color;

      float glint = smoothstep(0.72, 1.0, n3 * 0.65 + n2 * 0.55 + n1 * 0.2);
      col += uSunColor * glint * uSparkle * 0.1;

      float sheen = pow(max(dot(viewDir, normalize(vec3(curl.x * 2.6, 1.0, curl.y * 2.6))), 0.0), 14.0);
      col += uSunColor * sheen * 0.035 * uSparkle;

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function createPond(renderer) {
  const samples = pondShapePoints(THREE, 180);
  const shape = new THREE.Shape();
  samples.forEach((point, i) => {
    const x = point.x;
    const y = -point.z;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape, 24);

  const dpr = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const water = new Reflector(geometry, {
    clipBias: 0.004,
    textureWidth: Math.min(1024, Math.round(size.x * dpr * 0.72)),
    textureHeight: Math.min(1024, Math.round(size.y * dpr * 0.72)),
    color: 0xffffff,
    shader: WaterShader,
    multisample: 2,
  });
  water.name = 'pond';
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.048;
  water.material.transparent = false;

  // Koi are kept on layer 1 so they disappear from the planar reflection.
  const originalGetReflectionCamera = water.getReflectionCamera.bind(water);
  water.getReflectionCamera = (camera) => {
    const reflectionCamera = originalGetReflectionCamera(camera);
    reflectionCamera.layers.set(0);
    return reflectionCamera;
  };

  return water;
}

/* -------------------------------------------------------------------------- */
/*                               Loose particles                              */
/* -------------------------------------------------------------------------- */

function createDust(tex) {
  const rnd = seeded(92711);
  const count = 212;
  const positions = new Float32Array(count * 3);
  const base = [];
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    let z;
    if (i < 152) {
      x = -12 + rnd() * 24;
      y = 0.35 + rnd() * 5.4;
      z = -6.1 + rnd() * 14.2;
    } else {
      x = -11.2 + rnd() * 22.4;
      y = 0.3 + rnd() * 3.6;
      z = -11.4 + rnd() * 4.9;
    }
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    base.push({ x, y, z, phase: rnd() * Math.PI * 2, speed: 0.1 + rnd() * 0.25 });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: tex,
    color: 0xfff3d7,
    size: 0.045,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.name = 'dust';
  return { points, base, material, positions };
}

function createPetals(M) {
  const rnd = seeded(38117);
  const count = 52;
  const geometry = new THREE.PlaneGeometry(0.145, 0.062);
  const mesh = new THREE.InstancedMesh(geometry, M.petal, count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.name = 'petals';
  const petals = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const place = (court) => {
    let x;
    let z;
    if (court) {
      x = -10.5 + rnd() * 21;
      z = -11.3 + rnd() * 4.5;
      if (x > 3.8 && x < 9.2 && z < -8.2) x -= 4.5;
    } else {
      x = -11.5 + rnd() * 22;
      z = -5.6 + rnd() * 13;
      if (x > 1.6 && x < 8.4 && z > -5.8 && z < -0.7) x -= 7;
    }
    return { x, z };
  };
  for (let i = 0; i < count; i++) {
    const court = i >= 20;
    const spot = place(court);
    const petal = {
      court,
      x: spot.x,
      z: spot.z,
      y: court ? 0.8 + rnd() * 4.2 : 0.6 + rnd() * 5.6,
      phase: rnd() * Math.PI * 2,
      speed: 0.1 + rnd() * 0.16,
      sway: 0.16 + rnd() * 0.36,
      spin: (rnd() - 0.5) * 1.4,
      rx: rnd() * Math.PI,
      rz: rnd() * Math.PI,
      scale: 0.65 + rnd() * 0.7,
    };
    petals.push(petal);
    dummy.position.set(petal.x, petal.y, petal.z);
    dummy.rotation.set(petal.rx, petal.phase, petal.rz);
    dummy.scale.setScalar(petal.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.02 + rnd() * 0.045, 0.32 + rnd() * 0.24, 0.8 + rnd() * 0.12);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { mesh, petals, dummy, place };
}

function createMist(tex) {
  const rnd = seeded(66221);
  const group = new THREE.Group();
  group.name = 'mist';
  const sprites = [];
  const spots = [
    [-4.9, 0.6, 3.3, 8.2, 2.8],
    [-1.4, 0.5, 4.8, 9.4, 2.4],
    [2.4, 0.55, 4.1, 7.6, 2.6],
    [-7.1, 0.45, 0.5, 6.6, 2.1],
    [5.1, 0.4, 1.9, 5.8, 1.9],
    [0.4, 0.36, -1.8, 7.4, 2.0],
    [-3.6, 0.62, -2.8, 6.2, 2.2],
    [-2.2, 0.45, -8.6, 7.8, 2.6],
    [1.2, 0.36, -10.1, 5.4, 1.8],
    [-4.2, 0.4, -9.5, 5.8, 1.9],
  ];
  for (const [x, y, z, w, h] of spots) {
    const material = new THREE.SpriteMaterial({
      map: tex,
      color: 0xe7e5d6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    sprite.material.rotation = (rnd() - 0.5) * 0.5;
    sprite.renderOrder = 4;
    group.add(sprite);
    sprites.push({ sprite, baseX: x, baseZ: z, y, phase: rnd() * Math.PI * 2, speed: 0.7 + rnd() * 0.5 });
  }
  return { group, sprites };
}

function createFireflies(tex) {
  const rnd = seeded(48163);
  const count = 56;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const homes = [
    [-8.4, -3.2, 2.2], [-2.0, -4.4, 1.8], [-8.6, 5.6, 2.4], [-4.6, -8.0, 1.4], [8.6, -4.0, 1.8],
    [-3.1, -10.2, 1.8], [4.6, -10.4, 1.4],
  ];
  for (let i = 0; i < count; i++) {
    const home = homes[i % homes.length];
    positions[i * 3] = home[0] + (rnd() - 0.5) * 4.4;
    positions[i * 3 + 1] = 0.4 + rnd() * 2.6;
    positions[i * 3 + 2] = home[1] + (rnd() - 0.5) * 3.4;
    if (i % 4 === 0) {
      positions[i * 3 + 1] = 0.35 + rnd() * 0.8;
    }
    phases[i] = rnd() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSize: { value: 46 },
      uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(0xffd68a) },
      uMap: { value: tex },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSize;
      uniform float uDpr;
      attribute float aPhase;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.42 + aPhase) * 0.34;
        p.y += sin(uTime * 0.65 + aPhase * 1.7) * 0.18;
        p.z += cos(uTime * 0.33 + aPhase * 1.3) * 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uDpr * (8.0 / max(4.0, -mv.z));
        vAlpha = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 1.8 + aPhase * 3.1), 2.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        vec4 sprite = texture2D(uMap, gl_PointCoord);
        float a = sprite.a * vAlpha * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * 1.35, 1.0) * a;
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.name = 'fireflies';
  return { points, material };
}

function createDapples(M) {
  const group = new THREE.Group();
  group.name = 'dapples';
  const spots = [
    { x: 9.2, z: -1.4, w: 9.4, h: 7.2, r: 0.15 },
    { x: -9.8, z: -2.2, w: 7.4, h: 5.6, r: -0.3 },
    { x: -8.6, z: 6.0, w: 5.6, h: 4.2, r: 0.6 },
    { x: 4.2, z: 6.9, w: 5.2, h: 3.6, r: 0.2 },
    { x: -3.6, z: -8.4, w: 9.4, h: 4.4, r: 0.1, y: 0.068 },
    { x: 7.2, z: -9.7, w: 5.6, h: 3.2, r: -0.2, y: 0.068 },
    { x: -8.5, z: -10.2, w: 5.0, h: 2.6, r: 0.25, y: 0.068 },
  ];
  const materials = [];
  for (const spot of spots) {
    const material = M.dapple.clone();
    material.opacity = 0;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spot.w, spot.h), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = spot.r;
    mesh.position.set(spot.x, spot.y ?? 0.045, spot.z);
    mesh.renderOrder = 1;
    group.add(mesh);
    materials.push(material);
  }
  return { group, materials };
}

/* -------------------------------------------------------------------------- */
/*                                Atmosphere                                  */
/* -------------------------------------------------------------------------- */

export function createAtmosphere({ scene, renderer, M, lanterns, bloomPass }) {
  const sky = createSky();
  scene.add(sky.mesh);

  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.name = 'sun';
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 62;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.038;
  sun.shadow.radius = 4;
  sun.target.position.set(-0.4, 0.8, -1.4);
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xc2d4d4, 0x7d775f, 1.0);
  hemi.name = 'hemi';
  scene.add(hemi);

  // A warm bounce light that only comes up inside the enclosed court, where
  // the front wall would otherwise block most of the dawn and dusk skylight.
  const courtHemi = new THREE.HemisphereLight(0xfff3df, 0x8d846a, 0);
  courtHemi.name = 'courtHemi';
  scene.add(courtHemi);

  const fill = new THREE.DirectionalLight(0xd3dcd4, 0.4);
  fill.position.set(8, 4.6, 10);
  fill.target.position.set(-0.4, 1.2, -1.4);
  scene.add(fill, fill.target);

  const rim = new THREE.DirectionalLight(0xffe8c8, 0.3);
  rim.position.set(-6, 5.5, -9);
  rim.target.position.set(0, 1.6, -1);
  scene.add(rim, rim.target);

  const water = createPond(renderer);
  scene.add(water);

  const dust = createDust(M.glow.map);
  scene.add(dust.points);
  const petals = createPetals(M);
  scene.add(petals.mesh);
  const mist = createMist(M.mist.map);
  scene.add(mist.group);
  const fireflies = createFireflies(M.glow.map);
  scene.add(fireflies.points);
  const dapples = createDapples(M);
  scene.add(dapples.group);

  scene.fog = new THREE.FogExp2(new THREE.Color(PRESETS.dawn.fogColor), PRESETS.dawn.fogDensity);

  const state = {};
  const target = {};
  for (const key of COLOR_KEYS) {
    state[key] = new THREE.Color(PRESETS.dawn[key]);
    target[key] = new THREE.Color(PRESETS.dawn[key]);
  }
  for (const key of NUMBER_KEYS) {
    state[key] = PRESETS.dawn[key];
    target[key] = PRESETS.dawn[key];
  }
  state.sunPos = new THREE.Vector3().fromArray(PRESETS.dawn.sunPos);
  target.sunPos = new THREE.Vector3().fromArray(PRESETS.dawn.sunPos);

  let timeName = 'dawn';
  let elapsed = 0;
  let wetness = 0;
  let courtMode = false;

  function setTime(name, immediate = false) {
    if (!PRESETS[name]) return;
    timeName = name;
    const preset = PRESETS[name];
    for (const key of COLOR_KEYS) target[key].set(preset[key]);
    for (const key of NUMBER_KEYS) target[key] = preset[key];
    target.sunPos.fromArray(preset.sunPos);
    if (immediate) {
      for (const key of COLOR_KEYS) state[key].copy(target[key]);
      for (const key of NUMBER_KEYS) state[key] = target[key];
      state.sunPos.copy(target.sunPos);
      apply();
    }
  }

  function smoothDamp(current, goal, lambda, dt) {
    return current + (goal - current) * (1 - Math.exp(-lambda * dt));
  }

  function blend(dt) {
    const k = 1 - Math.exp(-1.55 * dt);
    const kColors = 1 - Math.exp(-2.0 * dt);
    for (const key of NUMBER_KEYS) {
      state[key] = smoothDamp(state[key], target[key], 1.55, dt);
    }
    for (const key of COLOR_KEYS) {
      state[key].lerp(target[key], kColors);
    }
    state.sunPos.lerp(target.sunPos, k);
  }

  function apply() {
    sky.uniforms.uTop.value.copy(state.skyTop);
    sky.uniforms.uHorizon.value.copy(state.skyHorizon);
    sky.uniforms.uBottom.value.copy(state.skyBottom);
    sky.uniforms.uCloud.value.copy(state.cloudColor);
    sky.uniforms.uCloudAmount.value = state.cloudAmount;
    sky.uniforms.uSunColor.value.copy(state.sunColor);
    sky.uniforms.uSunDir.value.copy(state.sunPos).normalize();
    sky.uniforms.uGlow.value = state.glow;
    sky.uniforms.uStars.value = state.stars;

    sun.position.copy(state.sunPos);
    sun.color.copy(state.sunColor);
    sun.intensity = state.sunIntensity;
    hemi.color.copy(state.hemiSky);
    hemi.groundColor.copy(state.hemiGround);
    hemi.intensity = state.hemiIntensity;
    courtHemi.color.copy(state.courtSky);
    courtHemi.groundColor.copy(state.courtGround);
    courtHemi.intensity = courtMode ? state.courtAmb : 0;
    fill.color.copy(state.fillColor);
    fill.intensity = state.fillIntensity;
    rim.color.copy(state.rimColor);
    rim.intensity = state.rimIntensity;

    scene.fog.color.copy(state.fogColor);
    scene.fog.density = state.fogDensity;
    renderer.toneMappingExposure = state.exposure;

    if (bloomPass) {
      bloomPass.strength = state.bloom;
      bloomPass.threshold = state.bloomThreshold;
      bloomPass.radius = state.bloomRadius;
    }

    const uniforms = water.material.uniforms;
    uniforms.uTime.value = elapsed;
    uniforms.uDeep.value.copy(state.waterDeep);
    uniforms.uShallow.value.copy(state.waterShallow);
    uniforms.uTint.value.copy(state.waterTint);
    uniforms.uSunColor.value.copy(state.sunColor);
    uniforms.uSparkle.value = state.sparkle;
    uniforms.uRipple.value = state.ripple;

    for (let i = 0; i < lanterns.length; i++) {
      const lantern = lanterns[i];
      const flicker = 0.94 + Math.sin(elapsed * 2.2 + i * 1.7) * 0.045 + Math.sin(elapsed * 7.7 + i * 2.3) * 0.015;
      if (lantern.light) {
        lantern.light.intensity = state.lantern * lantern.baseIntensity * 1.75 * flicker;
      }
      lantern.glowMat.opacity = Math.min(1, state.lantern * 0.92 * flicker);
    }
    M.lantern.emissiveIntensity = 0.06 + state.lantern * 1.35;
    M.windowWarm.emissiveIntensity = 0.02 + state.window * 2.1;
    M.canopy.color.copy(state.canopyColor);
    M.canopyLight.color.copy(state.canopyLightColor);
    M.canopy.opacity = state.canopyOpacity;
    M.canopyLight.opacity = state.canopyOpacity;

    dust.material.opacity = state.dust * 0.34;
    dust.material.color.setHSL(0.11, 0.35, 0.72 + state.warmth * 0.04);
    fireflies.material.uniforms.uOpacity.value = state.firefly;
    petals.mesh.visible = state.petal > 0.05;
    for (const entry of mist.sprites) {
      const base = 0.055 + 0.075 * state.mist;
      entry.sprite.material.color.copy(state.mistColor);
      entry.sprite.material.opacity = base * (0.7 + 0.3 * Math.sin(elapsed * 0.2 + entry.phase));
    }
    for (const material of dapples.materials) {
      material.opacity = 0.3 * state.dapple;
    }
  }

  function update(dt, motion = 1, camera = null, windScale = 1) {
    elapsed += dt;
    blend(dt);
    apply();

    // Wind gust drives dynamic water ripple shimmer
    const gustWave = 0.65 + 0.35 * Math.sin(elapsed * 0.44) + 0.25 * Math.sin(elapsed * 1.08 + 1.3);
    water.material.uniforms.uRipple.value = state.ripple * (0.9 + 0.48 * gustWave * windScale);
    water.material.uniforms.uTime.value = elapsed * (1.0 + 0.28 * windScale);

    sky.uniforms.uTime.value = elapsed;
    fireflies.material.uniforms.uTime.value = elapsed;
    fireflies.material.uniforms.uOpacity.value = state.firefly;
    fireflies.points.visible = state.firefly > 0.02;
    if (fireflies.material.uniforms.uDpr.value !== renderer.getPixelRatio()) {
      fireflies.material.uniforms.uDpr.value = renderer.getPixelRatio();
    }

    if (state.dust > 0.015 && motion > 0) {
      const positions = dust.positions;
      for (let i = 0; i < dust.base.length; i++) {
        const b = dust.base[i];
        const t = elapsed * b.speed + b.phase;
        positions[i * 3] = b.x + Math.sin(t * 0.6) * 0.55 + Math.sin(t * 1.7) * 0.12;
        positions[i * 3 + 1] = b.y + Math.sin(t * 0.8) * 0.35;
        positions[i * 3 + 2] = b.z + Math.cos(t * 0.5) * 0.5;
      }
      dust.points.geometry.attributes.position.needsUpdate = true;
    }

    if (state.petal > 0.05 && motion > 0) {
      const dummy = petals.dummy;
      const windDrift = (0.48 + 0.68 * gustWave) * windScale;
      for (let i = 0; i < petals.petals.length; i++) {
        const petal = petals.petals[i];
        petal.phase += dt * petal.spin * (1 + 0.45 * windScale) * motion;
        petal.y -= dt * petal.speed * (0.62 + 0.18 * windScale) * motion;
        petal.x += dt * windDrift * 0.72 * motion;
        petal.z += dt * windDrift * 0.26 * motion;
        if (petal.y < 0.14 || petal.x > 12.2 || petal.z > 8.6) {
          petal.y = 3.8 + Math.random() * 2.8;
          const spot = petals.place(petal.court);
          petal.x = spot.x - 3.2;
          petal.z = spot.z - 1.2;
        }
        const sway = Math.sin(elapsed * 1.15 + petal.phase) * petal.sway * (0.85 + 0.45 * windScale);
        dummy.position.set(
          petal.x + sway,
          petal.y + Math.sin(elapsed * 1.5 + petal.phase) * 0.12,
          petal.z + Math.cos(elapsed * 0.78 + petal.phase) * petal.sway * 0.85
        );
        dummy.rotation.set(
          petal.rx + Math.sin(elapsed * 1.4 + petal.phase) * 0.9,
          petal.phase,
          petal.rz + Math.cos(elapsed * 1.1 + petal.phase) * 1.1
        );
        dummy.scale.setScalar(petal.scale);
        dummy.updateMatrix();
        petals.mesh.setMatrixAt(i, dummy.matrix);
      }
      petals.mesh.instanceMatrix.needsUpdate = true;
    }

    if (motion > 0) {
      for (const entry of mist.sprites) {
        entry.sprite.position.x = entry.baseX + Math.sin(elapsed * 0.045 * entry.speed + entry.phase) * 1.3;
        entry.sprite.position.z = entry.baseZ + Math.cos(elapsed * 0.037 * entry.speed + entry.phase) * 0.9;
        entry.sprite.material.rotation = Math.sin(elapsed * 0.03 + entry.phase) * 0.14;
        const base = 0.055 + 0.075 * state.mist;
        entry.sprite.material.opacity = base * (0.72 + 0.28 * Math.sin(elapsed * 0.24 + entry.phase));
      }
    }

    wetness = smoothDamp(wetness, state.mist, 1.2, dt);
  }

  function resize(width, height) {
    const dpr = renderer.getPixelRatio();
    water.getRenderTarget().setSize(
      Math.min(1024, Math.round(width * dpr * 0.72)),
      Math.min(1024, Math.round(height * dpr * 0.72))
    );
  }

  function getWarmth() {
    return state.warmth;
  }

  function setCourtMode(active) {
    courtMode = active;
    apply();
  }

  apply();

  return {
    sky,
    sun,
    water,
    state,
    get time() { return timeName; },
    getWarmth,
    setTime,
    setCourtMode,
    update,
    resize,
    get wetness() { return wetness; },
  };
}
