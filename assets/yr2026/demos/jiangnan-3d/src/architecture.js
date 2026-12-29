// 建筑构件：曲面屋顶、翘角、马头墙、民居、店铺、酒楼、水阁、殿堂、城楼、宝塔、亭
import * as THREE from 'three';
import { G, T, V3 } from './batch.js';
import { RNG, lerp } from './util.js';

// ---------------- 几何工具 ----------------
export function gridGeo(nuIn, nv, fn, uvfn, up = true) {
  // nuIn 可以是段数，也可以是 [0,1] 内升序的 u 采样数组（用于与瓦垄对齐的精细采样）
  const us = Array.isArray(nuIn) ? nuIn : null;
  const nu = us ? us.length - 1 : nuIn;
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const uv = new Float32Array((nu + 1) * (nv + 1) * 2);
  const idx = [];
  let k = 0;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = us ? us[i] : i / nu, v = j / nv;
      const q = fn(u, v);
      pos[k * 3] = q[0];
      pos[k * 3 + 1] = q[1];
      pos[k * 3 + 2] = q[2];
      const t = uvfn ? uvfn(u, v, q) : [u, v];
      uv[k * 2] = t[0];
      uv[k * 2 + 1] = t[1];
      k++;
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (up !== null) {
    const n = g.attributes.normal;
    let sy = 0;
    for (let i = 0; i < n.count; i++) sy += n.getY(i);
    if ((sy < 0) === up) {
      const I = g.index.array;
      for (let i = 0; i < I.length; i += 3) {
        const t = I[i + 1];
        I[i + 1] = I[i + 2];
        I[i + 2] = t;
      }
      g.index.needsUpdate = true;
      g.computeVertexNormals();
    }
  }
  return g;
}

// 在 (z,y) 平面定义形状，沿 x 挤出（厚度居中）
export function extrudeZY(points, depth, holes = []) {
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
  g.rotateY(-Math.PI / 2);
  g.translate(depth / 2, 0, 0);
  return g;
}

// 三棱柱（截面三角，底宽1高1，沿 z 长1）
let _prism = null;
export function prismGeo() {
  if (_prism) return _prism;
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  _prism = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  _prism.translate(0, 0, -0.5);
  return _prism;
}

let _torus = null;
function torusHalf() {
  if (!_torus) _torus = new THREE.TorusGeometry(0.32, 0.09, 5, 8, Math.PI * 1.3);
  return _torus;
}

// ---------------- 精细度（极致画质：真实几何瓦垄、椽头、瓦当） ----------------
let DETAIL = 0;
export function setDetail(d) {
  DETAIL = d;
}
const TP = 0.25; // 瓦垄间距（与瓦面贴图的列宽一致）
function tileBump(c) {
  const t = (((c / TP) % 1) + 1) % 1;
  return t < 0.3 ? Math.sin((Math.PI * t) / 0.3) * 0.065 : -Math.sin((Math.PI * (t - 0.3)) / 0.7) * 0.012;
}
// 沿檐口坐标 c0→c1，生成与瓦垄对齐的 u 采样
function alignedUs(c0, c1) {
  const lo = Math.min(c0, c1), hi = Math.max(c0, c1);
  const offs = [0, 0.019, 0.0375, 0.056, 0.075, 0.16];
  const cs = [lo, hi];
  for (let k = Math.floor(lo / TP); k * TP <= hi; k++)
    for (const o of offs) {
      const c = k * TP + o;
      if (c > lo + 0.004 && c < hi - 0.004) cs.push(c);
    }
  return cs.map((c) => (c - c0) / (c1 - c0)).sort((a, b) => a - b);
}
// 檐口的瓦当与椽头：pts 为沿檐的位置函数 at(c) -> [x,y,z]，out 为向外方向（'z+','z-','x+','x-'）
function eaveDetails(c, c0, c1, at, out, thick) {
  const lo = Math.min(c0, c1) + 0.5, hi = Math.max(c0, c1) - 0.5;
  const rot = { 'z+': [0, Math.PI / 2], 'z-': [Math.PI, Math.PI / 2], 'x+': [Math.PI / 2, Math.PI / 2], 'x-': [-Math.PI / 2, Math.PI / 2] }[out];
  const dir = { 'z+': [0, 1], 'z-': [0, -1], 'x+': [1, 0], 'x-': [-1, 0] }[out];
  for (let k = Math.ceil(lo / TP); k * TP < hi; k++) {
    const cc = k * TP + 0.0375;
    const q = at(cc);
    // 瓦当（圆形勾头）
    c.cyl('ridge', q[0] - dir[0] * 0.03, q[1] + 0.01, q[2] - dir[1] * 0.03, 0.058, 0.05, 8, C.ridge, { ry: rot[0], rx: rot[1] });
    // 椽头
    if (k % 2 === 0) c.cyl('woodDark', q[0] - dir[0] * 0.4, q[1] - thick - 0.06, q[2] - dir[1] * 0.4, 0.05, 0.38, 6, null, { ry: rot[0], rx: rot[1] });
  }
}

const C = {
  ridge: new THREE.Color(0x3a3d42),
  wall: new THREE.Color(0xf2efe8),
  stone: new THREE.Color(0xb8b6ae),
  woodDark: new THREE.Color(0x6a4a38),
};

