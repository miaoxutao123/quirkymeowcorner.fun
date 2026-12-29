// 地形：大地、驳岸、青石街巷、河埠头、田畴、远山
import * as THREE from 'three';
import { T, V3 } from './batch.js';
import { gridGeo } from './architecture.js';
import { HW, BANK, CANAL, TOWN_X0, TOWN_X1, terrainHeight, townMask, rz, rzd } from './world.js';
import { RNG, fbm, smoothstep, lerp, clamp } from './util.js';

// ---------------- 大地 ----------------
export function buildGround(material) {
  const xs = [];
  for (let x = -1600; x < -340; x += x < -700 ? 40 : 12) xs.push(x);
  for (let x = -340; x <= 340; x += 4) xs.push(x);
  for (let x = 352; x <= 1600; x += x > 700 ? 40 : 12) xs.push(x);
  xs.push(CANAL.x - CANAL.hw, CANAL.x + CANAL.hw);
  xs.sort((a, b) => a - b);
  const X = xs.filter((v, i) => i === 0 || v - xs[i - 1] > 0.8);
  const zsPos = [];
  let z = HW;
  while (z < 1600) {
    zsPos.push(z);
    z += z < 60 ? 1.5 : z < 200 ? 3 : z < 500 ? 8 : 25;
  }
  zsPos.push(CANAL.z1);
  zsPos.sort((a, b) => a - b);
  const ZP = zsPos.filter((v, i) => i === 0 || v - zsPos[i - 1] > 0.5);
  const group = new THREE.Group();
  for (const side of [1, -1]) {
    const Z = ZP.map((v) => v * side);
    const nx = X.length, nz = Z.length;
    const pos = new Float32Array(nx * nz * 3);
    const col = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2);
    const c = new THREE.Color();
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const x = X[i], zz = Z[j];
        const h = terrainHeight(x, zz);
        const k = j * nx + i;
        pos[k * 3] = x;
        pos[k * 3 + 1] = h;
        pos[k * 3 + 2] = zz + rz(x);
        uv[k * 2] = x / 8;
        uv[k * 2 + 1] = zz / 8;
        groundColor(x, zz, h, c);
        col[k * 3] = c.r;
        col[k * 3 + 1] = c.g;
        col[k * 3 + 2] = c.b;
      }
    const idx = [];
    for (let j = 0; j < nz - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2;
        if (side > 0 && cx > CANAL.x - CANAL.hw && cx < CANAL.x + CANAL.hw && cz < CANAL.z1) continue;
        const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1;
        if (side > 0) idx.push(a, cc, b, b, cc, d);
        else idx.push(a, b, cc, b, d, cc);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

function groundColor(x, z, h, c) {
  const az = Math.abs(z);
  const n = fbm(x * 0.02, z * 0.02, 3);
  const town = townMask(x) * (1 - smoothstep(50, 70, az));
  // 基础草地
  c.setRGB(0.5 + n * 0.12, 0.62 + n * 0.1, 0.36 + n * 0.05);
  // 镇内：夯土与青苔
  const tc = new THREE.Color(0.62 + n * 0.08, 0.6 + n * 0.08, 0.5);
  c.lerp(tc, town);
  // 山地：深绿
  const hill = smoothstep(4, 25, h);
  c.lerp(new THREE.Color(0.28 + n * 0.1, 0.42 + n * 0.1, 0.26), hill);
  // 水边泥岸
  const mud = 1 - smoothstep(0.1, 1.1, h);
  c.lerp(new THREE.Color(0.42, 0.4, 0.32), mud * (1 - townMask(x)));
}

// ---------------- 驳岸 ----------------
export function buildEmbankments(ctx, bridgeXs) {
  const r = new RNG(11);
  const x0 = TOWN_X0, x1 = TOWN_X1;
  const damp = new THREE.Color(0x6e7a6a);
  // 石壁朝向河心：sgn>0（南岸）需要法线朝 -z，反转 x 方向即可
  const face = (xa, xb, zc, sgn) => {
    const n = Math.max(1, Math.round((xb - xa) / 3));
    const X = (u) => (sgn > 0 ? lerp(xb, xa, u) : lerp(xa, xb, u));
    ctx.add('stone', gridGeo(n, 1, (u, v) => [X(u), lerp(-1.8, BANK + 0.05, v), zc], null, null), null, new THREE.Color(0xd0ccc2));
    ctx.add('stone', gridGeo(n, 1, (u, v) => [X(u), lerp(-1.8, 0.45, v), zc - sgn * 0.01], null, null), null, damp);
  };
  // 两岸石壁：朝向河心
  for (const side of [-1, 1]) {
    const segs = side > 0 ? [[x0, CANAL.x - CANAL.hw], [CANAL.x + CANAL.hw, x1]] : [[x0, x1]];
    for (const [a, b] of segs) {
      face(a, b, side * HW, side);
      // 压顶条石
      for (let x = a; x < b - 0.1; x += 2.2) {
        const w = Math.min(2.2, b - x) - 0.05;
        ctx.boxB('stone', x + w / 2, BANK - 0.1, side * (HW + 0.25), w, 0.24, 0.72, new THREE.Color().setScalar(0.82 + r.range(-0.06, 0.06)));
      }
    }
  }
  // 支流石壁
  for (const sx of [-1, 1]) {
    const xc = CANAL.x + sx * CANAL.hw;
    const n = Math.round((CANAL.z1 - HW) / 3);
    const Zf = (u) => (sx > 0 ? lerp(HW, CANAL.z1, u) : lerp(CANAL.z1, HW, u));
    ctx.add('stone', gridGeo(n, 1, (u, v) => [xc, lerp(-1.8, BANK + 0.05, v), Zf(u)], null, null), null, new THREE.Color(0xd0ccc2));
    ctx.add('stone', gridGeo(n, 1, (u, v) => [xc - sx * 0.01, lerp(-1.8, 0.45, v), Zf(u)], null, null), null, damp);
    for (let z = HW + 0.5; z < CANAL.z1 - 0.1; z += 2.2) ctx.boxB('stone', xc + sx * 0.25, BANK - 0.1, z + 1.1, 0.72, 0.24, 2.15, new THREE.Color().setScalar(0.82 + r.range(-0.06, 0.06)));
  }
  ctx.add('stone', gridGeo(3, 1, (u, v) => [lerp(CANAL.x + CANAL.hw, CANAL.x - CANAL.hw, u), lerp(-1.8, BANK + 0.05, v), CANAL.z1], null, null), null, new THREE.Color(0xd0ccc2));
  // 端头
  for (const side of [-1, 1]) for (const xe of [x0, x1]) ctx.boxB('stone', xe, -1.8, side * (HW + 1.5), 1.0, BANK + 1.9, 3.0, new THREE.Color(0xc0bdb4));
}

// 河埠头：沿岸下到水面的石阶
export function riverSteps(ctx, x, side, dir = 1, deco) {
  const n = 7;
  const c = new THREE.Color(0xc8c5bc);
  for (let i = 0; i < n; i++) {
    const y = BANK - (i + 1) * 0.24;
    ctx.boxB('stone', x + dir * (i * 0.42 + 0.21), -1.0, side * (HW - 0.75), 0.44, y + 1.0, 1.5, c);
  }
  ctx.boxB('stone', x + dir * (n * 0.42 + 0.6), -1.0, side * (HW - 0.75), 1.2, 0.75, 1.5, c);
  if (deco) deco.washers.push({ x: x + dir * (n * 0.42 + 0.5), z: side * (HW - 0.6), y: -0.25, face: side > 0 ? Math.PI : 0 });
}

// ---------------- 街巷铺装 ----------------
export function paveRect(ctx, xa, xb, za, zb, y = BANK + 0.02, mat = 'paving', color) {
  const n = Math.max(1, Math.round((xb - xa) / 4));
  const m = Math.max(1, Math.round((zb - za) / 6));
  ctx.add(mat, gridGeo(n, m, (u, v) => [lerp(xa, xb, u), y, lerp(za, zb, v)], null, true), null, color);
}
// 路缘条石
export function curb(ctx, xa, xb, z, color = 0xa9a79f) {
  ctx.boxB('stone', (xa + xb) / 2, BANK - 0.05, z, xb - xa, 0.14, 0.28, color);
}

// ---------------- 田畴 ----------------
export function fields(ctx, areas, rng) {
  const mats = [['rape', 5], ['wheat', 3], ['paddy', 2]];
  for (const A of areas) {
    let x = A.x0;
    while (x < A.x1 - 6) {
      const w = rng.range(14, 26);
      let zz = A.z0;
      while (zz < A.z1 - 5) {
        const d = rng.range(9, 18);
        const xa = x + 0.8, xb = Math.min(A.x1, x + w) - 0.8, za = zz + 0.8, zb = Math.min(A.z1, zz + d) - 0.8;
        if (xb - xa > 4 && zb - za > 3 && (!A.skip || !A.skip(x + w / 2, zz + d / 2))) {
          const mat = rng.weighted(mats);
          const tint = new THREE.Color().setHSL(0, 0, 0.85 + rng.range(0, 0.2));
          const nu = Math.max(2, Math.round((xb - xa) / 4)), nv = Math.max(2, Math.round((zb - za) / 4));
          ctx.add(mat, gridGeo(nu, nv, (u, v) => {
            const X = lerp(xa, xb, u), Z = lerp(za, zb, v);
            return [X, terrainHeight(X, Z) + (mat === 'paddy' ? 0.03 : 0.08), Z];
          }, null, true), null, tint);
        }
        zz += d;
      }
      x += w;
    }
  }
}

// ---------------- 远山（水墨层叠） ----------------
export function buildMountains() {
  const group = new THREE.Group();
  const layers = [
    { r: 820, amp: 120, base: 30, col: 0x5d7468, fade: 0.35, seed: 1, arc: [0, Math.PI * 2] },
    { r: 1150, amp: 200, base: 60, col: 0x6f8580, fade: 0.52, seed: 2, arc: [0, Math.PI * 2] },
    { r: 1600, amp: 320, base: 90, col: 0x8398a0, fade: 0.68, seed: 3, arc: [0, Math.PI * 2] },
    { r: 2300, amp: 480, base: 120, col: 0x9aaab4, fade: 0.8, seed: 4, arc: [0, Math.PI * 2] },
  ];
  const mats = [];
  for (const L of layers) {
    const n = 360;
    const pos = [], hv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(L.arc[0], L.arc[1], i / n);
      const t = a / (Math.PI * 2);
      // 峰形：多频噪声 + 尖峰
      const f1 = fbm(t * 9 + L.seed * 13, L.seed, 5);
      const f2 = Math.pow(fbm(t * 23 + L.seed * 7, 3 + L.seed, 3), 2.2);
      let h = L.base + L.amp * (f1 * 0.9 + f2 * 0.8);
      // 河谷方向降低（沿河东西向留出远景）
      const along = Math.abs(Math.cos(a));
      h *= 1 - 0.45 * smoothstep(0.85, 1.0, along);
      const x = Math.cos(a) * L.r, z = Math.sin(a) * L.r;
      pos.push(x, -20, z, x, h, z);
      hv.push(0, 1, 0, 1);
      if (i < n) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // aH: 0 底 1 顶（实际高度用于渐变）
    const hh = [];
    for (let i = 0; i < pos.length / 3; i++) hh.push(pos[i * 3 + 1] / (L.base + L.amp * 1.4));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(L.col) },
        uHaze: { value: new THREE.Color(0xdfe6ea) },
        uFade: { value: L.fade },
        uNight: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aH;
        varying float vH;
        varying vec3 vW;
        void main(){
          vH = aH;
          vec4 w = modelMatrix * vec4(position,1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform vec3 uHaze; uniform float uFade; uniform float uNight;
        varying float vH; varying vec3 vW;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
        void main(){
          // 墨色由峰顶向山脚晕开，山脚没入云雾
          float n = vn(vW.xz*0.01 + vW.y*0.02) * 0.5 + vn(vW.xz*0.04)*0.25;
          float ink = smoothstep(0.0, 0.9, vH) * 0.7 + n * 0.3;
          vec3 c = mix(uHaze, uColor, clamp(ink, 0.0, 1.0));
          float mist = 1.0 - smoothstep(0.02, 0.45, vH);
          c = mix(c, uHaze, mist * 0.95);
          c = mix(c, uHaze, uFade * 0.55);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
      depthWrite: true,
      fog: false,
    });
    mats.push(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    group.add(mesh);
  }
  group.userData.mats = mats;
  group.userData.layers = layers;
  return group;
}

export { clamp, rzd, T, V3 };
