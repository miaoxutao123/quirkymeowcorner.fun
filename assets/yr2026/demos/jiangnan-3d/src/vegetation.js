// 植物：垂柳（随风摆动的柳丝）、桃花、香樟、松、竹、芦苇、荷叶 —— 全部实例化渲染
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, lerp } from './util.js';
import { terrainHeight, rz, rzd, HW, CANAL, TOWN_X1 } from './world.js';

const swayUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
export function setVegetationTime(t, wind) {
  swayUniforms.uTime.value = t;
  swayUniforms.uWind.value = wind;
}

// 给材质注入风动（aSway: 0 固定端，1 自由端；aAmp: 振幅）
function addSway(mat, amp = 0.3, freq = 1.3) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = swayUniforms.uTime;
    sh.uniforms.uWind = swayUniforms.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSway;
        uniform float uTime; uniform float uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(0.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix[3].xyz;
          #endif
          float ph = ip.x * 0.37 + ip.z * 0.23;
          float s = aSway * aSway;
          float w = uWind;
          transformed.x += (sin(uTime * ${freq.toFixed(2)} + ph + position.y * 0.4) * 0.6 + sin(uTime * ${(freq * 2.3).toFixed(2)} + ph * 1.7) * 0.25 + 0.35) * s * ${amp.toFixed(3)} * w;
          transformed.z += cos(uTime * ${(freq * 0.8).toFixed(2)} + ph * 1.3 + position.x) * s * ${(amp * 0.6).toFixed(3)} * w;
        }`);
  };
  mat.customProgramCacheKey = () => 'sway' + amp + '_' + freq;
  return mat;
}

// ---------- 几何构造 ----------
function tube(points, r0, r1, radial = 6, swayFn) {
  const pos = [], nor = [], uv = [], sway = [], idx = [];
  const n = points.length;
  const tmp = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const t = i / (n - 1);
    const r = lerp(r0, r1, t);
    if (i < n - 1) T.subVectors(points[i + 1], p).normalize();
    tmp.set(0, 1, 0);
    if (Math.abs(T.y) > 0.9) tmp.set(1, 0, 0);
    N.crossVectors(T, tmp).normalize();
    B.crossVectors(T, N).normalize();
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const nx = N.x * Math.cos(a) + B.x * Math.sin(a), ny = N.y * Math.cos(a) + B.y * Math.sin(a), nz = N.z * Math.cos(a) + B.z * Math.sin(a);
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      nor.push(nx, ny, nz);
      uv.push(k / radial, t * 3);
      sway.push(swayFn ? swayFn(t, p) : 0);
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < radial; k++) {
      const a = i * (radial + 1) + k, b = a + 1, c = a + radial + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
  g.setIndex(idx);
  return g;
}

// 叶片卡片簇：法线指向树冠中心外侧，获得柔和体积光照
function cardCluster(center, radius, count, size, rng, canopyCenter, swayBase = 0.3) {
  const geos = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.PlaneGeometry(size * rng.range(0.8, 1.2), size * rng.range(0.8, 1.2));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(0, Math.PI), rng.range(0, Math.PI * 2), rng.range(0, Math.PI)));
    g.applyQuaternion(q);
    const off = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.6, 1), rng.range(-1, 1)).normalize().multiplyScalar(radius * Math.sqrt(rng.next()));
    g.translate(center.x + off.x, center.y + off.y, center.z + off.z);
    const p = g.attributes.position;
    const nrm = g.attributes.normal;
    const sw = [];
    for (let k = 0; k < p.count; k++) {
      const v = new THREE.Vector3(p.getX(k) - canopyCenter.x, (p.getY(k) - canopyCenter.y) * 1.3 + 0.5, p.getZ(k) - canopyCenter.z).normalize();
      nrm.setXYZ(k, v.x, v.y, v.z);
      sw.push(swayBase + 0.2 * rng.next());
    }
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1));
    geos.push(g);
  }
  return mergeGeometries(geos);
}

function withSway(g, v = 0) {
  if (!g.attributes.aSway) g.setAttribute('aSway', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
  return g;
}

// 垂柳
function willowGeo(rng) {
  const trunkPts = [];
  const lean = rng.range(0.35, 0.8); // 统一沿 +x 倾斜，实例化时再旋转朝向水面
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    trunkPts.push(new THREE.Vector3(lean * t * t * 1.5 + Math.sin(t * 3) * 0.15, t * 4.2, Math.sin(t * 2 + 1) * 0.2));
  }
  const parts = [tube(trunkPts, 0.32, 0.16, 7)];
  const top = trunkPts[6];
  const tips = [];
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const len = rng.range(2.2, 3.2);
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      pts.push(new THREE.Vector3(top.x + Math.cos(a) * len * t, top.y - 0.6 + Math.sin(t * Math.PI * 0.8) * 1.6 + t * 0.6, top.z + Math.sin(a) * len * t));
    }
    parts.push(tube(pts, 0.13, 0.04, 5));
    tips.push(...pts.slice(1));
  }
  const trunk = mergeGeometries(parts.map((g) => withSway(g, 0)));
  // 柳丝
  const strands = [];
  const center = new THREE.Vector3(top.x, top.y, top.z);
  for (let s = 0; s < 90; s++) {
    const base = tips[Math.floor(rng.next() * tips.length)].clone().add(new THREE.Vector3(rng.range(-0.8, 0.8), rng.range(-0.2, 0.5), rng.range(-0.8, 0.8)));
    const len = rng.range(2.6, 4.6);
    const out = new THREE.Vector3(base.x - center.x, 0, base.z - center.z).normalize();
    const w = rng.range(0.28, 0.42);
    const segs = 5;
    const pos = [], uv = [], sway = [], nrm = [];
    const side = new THREE.Vector3(-out.z, 0, out.x);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = base.y - t * len;
      const bulge = Math.sin(t * Math.PI * 0.6) * 0.35;
      const cx = base.x + out.x * bulge, cz = base.z + out.z * bulge;
      pos.push(cx - side.x * w / 2, y, cz - side.z * w / 2, cx + side.x * w / 2, y, cz + side.z * w / 2);
      uv.push(0, 1 - t, 1, 1 - t);
      sway.push(t + 0.15, t + 0.15);
      const n = new THREE.Vector3(out.x, 0.35, out.z).normalize();
      nrm.push(n.x, n.y, n.z, n.x, n.y, n.z);
    }
    const idx = [];
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
    g.setIndex(idx);
    strands.push(g);
  }
  const cap = cardCluster(new THREE.Vector3(top.x, top.y + 0.6, top.z), 2.0, 16, 2.0, rng, center, 0.1);
  return { trunk, leaves: mergeGeometries(strands), cap };
}

function broadleafGeo(rng, kind) {
  const h = kind === 'peach' ? 2.2 : 4.5;
  const trunkPts = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    trunkPts.push(new THREE.Vector3(Math.sin(t * 2.5) * 0.2, t * h, Math.cos(t * 2) * 0.15 - 0.15));
  }
  const parts = [tube(trunkPts, kind === 'peach' ? 0.16 : 0.42, kind === 'peach' ? 0.09 : 0.25, 7)];
  const top = trunkPts[5];
  const clusters = [];
  const nb = kind === 'peach' ? 5 : 6;
  const spread = kind === 'peach' ? 1.8 : 3.4;
  const lift = kind === 'peach' ? 1.4 : 2.8;
  for (let b = 0; b < nb; b++) {
    const a = (b / nb) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const end = new THREE.Vector3(top.x + Math.cos(a) * spread * rng.range(0.7, 1), top.y + lift * rng.range(0.6, 1.1), top.z + Math.sin(a) * spread * rng.range(0.7, 1));
    const mid = top.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.3, 0));
    parts.push(tube([top.clone(), mid, end], kind === 'peach' ? 0.08 : 0.2, 0.04, 5));
    clusters.push(end);
  }
  clusters.push(new THREE.Vector3(top.x, top.y + lift * 1.3, top.z));
  const trunk = mergeGeometries(parts.map((g) => withSway(g, 0)));
  const cc = new THREE.Vector3(top.x, top.y + lift * 0.7, top.z);
  const cards = clusters.map((c) => cardCluster(c, kind === 'peach' ? 1.1 : 2.2, kind === 'peach' ? 9 : 12, kind === 'peach' ? 1.4 : 2.4, rng, cc, 0.15));
  return { trunk, leaves: mergeGeometries(cards) };
}

function pineGeo(rng) {
  const h = 7;
  const trunkPts = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    trunkPts.push(new THREE.Vector3(Math.sin(t * 3) * 0.3, t * h, 0));
  }
  const trunk = withSway(tube(trunkPts, 0.3, 0.1, 6), 0);
  const cards = [];
  for (let l = 0; l < 5; l++) {
    const y = h * (0.45 + l * 0.12);
    const r = 2.4 * (1 - l * 0.17);
    const p = trunkPts[Math.min(5, Math.round((y / h) * 5))];
    for (let k = 0; k < 3; k++) {
      const a = rng.range(0, Math.PI * 2);
      const c = new THREE.Vector3(p.x + Math.cos(a) * r * 0.5, y, p.z + Math.sin(a) * r * 0.5);
      const g = cardCluster(c, r * 0.6, 5, 1.8, rng, new THREE.Vector3(p.x, y - 1, p.z), 0.08);
      g.scale(1, 0.55, 1);
      g.translate(0, y * 0.45, 0);
      cards.push(g);
    }
  }
  return { trunk, leaves: mergeGeometries(cards) };
}

function bambooGeo(rng) {
  const stalks = [];
  const tops = [];
  for (let i = 0; i < 9; i++) {
    const bx = rng.range(-0.8, 0.8), bz = rng.range(-0.8, 0.8);
    const h = rng.range(6, 9);
    const lean = new THREE.Vector3(bx, 0, bz).normalize().multiplyScalar(rng.range(0.4, 1.4));
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      pts.push(new THREE.Vector3(bx + lean.x * t * t, t * h, bz + lean.z * t * t));
    }
    stalks.push(tube(pts, 0.06, 0.035, 5, (t) => t * 0.6));
    tops.push(pts[3], pts[4], pts[5]);
  }
  const trunk = mergeGeometries(stalks);
  const cc = new THREE.Vector3(0, 6, 0);
  const cards = tops.map((p) => cardCluster(p, 0.9, 3, 1.3, rng, cc, 0.5));
  return { trunk, leaves: mergeGeometries(cards) };
}

// 芦苇丛
function reedGeo(rng) {
  const pos = [], nrm = [], sway = [], uv = [], col = [];
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0, 0.7);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = rng.range(1.2, 2.3);
    const w = 0.04;
    const tx = x + rng.range(-0.3, 0.3), tz = z + rng.range(-0.3, 0.3);
    pos.push(x - w, 0, z, x + w, 0, z, tx, h, tz);
    for (let k = 0; k < 3; k++) nrm.push(0, 0.5, 1);
    sway.push(0, 0, 1);
    uv.push(0, 0, 1, 0, 0.5, 1);
    const g = rng.range(0.8, 1.1);
    col.push(0.45 * g, 0.55 * g, 0.28 * g, 0.45 * g, 0.55 * g, 0.28 * g, 0.75 * g, 0.72 * g, 0.5 * g);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// 荷叶
function lotusGeo() {
  const g = new THREE.CircleGeometry(0.5, 12, 0.3, Math.PI * 2 - 0.3);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    p.setY(i, r * r * 0.15);
  }
  g.computeVertexNormals();
  return withSway(g, 0);
}

// ---------- 主函数 ----------
export function buildVegetation(scene, trees, tex, quality) {
  const rng = new RNG(4242);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, map: tex.wood, roughness: 0.95 });
  const mk = (map, amp, freq, extra = {}) =>
    addSway(new THREE.MeshStandardMaterial({ map, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85, ...extra }), amp, freq);
  const mats = {
    willow: mk(tex.willow, 0.55, 1.1, { color: 0xd8f0a8 }),
    willowCap: mk(tex.leaf, 0.12, 1.2, { color: 0xc8e890 }),
    leaf: mk(tex.leaf, 0.12, 1.3),
    leafDark: mk(tex.leafDark, 0.08, 1.1, { color: 0x9ab08a }),
    blossom: mk(tex.blossom, 0.12, 1.5, { color: 0xffffff }),
    bamboo: mk(tex.leaf, 0.3, 1.6, { color: 0xb8e090 }),
    bambooStalk: addSway(new THREE.MeshStandardMaterial({ color: 0x7a9a4a, roughness: 0.6 }), 0.35, 1.6),
    reed: addSway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0.25, 1.9),
    lotus: new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 0.6, side: THREE.DoubleSide }),
  };
  const depthMat = (map) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
  const variants = {
    willow: [willowGeo(rng), willowGeo(rng), willowGeo(rng)],
    peach: [broadleafGeo(rng, 'peach'), broadleafGeo(rng, 'peach')],
    camphor: [broadleafGeo(rng, 'camphor'), broadleafGeo(rng, 'camphor')],
    pine: [pineGeo(rng), pineGeo(rng)],
    bamboo: [bambooGeo(rng), bambooGeo(rng)],
  };
  const leafMat = { willow: mats.willow, peach: mats.blossom, camphor: mats.leaf, pine: mats.leafDark, bamboo: mats.bamboo };
  const trunkMat = { willow: barkMat, peach: barkMat, camphor: barkMat, pine: barkMat, bamboo: mats.bambooStalk };
  const leafTex = { willow: tex.willow, peach: tex.blossom, camphor: tex.leaf, pine: tex.leafDark, bamboo: tex.leaf };

  // 分组
  const buckets = new Map();
  for (const t of trees) {
    const vs = variants[t.type];
    if (!vs) continue;
    const vi = Math.floor(rng.next() * vs.length);
    const key = t.type + vi;
    if (!buckets.has(key)) buckets.set(key, { type: t.type, v: vs[vi], list: [] });
    buckets.get(key).list.push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const group = new THREE.Group();
  const col = new THREE.Color();
  for (const b of buckets.values()) {
    const n = b.list.length;
    const meshes = [];
    const tm = new THREE.InstancedMesh(b.v.trunk, trunkMat[b.type], n);
    const lm = new THREE.InstancedMesh(b.v.leaves, leafMat[b.type], n);
    lm.customDepthMaterial = depthMat(leafTex[b.type]);
    meshes.push(tm, lm);
    let cm = null;
    if (b.v.cap) {
      cm = new THREE.InstancedMesh(b.v.cap, mats.willowCap, n);
      cm.customDepthMaterial = depthMat(tex.leaf);
      meshes.push(cm);
    }
    b.list.forEach((t, i) => {
      const y = t.y !== undefined ? t.y : terrainHeight(t.x, t.z);
      p.set(t.x, y - 0.1, t.z + rz(t.x));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot !== undefined ? t.rot + rng.range(-0.35, 0.35) : rng.range(0, Math.PI * 2));
      const sc = t.s || 1;
      s.set(sc, sc * rng.range(0.9, 1.1), sc);
      m.compose(p, q, s);
      tm.setMatrixAt(i, m);
      lm.setMatrixAt(i, m);
      if (cm) cm.setMatrixAt(i, m);
      col.setHSL(0, 0, 1);
      if (b.type === 'peach') col.setRGB(1, rng.range(0.85, 1), rng.range(0.9, 1));
      else col.setHSL(rng.range(-0.02, 0.03) + 0.0, 0.0, rng.range(0.82, 1.05));
      lm.setColorAt(i, col);
    });
    for (const mm of meshes) {
      mm.castShadow = quality !== 'low';
      mm.receiveShadow = true;
      mm.instanceMatrix.needsUpdate = true;
      mm.computeBoundingSphere();
      group.add(mm);
    }
  }

  // 芦苇与荷叶：郊野自然岸
  const reedList = [];
  for (let x = TOWN_X1 + 8; x < 420; x += rng.range(2, 6)) for (const sd of [-1, 1]) if (rng.chance(0.6)) reedList.push([x, sd * (HW + rng.range(1.0, 3.2))]);
  for (let x = -600; x < -335; x += rng.range(2, 6)) for (const sd of [-1, 1]) if (rng.chance(0.6)) reedList.push([x, sd * (HW + rng.range(1.0, 3.2))]);
  const reed = new THREE.InstancedMesh(reedGeo(rng), mats.reed, reedList.length);
  reedList.forEach(([x, z], i) => {
    p.set(x, terrainHeight(x, z) - 0.2, z + rz(x));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.range(0, 6.28));
    const sc = rng.range(0.8, 1.3);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    reed.setMatrixAt(i, m);
  });
  reed.computeBoundingSphere();
  group.add(reed);

  const pads = [];
  const padCluster = (cx, cz, n, r) => {
    for (let i = 0; i < n; i++) pads.push([cx + rng.range(-r, r), cz + rng.range(-r * 0.5, r * 0.5)]);
  };
  for (let x = TOWN_X1 + 20; x < 400; x += rng.range(15, 35)) padCluster(x, (rng.chance(0.5) ? -1 : 1) * (HW - 0.5 + rng.range(0, 2)), rng.int(8, 20), 3);
  padCluster(CANAL.x, CANAL.z1 - 6, 30, 3.5);
  const lotus = new THREE.InstancedMesh(lotusGeo(), mats.lotus, pads.length);
  pads.forEach(([x, z], i) => {
    p.set(x, 0.04, z + rz(x));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.range(0, 6.28));
    const sc = rng.range(0.6, 1.4);
    s.set(sc, 1, sc);
    m.compose(p, q, s);
    lotus.setMatrixAt(i, m);
    col.setHSL(0.25 + rng.range(-0.03, 0.03), 0.5, rng.range(0.3, 0.45));
    lotus.setColorAt(i, col);
  });
  lotus.computeBoundingSphere();
  group.add(lotus);
  return group;
}

export { rzd };