// ---------------- 庑殿/歇山式屋顶（四坡，翼角起翘） ----------------
export function hipRoof(ctx, x, y, z, hx, hz, H, o = {}) {
  const { p = 1.7, a = 0.3, lift = 0.8, flare = 0.45, ry = 0, R = 7, N = 12, under = true, ridge = true, vMax = 1, thick = 0.24, mat = 'tile', color, ridgeH = 0.5 } = o;
  if (hz > hx) return hipRoof(ctx, x, y, z, hz, hx, H, { ...o, ry: ry + Math.PI / 2 });
  const c = ctx.child(x, y, z, ry);
  const hzE = Math.min(hx, hz);
  const P = (side, u, v) => {
    const e = v * vMax * hzE;
    const ax = hx - e, az = hz - e;
    const cs = [
      [ax, az],
      [-ax, az],
      [-ax, -az],
      [ax, -az],
    ];
    const p0 = cs[side], p1 = cs[(side + 1) % 4];
    let X = lerp(p0[0], p1[0], u), Z = lerp(p0[1], p1[1], u);
    const vv = v * vMax;
    let Y = H * (a * vv + (1 - a) * Math.pow(vv, p));
    const fx = Math.abs(X) / hx, fz = Math.abs(Z) / hz;
    const cr = Math.pow(fx * fz, 4);
    X += Math.sign(X) * flare * cr;
    Z += Math.sign(Z) * flare * cr;
    Y += lift * cr;
    return [X, Y, Z, e];
  };
  for (let side = 0; side < 4; side++) {
    const long = side % 2 === 0;
    const nu = long ? N : Math.max(4, Math.round((N * hz) / hx));
    const uvf = (u, v, q) => [(long ? q[0] : q[2]) / 2, (q[3] * 1.15 + q[1] * 0.4) / 2.4];
    if (DETAIL && mat === 'tile') {
      // 真实瓦垄：沿檐口坐标对齐采样，并按实际坐标起伏
      const e0 = [[hx, -hx], [hz, -hz], [-hx, hx], [-hz, hz]][side];
      const us = alignedUs(e0[0], e0[1]);
      const fade = (v) => 1 - Math.max(0, (v - 0.9) / 0.1);
      c.add(mat, gridGeo(us, R + 1, (u, v) => { const q = P(side, u, v); q[1] += tileBump(long ? q[0] : q[2]) * fade(v * vMax); return q; }, uvf, true), null, color);
      const outs = ['z+', 'x-', 'z-', 'x+'];
      eaveDetails(c, e0[0], e0[1], (cc) => {
        const u = (cc - e0[0]) / (e0[1] - e0[0]);
        return P(side, u, 0);
      }, outs[side], thick);
    } else c.add(mat, gridGeo(nu, R, (u, v) => P(side, u, v), uvf, true), null, color);
    if (under) {
      c.add('woodDark', gridGeo(nu, Math.max(2, R >> 1), (u, v) => { const q = P(side, u, v); return [q[0], q[1] - thick, q[2]]; }, null, false));
      // 檐口封板
      c.add('woodDark', gridGeo(nu, 1, (u, v) => { const q = P(side, u, 0); return [q[0], q[1] - thick * v, q[2]]; }, null, null));
    }
  }
  if (ridge) {
    // 戗脊 + 翘起的翼角
    for (let k = 0; k < 4; k++) {
      let prev = null;
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const q = P(k, 0, i / steps);
        const cur = V3(q[0], q[1] + 0.12, q[2]);
        if (prev) c.beam('ridge', prev, cur, 0.22, 0.3, C.ridge);
        prev = cur;
      }
      const q0 = P(k, 0, 0);
      const dir = V3(Math.sign(q0[0]), 0, Math.sign(q0[2])).normalize();
      const b = V3(q0[0], q0[1] + 0.12, q0[2]);
      const tip = b.clone().addScaledVector(dir, 0.55).add(V3(0, 0.5 + lift * 0.3, 0));
      c.beam('ridge', b, tip, 0.18, 0.24, C.ridge);
    }
    if (vMax >= 0.999) {
      const rl = hx - hzE;
      if (rl > 0.3) {
        c.box('ridge', 0, H + ridgeH * 0.35, 0, rl * 2 + 0.3, ridgeH, 0.34, C.ridge);
        c.box('ridge', 0, H + ridgeH * 0.72, 0, rl * 2 + 0.4, 0.1, 0.42, C.ridge);
        for (const s of [-1, 1]) {
          // 鸱吻
          c.add('ridge', torusHalf(), T(s * (rl + 0.1), H + ridgeH + 0.25, 0, 0, 0, s > 0 ? -0.4 : Math.PI + 0.4, 1.2, 1.4, 1.2), C.ridge);
          c.box('ridge', s * (rl + 0.05), H + ridgeH * 0.6, 0, 0.3, ridgeH * 1.4, 0.4, C.ridge);
        }
      } else {
        // 宝顶
        c.cyl('ridge', 0, H - 0.1, 0, 0.35, 0.5, 8, C.ridge);
        c.sphere('gold', 0, H + 0.6, 0, 0.28, 0.28, 0.28);
        c.cyl('gold', 0, H + 0.8, 0, 0.06, 0.8, 6);
      }
    }
  }
}

// ---------------- 悬山/硬山式两坡顶 ----------------
export function gableRoof(ctx, x, y, z, hx, hz, H, o = {}) {
  const { p = 1.6, a = 0.35, endLift = 0.3, ry = 0, N = 10, R = 6, under = true, boards = true, horn = true, mat = 'tile', color, ridgeH = 0.36 } = o;
  const c = ctx.child(x, y, z, ry);
  const F = (u, v, s) => {
    const X = lerp(-hx, hx, u);
    const Z = s * hz * (1 - v);
    const Y = H * (a * v + (1 - a) * Math.pow(v, p)) + endLift * Math.pow(Math.abs(2 * u - 1), 6) * (1 - v);
    return [X, Y, Z];
  };
  for (const s of [1, -1]) {
    const uvf = (u, v, q) => [q[0] / 2, (hz * v * 1.15 + q[1] * 0.4) / 2.4];
    if (DETAIL && mat === 'tile') {
      const us = alignedUs(-hx, hx);
      c.add(mat, gridGeo(us, R + 1, (u, v) => { const q = F(u, v, s); q[1] += tileBump(q[0]) * (1 - Math.max(0, (v - 0.9) / 0.1)); return q; }, uvf, true), null, color);
      if (under) eaveDetails(c, -hx, hx, (cc) => F((cc + hx) / (2 * hx), 0, s), s > 0 ? 'z+' : 'z-', 0.2);
    } else c.add(mat, gridGeo(N, R, (u, v) => F(u, v, s), uvf, true), null, color);
    if (under) {
      c.add('woodDark', gridGeo(Math.max(2, N >> 1), 3, (u, v) => { const q = F(u, v, s); return [q[0], q[1] - 0.2, q[2]]; }, null, false));
      c.add('woodDark', gridGeo(N, 1, (u, v) => { const q = F(u, 0, s); return [q[0], q[1] - 0.2 * v, q[2]]; }, null, null));
    }
    if (boards) {
      // 博风板
      for (const e of [0, 1]) {
        let prev = null;
        for (let i = 0; i <= 4; i++) {
          const q = F(e, i / 4, s);
          const cur = V3(q[0] + (e ? 0.02 : -0.02), q[1] - 0.1, q[2]);
          if (prev) c.beam('woodDark', prev, cur, 0.06, 0.34);
          prev = cur;
        }
      }
    }
  }
  // 正脊
  c.box('ridge', 0, H + ridgeH / 2 - 0.05, 0, hx * 2 + 0.1, ridgeH, 0.32, C.ridge);
  c.box('ridge', 0, H + ridgeH - 0.02, 0, hx * 2 + 0.2, 0.08, 0.38, C.ridge);
  if (horn) {
    // 甘蔗脊 / 雌毛脊：脊端上翘
    for (const s of [-1, 1]) {
      const b0 = V3(s * (hx + 0.05), H + ridgeH * 0.6, 0);
      const b1 = V3(s * (hx + 0.35), H + ridgeH * 0.8, 0);
      const b2 = V3(s * (hx + 0.55), H + ridgeH + 0.45, 0);
      c.beam('ridge', b0, b1, 0.26, 0.28, C.ridge);
      c.beam('ridge', b1, b2, 0.2, 0.22, C.ridge);
    }
  }
  return F;
}

