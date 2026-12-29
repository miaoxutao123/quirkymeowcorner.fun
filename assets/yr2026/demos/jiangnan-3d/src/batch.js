// 静态几何合批：按材质+空间分块合并，并施加河道弯曲变换
import * as THREE from 'three';
import { rz, rzd } from './world.js';

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();
const WHITE = new THREE.Color(1, 1, 1);
const _c = new THREE.Color();

export function toColor(c) {
  if (c === undefined || c === null) return WHITE;
  if (c.isColor) return c;
  return new THREE.Color(c);
}

export class Batch {
  constructor({ chunk = 64, warp = true } = {}) {
    this.parts = new Map();
    this.chunk = chunk;
    this.warp = warp;
    this.triangles = 0;
  }
  add(mat, geo, matrix, color, opt) {
    let list = this.parts.get(mat);
    if (!list) this.parts.set(mat, (list = []));
    list.push({ geo, m: matrix.clone(), c: toColor(color), o: opt });
  }
  // 不分块：按材质合并为局部几何（用于实例化的船、动画部件）
  mergeAll(registry) {
    const out = [];
    for (const [key, parts] of this.parts) {
      const reg = registry[key];
      if (!reg) continue;
      out.push({ key, material: reg.material, geometry: mergeParts(parts, reg.world, reg.scale || 1, this.warp) });
    }
    this.parts.clear();
    return out;
  }
  // registry: { key: { material, world: bool, scale: number, shadow: bool } }
  build(registry, { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    for (const [key, parts] of this.parts) {
      const reg = registry[key];
      if (!reg) {
        console.warn('未知材质', key);
        continue;
      }
      const chunks = new Map();
      for (const p of parts) {
        const cx = Math.floor(p.m.elements[12] / this.chunk);
        const cz = Math.floor(p.m.elements[14] / this.chunk);
        const k = cx * 1000 + cz;
        if (!chunks.has(k)) chunks.set(k, []);
        chunks.get(k).push(p);
      }
      for (const list of chunks.values()) {
        // 单块顶点数过大时再拆分
        let cur = [], cnt = 0;
        const flush = () => {
          if (!cur.length) return;
          const g = mergeParts(cur, reg.world, reg.scale || 1, this.warp);
          this.triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
          const mesh = new THREE.Mesh(g, reg.material);
          mesh.castShadow = castShadow && reg.shadow !== false;
          mesh.receiveShadow = receiveShadow;
          mesh.matrixAutoUpdate = false;
          mesh.updateMatrix();
          group.add(mesh);
          cur = [];
          cnt = 0;
        };
        for (const p of list) {
          cur.push(p);
          cnt += p.geo.attributes.position.count;
          if (cnt > 400000) flush();
        }
        flush();
      }
    }
    this.parts.clear();
    return group;
  }
}

export function mergeParts(parts, worldUV, scale, warp) {
  let nv = 0, ni = 0;
  for (const p of parts) {
    const g = p.geo;
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  const inv = 1 / scale;
  for (const p of parts) {
    const g = p.geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    const e = p.m;
    _m3.getNormalMatrix(e);
    const flip = e.determinant() < 0;
    const rep = p.o && p.o.uvRepeat, off = p.o && p.o.uvOffset;
    const pw = p.o && p.o.worldUV !== undefined ? p.o.worldUV : worldUV;
    const pscale = p.o && p.o.uvScale ? 1 / p.o.uvScale : inv;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(e);
      if (N) _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
      else _n.set(0, 1, 0);
      let u, w;
      if (pw) {
        const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
        if (ay >= ax && ay >= az) {
          u = _v.x;
          w = _v.z;
        } else if (ax >= az) {
          u = _v.z;
          w = _v.y;
        } else {
          u = _v.x;
          w = _v.y;
        }
        u *= pscale;
        w *= pscale;
      } else if (U) {
        u = U.getX(i);
        w = U.getY(i);
        if (rep) {
          u *= rep[0];
          w *= rep[1];
        }
        if (off) {
          u += off[0];
          w += off[1];
        }
      } else {
        u = 0;
        w = 0;
      }
      if (warp) {
        const d = rzd(_v.x);
        _v.z += rz(_v.x);
        _n.x -= d * _n.z;
        _n.normalize();
      }
      const o3 = (vo + i) * 3;
      pos[o3] = _v.x;
      pos[o3 + 1] = _v.y;
      pos[o3 + 2] = _v.z;
      nor[o3] = _n.x;
      nor[o3 + 1] = _n.y;
      nor[o3 + 2] = _n.z;
      uv[(vo + i) * 2] = u;
      uv[(vo + i) * 2 + 1] = w;
      if (C) {
        _c.fromBufferAttribute(C, i).multiply(p.c);
        col[o3] = _c.r;
        col[o3 + 1] = _c.g;
        col[o3 + 2] = _c.b;
      } else {
        col[o3] = p.c.r;
        col[o3 + 1] = p.c.g;
        col[o3 + 2] = p.c.b;
      }
    }
    if (g.index) {
      const I = g.index.array;
      for (let i = 0; i < I.length; i += 3) {
        if (flip) {
          idx[io++] = I[i] + vo;
          idx[io++] = I[i + 2] + vo;
          idx[io++] = I[i + 1] + vo;
        } else {
          idx[io++] = I[i] + vo;
          idx[io++] = I[i + 1] + vo;
          idx[io++] = I[i + 2] + vo;
        }
      }
    } else {
      for (let i = 0; i < P.count; i += 3) {
        if (flip) {
          idx[io++] = vo + i;
          idx[io++] = vo + i + 2;
          idx[io++] = vo + i + 1;
        } else {
          idx[io++] = vo + i;
          idx[io++] = vo + i + 1;
          idx[io++] = vo + i + 2;
        }
      }
    }
    vo += P.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// ---------------- 基本几何缓存 ----------------
const cache = new Map();
function cached(key, fn) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = fn()));
  return g;
}
export const G = {
  box: () => cached('box', () => new THREE.BoxGeometry(1, 1, 1)),
  // 底面在 y=0 的单位圆柱
  cyl: (seg = 8, top = 1) =>
    cached('cyl' + seg + '_' + top, () => new THREE.CylinderGeometry(top, 1, 1, seg, 1).translate(0, 0.5, 0)),
  cylOpen: (seg = 8, top = 1) =>
    cached('cylo' + seg + '_' + top, () => new THREE.CylinderGeometry(top, 1, 1, seg, 1, true).translate(0, 0.5, 0)),
  sphere: (w = 8, h = 6) => cached('sph' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h)),
  plane: () => cached('plane', () => new THREE.PlaneGeometry(1, 1)),
  cone: (seg = 8) => cached('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg, 1).translate(0, 0.5, 0)),
  ico: (d = 1) => cached('ico' + d, () => new THREE.IcosahedronGeometry(1, d)),
};

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
export function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rzz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rzz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3();
const _xa = new THREE.Vector3(), _ya = new THREE.Vector3();