// 腰檐 / 披檐：单坡短檐
export function shedEave(ctx, x0, x1, zIn, zOut, yIn, yOut, o = {}) {
  const { lift = 0.18, mat = 'tile', color } = o;
  const geo = gridGeo(
    DETAIL && mat === 'tile' ? alignedUs(x0, x1) : 8,
    DETAIL ? 3 : 2,
    (u, v) => {
      const X = lerp(x0, x1, u);
      const Z = lerp(zIn, zOut, v);
      const Y = lerp(yIn, yOut, Math.pow(v, 0.8)) + lift * Math.pow(Math.abs(2 * u - 1), 5) * v + (DETAIL && mat === 'tile' ? tileBump(X) * 0.8 : 0);
      return [X, Y, Z];
    },
    (u, v, q) => [q[0] / 2, Math.abs(q[2] - zIn) / 2.4],
    true
  );
  ctx.add(mat, geo, null, color);
  ctx.add('woodDark', gridGeo(8, 1, (u, v) => {
    const X = lerp(x0, x1, u);
    const Y = yOut + lift * Math.pow(Math.abs(2 * u - 1), 5);
    return [X, Y - 0.12 * v, zOut];
  }, null, null));
}

// 马头墙（阶梯状封火山墙）
export function horseWall(ctx, xw, hzw, y0, yE, yR, thick = 0.36, color) {
  const lv1 = yE + 0.8, lv2 = yE + 0.8 + (yR - yE) * 0.55, lv3 = yR + 0.75;
  const z1 = hzw * 0.64, z2 = hzw * 0.28;
  const pts = [
    [-hzw, y0], [hzw, y0], [hzw, lv1], [z1, lv1], [z1, lv2], [z2, lv2], [z2, lv3],
    [-z2, lv3], [-z2, lv2], [-z1, lv2], [-z1, lv1], [-hzw, lv1],
  ];
  ctx.add('plaster', extrudeZY(pts, thick), T(xw, 0, 0), color);
  // 墙帽小瓦顶 + 座头
  const segs = [
    [z1, hzw + 0.2, lv1],
    [z2, z1, lv2],
    [-z2, z2, lv3],
    [-z1, -z2, lv2],
    [-hzw - 0.2, -z1, lv1],
  ];
  for (const [za, zb, ly] of segs) {
    const len = zb - za + 0.3;
    ctx.add('tile', prismGeo(), T(xw, ly, (za + zb) / 2, 0, 0, 0, thick + 0.5, 0.32, len), C.ridge, { worldUV: true, uvScale: 1.2 });
    ctx.box('ridge', xw, ly + 0.33, (za + zb) / 2, 0.18, 0.08, len + 0.05, C.ridge);
    ctx.box('plaster', xw, ly - 0.08, (za + zb) / 2, thick + 0.14, 0.16, len - 0.1, new THREE.Color(0x2c2e31));
  }
  // 座头（阶梯端头上翘）
  for (const [zz, ly, s] of [[hzw + 0.25, lv1, 1], [z1 - 0.05, lv2, 1], [z2 - 0.05, lv3, 1], [-hzw - 0.25, lv1, -1], [-z1 + 0.05, lv2, -1], [-z2 + 0.05, lv3, -1]]) {
    ctx.box('ridge', xw, ly + 0.42, zz, thick + 0.3, 0.2, 0.46, C.ridge, { rx: -s * 0.45 });
  }
}

// 两坡顶山墙（沿屋面下皮的精确轮廓）
function gableTriangle(ctx, xw, hd, rhz, yE, H, a, p, thick, color) {
  const pts = [[-hd, yE - 0.02], [hd, yE - 0.02]];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const zz = hd * (1 - (2 * i) / n);
    const v = 1 - Math.abs(zz) / rhz;
    pts.push([zz, yE + H * (a * v + (1 - a) * Math.pow(v, p)) - 0.12]);
  }
  ctx.add('plaster', extrudeZY(pts, thick), T(xw, 0, 0), color);
}

// ---------------- 门窗招牌 ----------------
const cellOff4 = (k) => [(k % 2) * 0.5, k < 2 ? 0.5 : 0];
export function windowAt(ctx, x, y, z, w, h, ry, lit, pat) {
  ctx.plane(lit ? 'windowLit' : 'window', x, y, z, w, h, ry, null, { uvRepeat: [0.5, 0.5], uvOffset: cellOff4(pat) });
  // 窗台与窗楣
  const c = ctx.child(x, y, z, ry);
  c.box('woodDark', 0, -h / 2 - 0.05, 0.03, w + 0.16, 0.1, 0.14);
  c.box('woodDark', 0, h / 2 + 0.05, 0.02, w + 0.12, 0.08, 0.1);
}
export function doorAt(ctx, x, y0, z, w, h, ry, cell, lit) {
  const mat = cell === 3 && lit ? 'doorLit' : 'door';
  ctx.plane(mat, x, y0 + h / 2, z, w, h, ry, null, { uvRepeat: [0.5, 0.5], uvOffset: cellOff4(cell) });
  const c = ctx.child(x, y0, z, ry);
  c.box('woodDark', -w / 2 - 0.07, h / 2, 0.02, 0.14, h, 0.14);
  c.box('woodDark', w / 2 + 0.07, h / 2, 0.02, 0.14, h, 0.14);
  c.box('woodDark', 0, h + 0.08, 0.02, w + 0.3, 0.16, 0.16);
}
export function hSign(ctx, x, y, z, w, h, ry, idx) {
  const col = idx % 2, row = Math.floor(idx / 2);
  ctx.box('woodDark', x, y, z - 0.03, w + 0.14, h + 0.14, 0.06, null, { ry });
  const c = ctx.child(x, y, z, ry);
  c.plane('hsign', 0, 0, 0.005, w, h, 0, null, { uvRepeat: [0.5, 1 / 10], uvOffset: [col * 0.5, 1 - (row + 1) / 10] });
}
export function vSign(ctx, x, y, z, w, h, ry, idx, twoSided = true) {
  const col = idx % 8, row = Math.floor(idx / 8) % 2;
  const opt = { uvRepeat: [1 / 8, 0.5], uvOffset: [col / 8, row === 0 ? 0.5 : 0] };
  const c = ctx.child(x, y, z, ry);
  c.box('woodDark', 0, 0, 0, w + 0.08, h + 0.08, 0.05);
  c.plane('vsign', 0, 0, 0.03, w, h, 0, null, opt);
  if (twoSided) c.plane('vsign', 0, 0, -0.03, w, h, Math.PI, null, opt);
}
export function banner(ctx, x, y, z, w, h, ry, idx) {
  const col = idx % 4, row = Math.floor(idx / 4) % 2;
  ctx.plane('banner', x, y, z, w, h, ry, null, { uvRepeat: [0.25, 0.5], uvOffset: [col * 0.25, row === 0 ? 0.5 : 0] });
}

// 栏杆（立柱 + 扶手 + 花格板）
export function railing(ctx, x0, z0, x1, z1, y, h = 0.95, o = {}) {
  const a = V3(x0, y, z0), b = V3(x1, y, z1);
  const L = a.distanceTo(b);
  const n = Math.max(1, Math.round(L / 1.4));
  const ang = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    ctx.boxB(o.postMat || 'woodDark', lerp(x0, x1, t), y, lerp(z0, z1, t), 0.12, h + 0.08, 0.12, o.color);
  }
  ctx.beam(o.postMat || 'woodDark', V3(x0, y + h, z0), V3(x1, y + h, z1), 0.1, 0.08, o.color);
  ctx.beam(o.postMat || 'woodDark', V3(x0, y + 0.08, z0), V3(x1, y + 0.08, z1), 0.08, 0.06, o.color);
  const c = ctx.child((x0 + x1) / 2, y + h * 0.5, (z0 + z1) / 2, ang, o.tilt || 0);
  c.plane('rail', 0, 0, 0, L, h * 0.8, 0, null, { uvRepeat: [Math.max(1, Math.round(L / 1.5)), 1] });
  c.plane('rail', 0, 0, -0.01, L, h * 0.8, Math.PI, null, { uvRepeat: [Math.max(1, Math.round(L / 1.5)), 1] });
}

// 柱（带柱础）
export function column(ctx, x, y0, z, h, r = 0.13, mat = 'woodRed', color) {
  ctx.cyl('stone', x, y0, z, r * 1.7, 0.2, 8, C.stone, { top: 0.8 });
  ctx.cyl(mat, x, y0 + 0.2, z, r, h - 0.2, 8, color);
}

// 斗拱（简化：交错叠木）
export function brackets(ctx, x, y, z, ry = 0, s = 1) {
  const c = ctx.child(x, y, z, ry);
  c.box('woodRed', 0, 0, 0, 0.36 * s, 0.16 * s, 0.36 * s);
  c.box('woodDark', 0, 0.16 * s, 0, 0.9 * s, 0.14 * s, 0.2 * s, null);
  c.box('woodDark', 0, 0.16 * s, 0, 0.2 * s, 0.14 * s, 0.9 * s, null);
  c.box('woodRed', 0, 0.3 * s, 0, 1.3 * s, 0.14 * s, 0.24 * s);
  c.box('woodRed', 0, 0.3 * s, 0.1 * s, 0.24 * s, 0.14 * s, 1.1 * s);
}

// ---------------- 通用民居 / 店铺 ----------------
const GOODS = [0xb04a2a, 0xd7b26a, 0x5c7f4a, 0x8a5a3b, 0xe0d8c0, 0x3f5d7a, 0xa33a3a, 0xc9a24a, 0x6a3f6a];

function localToCanon(ctx, x, y, z) {
  return new THREE.Vector3(x, y, z).applyMatrix4(ctx.m);
}