// 建造上下文：局部坐标系 + 常用构件
export class Ctx {
  constructor(batch, matrix = new THREE.Matrix4()) {
    this.b = batch;
    this.m = matrix;
  }
  child(x = 0, y = 0, z = 0, ry = 0, rx = 0, rzz = 0) {
    return new Ctx(this.b, this.m.clone().multiply(T(x, y, z, ry, rx, rzz)));
  }
  childM(m) {
    return new Ctx(this.b, this.m.clone().multiply(m));
  }
  add(mat, geo, local, color, opt) {
    this.b.add(mat, geo, local ? this.m.clone().multiply(local) : this.m, color, opt);
  }
  // 中心定位的盒子
  box(mat, x, y, z, w, h, d, color, opt = {}) {
    this.add(mat, G.box(), T(x, y, z, opt.ry || 0, opt.rx || 0, opt.rz || 0, w, h, d), color, opt);
  }
  // 底面定位的盒子
  boxB(mat, x, y0, z, w, h, d, color, opt = {}) {
    this.box(mat, x, y0 + h / 2, z, w, h, d, color, opt);
  }
  cyl(mat, x, y0, z, r, h, seg = 8, color, opt = {}) {
    const g = opt.open ? G.cylOpen(seg, opt.top ?? 1) : G.cyl(seg, opt.top ?? 1);
    this.add(mat, g, T(x, y0, z, opt.ry || 0, opt.rx || 0, opt.rz || 0, r, h, opt.rz2 ?? r), color, opt);
  }
  sphere(mat, x, y, z, rx, ry, rzz, color, opt = {}) {
    this.add(mat, opt.geo || G.sphere(opt.w || 8, opt.h || 6), T(x, y, z, opt.rot || 0, 0, 0, rx, ry, rzz), color, opt);
  }
  // 竖直平面（默认朝 +z）
  plane(mat, x, y, z, w, h, ry = 0, color, opt = {}) {
    this.add(mat, G.plane(), T(x, y, z, ry, opt.rx || 0, 0, w, h, 1), color, opt);
  }
  // 两点间的方梁
  beam(mat, a, b, w, h, color, opt = {}) {
    _a.copy(a);
    _b.copy(b);
    _d.subVectors(_b, _a);
    const L = _d.length();
    if (L < 1e-5) return;
    _d.divideScalar(L);
    _up.set(0, 1, 0);
    if (Math.abs(_d.y) > 0.98) _up.set(1, 0, 0);
    _xa.crossVectors(_up, _d).normalize();
    _ya.crossVectors(_d, _xa).normalize();
    const m = new THREE.Matrix4().makeBasis(_xa, _ya, _d);
    m.scale(_s.set(w, h, L));
    m.setPosition(_p.addVectors(_a, _b).multiplyScalar(0.5));
    this.add(mat, opt.geo || G.box(), m, color, opt);
  }
  // 两点间圆杆
  rod(mat, a, b, r, color, seg = 6) {
    _a.copy(a);
    _b.copy(b);
    _d.subVectors(_b, _a);
    const L = _d.length();
    if (L < 1e-5) return;
    _d.divideScalar(L);
    _up.set(1, 0, 0);
    if (Math.abs(_d.x) > 0.95) _up.set(0, 0, 1);
    _xa.crossVectors(_d, _up).normalize();
    const _za = new THREE.Vector3().crossVectors(_xa, _d).normalize();
    const m = new THREE.Matrix4().makeBasis(_xa, _d, _za);
    m.scale(_s.set(r, L, r));
    m.setPosition(_a);
    this.add(mat, G.cyl(seg), m, color);
  }
}

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