export function building(ctx, s, deco) {
  const r = s.rng || new RNG(1);
  const w = s.w, d = s.d, hw = w / 2, hd = d / 2;
  const style = s.style;
  const floors = s.floors;
  const hs = style === 'thatch' ? [2.7] : [3.3, 2.9, 2.7].slice(0, floors);
  const y0 = 0.35;
  let yTop = y0;
  const levels = [];
  for (const h of hs) {
    levels.push(yTop);
    yTop += h;
  }
  const wallTint = style === 'thatch' ? new THREE.Color(0xcdb68e) : new THREE.Color().setHSL(0.1, 0.12, 0.9 + r.range(-0.04, 0.05));
  const woodTint = new THREE.Color().setHSL(0.06, 0.3, 0.8 + r.range(-0.15, 0.15));
  const roofType = s.roof;
  const lit = () => r.chance(0.55);

  // 台基
  ctx.boxB('stone', 0, 0, 0, w + 0.14, y0, d + 0.14, C.stone);

  // 侧墙与后墙
  if (roofType !== 'horse') {
    for (const sx of [-1, 1]) ctx.boxB('plaster', sx * (hw - 0.15), y0, 0, 0.3, yTop - y0, d, wallTint);
  }
  ctx.boxB('plaster', 0, y0, -hd + 0.15, w - 0.02, yTop - y0, 0.3, wallTint);
  // 墙脚青砖勒脚
  ctx.boxB('stone', 0, y0, -hd + 0.14, w + 0.02, 0.5, 0.34, new THREE.Color(0x8d8f8e));
  for (const sx of [-1, 1]) ctx.boxB('stone', sx * (hw - 0.14), y0, 0, 0.34, 0.5, d, new THREE.Color(0x8d8f8e));

  const bays = Math.max(2, Math.round(w / 2.7));
  const bayW = w / bays;
  const front = hd;

  levels.forEach((ly, fi) => {
    const h = hs[fi];
    const isGround = fi === 0;
    if (isGround) {
      if (style === 'shop' || style === 'teahouse' || style === 'waterside-shop') {
        // 开敞店面：立柱、内堂、柜台、货架
        for (let i = 0; i <= bays; i++) column(ctx, -hw + 0.18 + i * ((w - 0.36) / bays), ly, front - 0.15, h, 0.12, 'wood', woodTint);
        ctx.plane('interior', 0, ly + h / 2, front - 1.4, w - 0.4, h, 0);
        ctx.boxB('woodDark', 0, ly + h - 0.25, front - 0.7, w - 0.3, 0.25, 1.4);
        const shutBays = new Set();
        for (let i = 0; i < bays; i++) if (r.chance(style === 'teahouse' ? 0.15 : 0.3)) shutBays.add(i);
        for (let i = 0; i < bays; i++) {
          const bx = -hw + bayW * (i + 0.5);
          if (shutBays.has(i)) {
            doorAt(ctx, bx, ly, front - 0.2, bayW - 0.3, h - 0.45, 0, style === 'teahouse' ? 3 : 0, lit());
          } else if (style !== 'teahouse' || r.chance(0.5)) {
            // 柜台与货品
            ctx.boxB('wood', bx, ly, front - 0.55, bayW - 0.4, 0.95, 0.5, woodTint);
            for (let g = 0; g < 4; g++) {
              const col = r.pick(GOODS);
              if (r.chance(0.5)) ctx.cyl('paint', bx + r.range(-bayW * 0.35, bayW * 0.35), ly + 0.95, front - 0.55 + r.range(-0.12, 0.12), r.range(0.08, 0.16), r.range(0.15, 0.35), 7, col);
              else ctx.boxB('paint', bx + r.range(-bayW * 0.35, bayW * 0.35), ly + 0.95, front - 0.55, r.range(0.15, 0.35), r.range(0.1, 0.25), 0.25, col);
            }
            // 货架
            for (let sh = 0; sh < 3; sh++) {
              ctx.boxB('wood', bx, ly + 0.6 + sh * 0.7, front - 1.3, bayW - 0.3, 0.05, 0.35, woodTint);
              for (let g = 0; g < 3; g++) ctx.boxB('paint', bx + r.range(-bayW * 0.35, bayW * 0.35), ly + 0.65 + sh * 0.7, front - 1.3, 0.2, r.range(0.15, 0.4), 0.2, r.pick(GOODS));
            }
          } else {
            doorAt(ctx, bx, ly, front - 0.2, bayW - 0.3, h - 0.45, 0, 3, lit());
          }
        }
        // 门楣横额
        ctx.boxB('woodDark', 0, ly + h - 0.45, front - 0.1, w, 0.45, 0.22, woodTint);
        if (s.hSign !== undefined) hSign(ctx, 0, ly + h - 0.22, front + 0.04, Math.min(w * 0.6, 3.6), 0.62, 0, s.hSign);
        if (deco) {
          for (const sx of [-1, 1]) deco.lanterns.push({ p: localToCanon(ctx, sx * (hw - 0.6), ly + h - 0.75, front + 0.35), s: 1, type: 0 });
        }
      } else {
        // 民居：粉墙 + 门 + 窗
        ctx.boxB('plaster', 0, ly, front - 0.15, w - 0.02, h, 0.3, wallTint);
        const dcell = style === 'thatch' ? 0 : 1;
        doorAt(ctx, 0, ly, front + 0.01, 1.5, 2.3, 0, dcell, false);
        if (style !== 'thatch') ctx.boxB('stone', 0, 0, front + 0.35, 2, 0.2, 0.6, C.stone);
        for (const sx of [-1, 1]) {
          if (w > 5) windowAt(ctx, sx * (hw * 0.55 + 0.4), ly + 1.55, front + 0.01, 1.1, 1.0, 0, lit(), r.int(0, 3));
        }
      }
    } else {
      // 楼层
      if (style === 'teahouse' || (style === 'waterside-shop' && fi === 1 && r.chance(0.4))) {
        // 挑台 + 栏杆 + 格扇
        ctx.boxB('woodDark', 0, ly - 0.2, front + 0.55, w + 0.2, 0.2, 1.3);
        for (let i = 0; i < bays; i++) doorAt(ctx, -hw + bayW * (i + 0.5), ly, front - 0.1, bayW - 0.25, h - 0.5, 0, 3, lit());
        ctx.boxB('wood', 0, ly, front - 0.2, w, h, 0.12, woodTint);
        railing(ctx, -hw - 0.05, front + 1.15, hw + 0.05, front + 1.15, ly, 0.9, { tilt: 0.22 });
        for (let i = 0; i <= bays; i++) ctx.boxB('wood', -hw + 0.1 + i * ((w - 0.2) / bays), ly, front + 1.15, 0.14, h - 0.2, 0.14, woodTint);
        // 撑拱
        for (let i = 0; i <= bays; i++) ctx.beam('woodDark', V3(-hw + 0.1 + i * ((w - 0.2) / bays), ly - 0.9, front), V3(-hw + 0.1 + i * ((w - 0.2) / bays), ly - 0.2, front + 1.1), 0.1, 0.12);
        if (deco) for (let i = 0; i < bays; i++) deco.lanterns.push({ p: localToCanon(ctx, -hw + bayW * (i + 0.5), ly + h - 0.6, front + 1.1), s: 0.9, type: fi % 2 });
      } else if (style === 'shop' || style === 'waterside-shop') {
        // 楼层出挑的木板壁 + 通长窗
        const out = 0.45;
        ctx.boxB('woodDark', 0, ly - 0.15, front + out / 2, w, 0.18, out + 0.2);
        ctx.boxB('wood', 0, ly, front + out - 0.06, w, h, 0.12, woodTint);
        for (let i = 0; i < bays; i++) windowAt(ctx, -hw + bayW * (i + 0.5), ly + 1.35, front + out + 0.01, bayW - 0.5, 1.2, 0, lit(), (fi + i) % 4);
        for (const sx of [-1, 1]) ctx.boxB('plaster', sx * (hw - 0.15), ly, front + out / 2 - 0.1, 0.3, h, out + 0.1, wallTint);
        for (let i = 0; i <= bays; i++) ctx.beam('woodDark', V3(-hw + 0.2 + i * ((w - 0.4) / bays), ly - 0.8, front - 0.05), V3(-hw + 0.2 + i * ((w - 0.4) / bays), ly - 0.12, front + out), 0.09, 0.1);
      } else {
        const woodFront = style !== 'thatch' && r.chance(0.5);
        if (woodFront) {
          ctx.boxB('wood', 0, ly, front - 0.12, w, h, 0.14, woodTint);
          for (let i = 0; i < bays; i++) windowAt(ctx, -hw + bayW * (i + 0.5), ly + 1.3, front - 0.04, bayW - 0.6, 1.1, 0, lit(), (i + fi) % 4);
        } else {
          ctx.boxB('plaster', 0, ly, front - 0.15, w - 0.02, h, 0.3, wallTint);
          const nw = Math.max(1, Math.round(w / 3.5));
          for (let i = 0; i < nw; i++) windowAt(ctx, -hw + (w / nw) * (i + 0.5), ly + 1.4, front + 0.01, 1.0, 0.95, 0, lit(), r.int(0, 3));
        }
      }
      // 腰檐
      if (style === 'house' || style === 'waterside') shedEave(ctx, -hw - 0.25, hw + 0.25, front - 0.02, front + 0.95, ly + 0.25, ly - 0.2);
    }
    // 背面窗
    if (fi > 0 || style === 'house' || style === 'waterside' || style === 'waterside-shop') {
      if (!(s.waterBack && fi > 0)) {
        const nw = Math.max(1, Math.round(w / 4));
        for (let i = 0; i < nw; i++) windowAt(ctx, -hw + (w / nw) * (i + 0.5), ly + 1.5, -hd - 0.01, 0.9, 0.8, Math.PI, lit(), r.int(0, 3));
      }
    }
  });

  // 水阁：临水一面挑出的廊与美人靠
  if (s.waterBack && floors > 1) {
    const ly = levels[1];
    const h = hs[1];
    const out = 1.3;
    ctx.boxB('woodDark', 0, ly - 0.2, -hd - out / 2, w + 0.1, 0.2, out + 0.1);
    ctx.boxB('wood', 0, ly, -hd - 0.06, w - 0.2, h, 0.12, woodTint);
    for (let i = 0; i < bays; i++) doorAt(ctx, -hw + bayW * (i + 0.5), ly, -hd - 0.14, bayW - 0.3, h - 0.5, Math.PI, 3, lit());
    railing(ctx, hw, -hd - out + 0.05, -hw, -hd - out + 0.05, ly, 0.85, { tilt: 0.3 });
    for (let i = 0; i <= bays; i++) {
      const px = -hw + 0.1 + i * ((w - 0.2) / bays);
      ctx.boxB('wood', px, ly, -hd - out + 0.05, 0.14, h - 0.75, 0.14, woodTint);
      ctx.beam('woodDark', V3(px, ly - 1.3, -hd), V3(px, ly - 0.2, -hd - out + 0.1), 0.12, 0.14);
    }
    shedEave(ctx, hw + 0.25, -hw - 0.25, -hd + 0.02, -hd - out - 0.6, ly + h - 0.35, ly + h - 0.85);
    if (deco && r.chance(0.6)) deco.lanterns.push({ p: localToCanon(ctx, r.range(-hw + 1, hw - 1), ly + h - 1.0, -hd - out - 0.3), s: 0.85, type: 0 });
  }

  // 屋顶
  const ovF = style === 'thatch' ? 0.6 : style === 'teahouse' ? 1.6 : 0.85;
  const rhz = hd + ovF;
  const H = rhz * (style === 'thatch' ? 0.75 : 0.56);
  if (roofType === 'hip') {
    hipRoof(ctx, 0, yTop - 0.05, 0, hw + 0.9, rhz, H, { lift: 0.9, flare: 0.45 });
  } else if (roofType === 'horse') {
    gableRoof(ctx, 0, yTop - 0.05, 0, hw, rhz, H, { boards: false, horn: false });
    for (const sx of [-1, 1]) horseWall(ctx, sx * (hw - 0.18), hd, y0, yTop - 0.05, yTop + H, 0.38, wallTint);
  } else {
    const thatch = style === 'thatch';
    gableRoof(ctx, 0, yTop - 0.05, 0, hw + 0.45, rhz, H, { mat: thatch ? 'thatch' : 'tile', horn: !thatch && r.chance(0.7), endLift: thatch ? 0.05 : 0.3, color: thatch ? new THREE.Color(0xd8c8a0) : null });
    for (const sx of [-1, 1]) gableTriangle(ctx, sx * (hw - 0.15), hd, rhz, yTop - 0.05, H, 0.35, 1.6, 0.3, wallTint);
  }

  // 门前装饰
  if (deco) {
    if (s.banner !== undefined) {
      const px = hw + 0.35;
      ctx.cyl('wood', px, 0, front + 0.7, 0.07, 6.5, 6, woodTint);
      ctx.beam('wood', V3(px, 6.2, front + 0.7), V3(px - 1.6, 6.2, front + 0.7), 0.06, 0.06);
      banner(ctx, px - 0.85, 5.1, front + 0.7, 0.9, 2.0, 0, s.banner);
      banner(ctx, px - 0.85, 5.1, front + 0.69, 0.9, 2.0, Math.PI, s.banner);
    }
    if (s.vSign !== undefined) {
      // 立地招牌
      const px = r.chance(0.5) ? hw - 0.6 : -hw + 0.6;
      ctx.boxB('stone', px, 0.35, front + 0.9, 0.7, 0.2, 0.3);
      vSign(ctx, px, 1.55, front + 0.9, 0.55, 2.1, Math.PI / 2, s.vSign);
    }
    if (s.huanmen) caiLou(ctx, 0, front + 1.6, w, r);
    if (r.chance(style === 'thatch' ? 0.45 : 0.07)) deco.smokes.push(localToCanon(ctx, r.range(-hw * 0.5, hw * 0.5), yTop + H + 0.3, r.range(-hd * 0.3, 0)));
  }
  return { top: yTop + H, levels };
}

// 彩楼欢门（《清明上河图》中正店门前的彩扎门楼）
function caiLou(ctx, x, z, w, r) {
  const W = Math.min(w, 7.5), hwid = W / 2;
  const cols = [0xc23b2e, 0x2f6f9f, 0xe0b040, 0x3d8a5a, 0xf0e6d0];
  for (const sx of [-1, -0.35, 0.35, 1]) ctx.cyl('wood', x + sx * hwid, 0, z, 0.08, 6.4 - Math.abs(sx) * 0.9, 6);
  for (let k = 0; k < 4; k++) {
    const y = 3.2 + k * 0.8;
    const span = hwid * (1 - k * 0.18);
    ctx.beam('wood', V3(x - span, y, z), V3(x + span, y, z), 0.08, 0.08);
    // 斜撑成三角格
    ctx.beam('wood', V3(x - span, y, z), V3(x - span * 0.5, y + 0.8, z), 0.06, 0.06);
    ctx.beam('wood', V3(x + span, y, z), V3(x + span * 0.5, y + 0.8, z), 0.06, 0.06);
    for (let j = 0; j < 5; j++) {
      const t = (j + 0.5) / 5;
      ctx.plane('cloth', x - span + t * span * 2, y - 0.35, z + 0.02, 0.32, 0.7, 0, r.pick(cols));
    }
  }
  ctx.cyl('wood', x, 6.2, z, 0.05, 1.2, 6);
  ctx.sphere('gold', x, 7.5, z, 0.18, 0.18, 0.18);
}

// ---------------- 殿堂（城楼/寺庙/鼓楼上层） ----------------
export function hall(ctx, s) {
  const { w, d, h = 4.2, bays = 5, doubleEave = false, platform = 1.2, wallColor = 0xb24a38, deco, gallery = false } = s;
  const hw = w / 2, hd = d / 2;
  const y0 = platform;
  if (platform > 0) {
    ctx.boxB('stone', 0, 0, 0, w + 3, platform, d + 3, C.stone);
    for (let i = 0; i < 4; i++) ctx.boxB('stone', 0, i * (platform / 4), hd + 1.5 + (4 - i) * 0.35, 3.2, platform / 4, 0.35 * (4 - i) * 2 - 0.35, C.stone);
    for (const sx of [-1, 1]) railing(ctx, sx * (hw + 1.4), -hd - 1.4, sx * (hw + 1.4), hd + 1.4, platform, 0.8, { postMat: 'stone', color: C.stone });
  }
  const colColor = new THREE.Color(0xffffff);
  const bw = w / bays;
  // 墙身
  const wc = new THREE.Color(wallColor);
  ctx.boxB('plaster', 0, y0, -hd + 0.2, w - 0.4, h, 0.35, wc);
  for (const sx of [-1, 1]) ctx.boxB('plaster', sx * (hw - 0.2), y0, 0, 0.35, h, d - 0.4, wc);
  // 前檐格扇
  for (let i = 0; i < bays; i++) doorAt(ctx, -hw + bw * (i + 0.5), y0, hd - 0.45, bw - 0.28, h - 0.6, 0, 3, true);
  ctx.boxB('woodRed', 0, y0 + h - 0.55, hd - 0.45, w, 0.55, 0.3);
  // 柱网
  for (let i = 0; i <= bays; i++) {
    const cx = -hw + i * bw;
    column(ctx, cx, y0, hd + 0.3, h, 0.2, 'woodRed', colColor);
    column(ctx, cx, y0, -hd + 0.2, h, 0.2, 'woodRed', colColor);
    brackets(ctx, cx, y0 + h + 0.1, hd + 0.3, 0, 0.9);
    brackets(ctx, cx, y0 + h + 0.1, -hd + 0.2, 0, 0.9);
    if (i < bays) brackets(ctx, cx + bw / 2, y0 + h + 0.1, hd + 0.3, 0, 0.7);
  }
  // 额枋（彩画以色带表示）
  ctx.boxB('woodRed', 0, y0 + h - 0.35, hd + 0.3, w + 0.4, 0.4, 0.3);
  ctx.boxB('paint', 0, y0 + h - 0.05, hd + 0.3, w + 0.4, 0.14, 0.32, 0x2f6f7a);
  ctx.boxB('paint', 0, y0 + h - 0.35, -hd + 0.2, w + 0.4, 0.4, 0.3, 0x2f6f7a);
  if (gallery) railing(ctx, -hw - 0.1, hd + 1.1, hw + 0.1, hd + 1.1, y0, 0.9, { postMat: 'woodRed' });
  if (s.plaque !== undefined) hSign(ctx, 0, y0 + h + 0.9, hd + 0.8, 3.2, 0.8, 0, s.plaque);
  let yRoof = y0 + h + 0.55;
  const ov = 1.8;
  if (doubleEave) {
    hipRoof(ctx, 0, yRoof, 0, hw + ov, hd + ov, 2.2, { vMax: 0.42, ridge: true, lift: 1.0, flare: 0.5, R: 4 });
    // 上层
    const uh = 2.8;
    const yU = yRoof + 1.0;
    ctx.boxB('woodRed', 0, yU - 0.2, 0, w - 1.5, uh, d - 1.5, new THREE.Color(0xd8c0b0));
    for (let i = 0; i < bays; i++) windowAt(ctx, -hw + 0.75 + (w - 1.5) / bays * (i + 0.5), yU + 1.2, hd - 0.74, (w - 1.5) / bays - 0.4, 1.3, 0, true, 1);
    for (let i = 0; i <= bays; i++) brackets(ctx, -hw + 0.75 + (w - 1.5) / bays * i, yU + uh - 0.15, hd - 0.7, 0, 0.8);
    yRoof = yU + uh + 0.3;
    hipRoof(ctx, 0, yRoof, 0, hw - 0.75 + ov, hd - 0.75 + ov, (hd - 0.75 + ov) * 0.62, { lift: 1.1, flare: 0.6, ridgeH: 0.7 });
  } else {
    hipRoof(ctx, 0, yRoof, 0, hw + ov, hd + ov, (hd + ov) * 0.62, { lift: 1.1, flare: 0.6, ridgeH: 0.7 });
  }
  if (deco) {
    for (let i = 0; i <= bays; i++) if (i % 2 === 0) deco.lanterns.push({ p: localToCanon(ctx, -hw + i * bw, y0 + h - 0.4, hd + 1.0), s: 1.3, type: 0 });
  }
}

// ---------------- 多边形攒尖屋顶（亭、塔檐） ----------------
export function polyRoof(ctx, x, y, z, n, rOut, rIn, H, o = {}) {
  const { p = 1.6, a = 0.3, lift = 0.7, flare = 0.4, rot = 0, R = 5, N = 6, mat = 'tile', finial = rIn < 0.01, under = true } = o;
  const c = ctx.child(x, y, z, rot);
  const P = (k, u, v) => {
    const r = lerp(rOut, rIn, v);
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
    let X = lerp(Math.cos(a0), Math.cos(a1), u) * r;
    let Z = lerp(Math.sin(a0), Math.sin(a1), u) * r;
    let Y = H * (a * v + (1 - a) * Math.pow(v, p));
    const cr = Math.pow(Math.abs(2 * u - 1), 4) * Math.pow(1 - v, 2);
    const l = Math.hypot(X, Z) || 1;
    X += (X / l) * flare * cr;
    Z += (Z / l) * flare * cr;
    Y += lift * cr;
    return [X, Y, Z];
  };
  for (let k = 0; k < n; k++) {
    c.add(mat, gridGeo(N, R, (u, v) => P(k, u, v), (u, v, q) => [u * rOut * 1.3, v * (rOut - rIn) / 1.6], true));
    if (under) c.add('woodDark', gridGeo(N, 2, (u, v) => { const q = P(k, u, v); return [q[0], q[1] - 0.2, q[2]]; }, null, false));
    let prev = null;
    for (let i = 0; i <= 5; i++) {
      const q = P(k, 0, i / 5);
      const cur = V3(q[0], q[1] + 0.1, q[2]);
      if (prev) c.beam('ridge', prev, cur, 0.18, 0.24, C.ridge);
      prev = cur;
    }
    const q0 = P(k, 0, 0);
    const dir = V3(q0[0], 0, q0[2]).normalize();
    const b = V3(q0[0], q0[1] + 0.1, q0[2]);
    c.beam('ridge', b, b.clone().addScaledVector(dir, 0.5).add(V3(0, 0.45 + lift * 0.3, 0)), 0.14, 0.2, C.ridge);
  }
  if (finial) {
    c.cyl('ridge', 0, H - 0.1, 0, 0.25, 0.4, 8, C.ridge);
    c.sphere('gold', 0, H + 0.55, 0, 0.22, 0.26, 0.22);
    c.cyl('gold', 0, H + 0.7, 0, 0.04, 0.6, 6);
  }
  return P;
}

// 六角亭
export function pavilion(ctx, s = {}) {
  const { r = 2.4, h = 3.2, n = 6, base = 0.5 } = s;
  ctx.cyl('stone', 0, 0, 0, r + 0.6, base, n, C.stone);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    column(ctx, Math.cos(a) * r, base, Math.sin(a) * r, h, 0.13, 'woodRed');
    const a1 = ((k + 1) / n) * Math.PI * 2;
    if (k !== 0) {
      // 美人靠
      railing(ctx, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a1) * r, Math.sin(a1) * r, base + 0.1, 0.7, { tilt: -0.3, postMat: 'woodRed' });
      ctx.beam('wood', V3(Math.cos(a) * (r - 0.2), base + 0.45, Math.sin(a) * (r - 0.2)), V3(Math.cos(a1) * (r - 0.2), base + 0.45, Math.sin(a1) * (r - 0.2)), 0.4, 0.06);
    }
    ctx.beam('woodRed', V3(Math.cos(a) * r, base + h - 0.2, Math.sin(a) * r), V3(Math.cos(a1) * r, base + h - 0.2, Math.sin(a1) * r), 0.2, 0.3);
    ctx.beam('paint', V3(Math.cos(a) * r, base + h - 0.45, Math.sin(a) * r), V3(Math.cos(a1) * r, base + h - 0.45, Math.sin(a1) * r), 0.16, 0.12, 0x2f6f7a);
  }
  polyRoof(ctx, 0, base + h, 0, n, r + 1.3, 0, r * 1.2, { lift: 0.9, flare: 0.5, rot: 0 });
}

// 八角七层宝塔
export function pagoda(ctx, s = {}) {
  const { levels = 7, r0 = 4.2, h0 = 5.2, deco } = s;
  ctx.cyl('stone', 0, 0, 0, r0 + 2.2, 1.4, 8, C.stone);
  let y = 1.4, r = r0, h = h0;
  for (let i = 0; i < levels; i++) {
    ctx.cyl('plaster', 0, y, 0, r, h, 8, new THREE.Color(0xf0e8da));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.cos(a) * r * 0.93, cz = Math.sin(a) * r * 0.93;
      const face = -a + Math.PI / 2;
      if ((k + i) % 2 === 0) doorAt(ctx, cx, y + 0.2, cz, r * 0.45, h * 0.55, face, 2, false);
      else windowAt(ctx, cx, y + h * 0.5, cz, r * 0.35, h * 0.35, face, true, 1);
      const ca = (k / 8) * Math.PI * 2;
      ctx.cyl('woodRed', Math.cos(ca) * r, y, Math.sin(ca) * r, 0.16, h, 6);
      brackets(ctx, Math.cos(ca) * r, y + h, Math.sin(ca) * r, -ca, 0.6);
    }
    polyRoof(ctx, 0, y + h + 0.25, 0, 8, r + 1.6, r - 0.3, 1.4, { lift: 0.8, flare: 0.5, rot: 0, finial: false, R: 3 });
    if (deco) for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      deco.lanterns.push({ p: localToCanon(ctx, Math.cos(a) * (r + 1.9), y + h + 0.3, Math.sin(a) * (r + 1.9)), s: 0.6, type: 1 });
    }
    // 平座栏杆
    y += h + 1.6;
    r *= 0.88;
    h *= 0.86;
    if (i < levels - 1) {
      ctx.cyl('woodDark', 0, y - 0.3, 0, r + 0.9, 0.3, 8);
    }
  }
  polyRoof(ctx, 0, y - 0.3, 0, 8, r + 1.5, 0, r * 1.5, { lift: 0.8, flare: 0.5, finial: false });
  // 塔刹
  const ty = y - 0.3 + r * 1.5;
  ctx.cyl('gold', 0, ty - 0.2, 0, 0.12, 5.5, 6);
  for (let k = 0; k < 7; k++) ctx.cyl('gold', 0, ty + 0.6 + k * 0.5, 0, 0.55 - k * 0.05, 0.12, 10);
  ctx.sphere('gold', 0, ty + 5.3, 0, 0.35, 0.45, 0.35);
}
