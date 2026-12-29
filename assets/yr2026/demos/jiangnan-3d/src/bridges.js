// 桥：石拱桥、廊桥、虹桥（木构编梁拱桥）、支流小拱桥
import * as THREE from 'three';
import { T, V3 } from './batch.js';
import { extrudeZY, gridGeo, railing, hipRoof, gableRoof, column } from './architecture.js';
import { BANK, HW, addBridge, addLandmark } from './world.js';
import { lerp, RNG } from './util.js';

const STONE = new THREE.Color(0xc4c1b8);
const STONE_L = new THREE.Color(0xd6d3ca);

// 阶梯化桥面轮廓（z 从 z1 到 z0 的点列，用于形状上缘）
function steppedProfile(hFn, z0, z1, rise = 0.18, flatTop = 0.2) {
  const pts = [];
  const n = 400;
  let prevQ = null;
  for (let i = 0; i <= n; i++) {
    const z = lerp(z1, z0, i / n);
    const h = hFn(z);
    let q = BANK + Math.round((h - BANK) / rise) * rise;
    if (Math.abs(z) < flatTop) q = hFn(0);
    if (prevQ !== null && Math.abs(q - prevQ) > 1e-4) pts.push([z, prevQ]);
    pts.push([z, q]);
    prevQ = q;
  }
  // 精简
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
    const col = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6;
    if (!col) out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// 石栏杆沿桥面
function stoneBalustrade(ctx, xs, hFn, z0, z1, step = 1.8) {
  const n = Math.round((z1 - z0) / step);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const z = lerp(z0, z1, i / n);
    const y = hFn(z);
    ctx.boxB('stone', xs, y, z, 0.24, 1.15, 0.24, STONE_L);
    ctx.sphere('stone', xs, y + 1.22, z, 0.13, 0.12, 0.13, STONE_L);
    const cur = V3(xs, y, z);
    if (prev) {
      ctx.beam('stone', V3(xs, prev.y + 0.35, prev.z), V3(xs, cur.y + 0.35, cur.z), 0.16, 0.55, STONE);
      ctx.beam('stone', V3(xs, prev.y + 0.95, prev.z), V3(xs, cur.y + 0.95, cur.z), 0.18, 0.14, STONE_L);
    }
    prev = cur;
  }
}

// 单孔石拱桥（沿局部 z 跨越）
export function stoneArchBridge(root, s) {
  const { x, zc = 0, L = 21, width = 5.4, ytop = 7.5, R = 8, cy = -1.2, alongX = false, name } = s;
  const ctx = alongX ? root.child(x, 0, zc, Math.PI / 2) : root.child(x, 0, zc, 0);
  const H = ytop - BANK;
  const hFn = (z) => BANK + H * (1 - Math.pow(Math.min(1, Math.abs(z) / L), 1.6));
  const yb = -1.6;
  const zs = Math.sqrt(R * R - (yb - cy) * (yb - cy));
  const na = 24;
  const archPts = [];
  const aStart = Math.PI + Math.asin((cy - yb) / R);
  const aEnd = -Math.asin((cy - yb) / R);
  for (let i = 1; i < na; i++) {
    const a = lerp(aStart, aEnd, i / na);
    archPts.push([Math.cos(a) * R, cy + Math.sin(a) * R]);
  }
  const outline = [[-L, yb], [-zs, yb], ...archPts, [zs, yb], [L, yb], ...steppedProfile(hFn, -L, L)];
  ctx.add('stone', extrudeZY(outline, width), null, STONE);
  // 券脸石
  const ring = [];
  const Ro = R + 0.65;
  for (let i = 0; i <= na; i++) {
    const a = lerp(aStart, aEnd, i / na);
    ring.push([Math.cos(a) * Ro, cy + Math.sin(a) * Ro]);
  }
  for (let i = na; i >= 0; i--) {
    const a = lerp(aStart, aEnd, i / na);
    ring.push([Math.cos(a) * R, cy + Math.sin(a) * R]);
  }
  ctx.add('stone', extrudeZY(ring, width + 0.16), null, STONE_L);
  ctx.box('stone', 0, cy + Ro - 0.1, 0, width + 0.24, 0.9, 0.7, STONE_L);
  // 桥面压顶
  for (const sx of [-1, 1]) stoneBalustrade(ctx, sx * (width / 2 - 0.15), hFn, -L + 1, L - 1);
  // 桥头抱鼓石
  for (const sz of [-1, 1])
    for (const sx of [-1, 1]) {
      ctx.boxB('stone', sx * (width / 2 - 0.15), BANK, sz * (L - 0.4), 0.3, 0.9, 1.2, STONE);
      ctx.add('stone', new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), T(sx * (width / 2 - 0.15), BANK + 1.1, sz * (L - 0.6), 0, 0, Math.PI / 2), STONE_L);
    }
  // 桥墩护岸
  for (const sz of [-1, 1]) ctx.boxB('stone', 0, yb, sz * (zs + 1.8), width + 1.2, 1.6, 3, STONE);
  const pad = 0.35;
  if (alongX) {
    addBridge({ x0: x - L, x1: x + L, z0: zc - width / 2 + pad, z1: zc + width / 2 - pad, h: (X) => hFn(X - x) });
  } else {
    addBridge({ x0: x - width / 2 + pad, x1: x + width / 2 - pad, z0: zc - L, z1: zc + L, h: (X, Z) => hFn(Z - zc) });
  }
  if (name) addLandmark(name, x, zc);
  return { hFn, top: ytop };
}

// 廊桥
export function coveredBridge(root, s, deco) {
  const { x, L = 20, width = 5, deckY = 4.6, flat = 9.5, name } = s;
  const ctx = root.child(x, 0, 0, 0);
  const hFn = (z) => {
    const az = Math.abs(z);
    if (az <= flat) return deckY;
    return lerp(deckY, BANK, Math.min(1, (az - flat) / (L - flat)));
  };
  const yb = -1.6, top = deckY - 0.6;
  const outline = [
    [-L, yb], [-HW, yb], [-HW, top], [-8.5, top], [-8.5, yb], [-6.5, yb], [-6.5, top], [6.5, top], [6.5, yb], [8.5, yb], [8.5, top], [HW, top], [HW, yb], [L, yb],
    ...steppedProfile(hFn, -L, L, 0.2, flat),
  ];
  ctx.add('stone', extrudeZY(outline, width), null, STONE);
  // 分水尖
  for (const sz of [-1, 1])
    for (const sx of [-1, 1]) {
      ctx.add('stone', new THREE.CylinderGeometry(1, 1, 1, 3), T(sx * (width / 2 + 0.5), yb + (top - yb) / 2, sz * 7.5, sx * Math.PI / 2, 0, 0, 1.1, top - yb, 1), STONE);
    }
  // 廊
  const cols = 9;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < cols; i++) {
      const z = lerp(-flat + 0.3, flat - 0.3, i / (cols - 1));
      column(ctx, sx * (width / 2 - 0.2), deckY, z, 3.0, 0.12, 'woodRed');
      if (i < cols - 1) {
        const z2 = lerp(-flat + 0.3, flat - 0.3, (i + 1) / (cols - 1));
        railing(ctx, sx * (width / 2 - 0.2), z, sx * (width / 2 - 0.2), z2, deckY + 0.05, 0.75, { tilt: sx * 0.3, postMat: 'woodRed' });
        ctx.beam('wood', V3(sx * (width / 2 - 0.45), deckY + 0.45, z), V3(sx * (width / 2 - 0.45), deckY + 0.45, z2), 0.45, 0.06);
        if (deco && i % 2 === 0) deco.lanterns.push({ p: new THREE.Vector3(sx * (width / 2 - 0.2), deckY + 2.5, (z + z2) / 2).applyMatrix4(ctx.m), s: 0.8, type: 0 });
      }
    }
    ctx.beam('woodRed', V3(sx * (width / 2 - 0.2), deckY + 3.0, -flat), V3(sx * (width / 2 - 0.2), deckY + 3.0, flat), 0.22, 0.3);
  }
  for (let i = 0; i < cols; i++) {
    const z = lerp(-flat + 0.3, flat - 0.3, i / (cols - 1));
    ctx.beam('woodRed', V3(-width / 2, deckY + 3.0, z), V3(width / 2, deckY + 3.0, z), 0.2, 0.25);
  }
  gableRoof(ctx, 0, deckY + 3.05, 0, flat + 1.2, width / 2 + 1.0, 1.8, { ry: Math.PI / 2, endLift: 0.5 });
  hipRoof(ctx, 0, deckY + 4.6, 0, 2.6, 2.2, 1.8, { lift: 0.8, flare: 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) column(ctx, sx * 1.6, deckY + 3.0, sz * 1.3, 1.7, 0.1, 'woodRed');
  addBridge({ x0: x - width / 2 + 0.55, x1: x + width / 2 - 0.55, z0: -L, z1: L, h: (X, Z) => hFn(Z) });
  if (name) addLandmark(name, x, 0);
}

// 虹桥：《清明上河图》中的木构编梁拱桥
export function rainbowBridge(root, s, deco) {
  const { x, L = 21, width = 9, name } = s;
  const ctx = root.child(x, 0, 0, 0);
  const hw = width / 2;
  const deck = (z) => BANK + 4.7 * (1 - Math.pow(Math.min(1, Math.abs(z) / L), 2));
  const Ra = 11.6;
  const arch = (z) => 0.2 + 5.3 * (1 - (z / Ra) * (z / Ra));
  // 桥面（上、下、侧）
  const N = 40;
  ctx.add('woodLight', gridGeo(6, N, (u, v) => { const z = lerp(-L, L, v); return [lerp(-hw, hw, u), deck(z) + 0.02, z]; }, null, true), null, new THREE.Color(0xc9b08a));
  ctx.add('woodDark', gridGeo(4, N, (u, v) => { const z = lerp(-L, L, v); return [lerp(-hw, hw, u), deck(z) - 0.35, z]; }, null, false));
  for (const sx of [-1, 1]) ctx.add('woodDark', gridGeo(N, 1, (u, v) => { const z = lerp(-L, L, u); return [sx * hw, deck(z) + 0.02 - 0.37 * v, z]; }, null, null));
  // 石砌桥台
  for (const sz of [-1, 1]) {
    const pts = [];
    const zA = sz * (HW - 1.2), zB = sz * L;
    pts.push([zA, -1.6], [zB, -1.6]);
    for (let i = 0; i <= 10; i++) {
      const z = lerp(zB, zA, i / 10);
      pts.push([z, Math.min(deck(z) - 0.36, Math.abs(z) > HW + 0.8 ? 99 : 1.2) ]);
    }
    const clean = pts.map((p) => [p[0], Math.min(p[1], deck(p[0]) - 0.36)]);
    ctx.add('stone', extrudeZY(clean.map((p) => [p[0], p[1]]), width + 0.6), null, STONE);
  }
  // 编梁拱骨：两套交错的直梁系统
  const ribs = 11;
  const sysA = [-Ra, -Ra * 0.55, 0, Ra * 0.55, Ra].map((z) => [z, arch(z)]);
  const sysB = [-Ra * 0.78, -Ra * 0.28, Ra * 0.28, Ra * 0.78].map((z) => [z, arch(z) + 0.28]);
  sysB.unshift([-Ra * 0.99, arch(-Ra * 0.99) + 0.1]);
  sysB.push([Ra * 0.99, arch(Ra * 0.99) + 0.1]);
  const woodC = new THREE.Color(0x9c7a58);
  for (let i = 0; i < ribs; i++) {
    const rx = lerp(-hw + 0.4, hw - 0.4, i / (ribs - 1));
    const sys = i % 2 === 0 ? sysA : sysB;
    for (let k = 0; k < sys.length - 1; k++) {
      ctx.beam('woodLight', V3(rx, sys[k][1], sys[k][0]), V3(rx, sys[k + 1][1], sys[k + 1][0]), 0.34, 0.36, woodC);
    }
  }
  // 横木
  for (const sys of [sysA, sysB]) for (const [z, y] of sys) ctx.cyl('woodLight', -hw - 0.3, y + 0.05, z, 0.2, width + 0.6, 8, woodC, { rz: -Math.PI / 2 });
  // 竖向支撑
  for (let k = -5; k <= 5; k++) {
    const z = k * (Ra / 5.5);
    const ya = arch(z) + 0.3, yd = deck(z) - 0.36;
    if (yd - ya > 0.3) for (const rx of [-hw + 0.6, 0, hw - 0.6]) ctx.boxB('woodDark', rx, ya, z, 0.2, yd - ya, 0.2);
  }
  // 栏杆
  const segs = 14;
  for (const sx of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const za = lerp(-L + 0.5, L - 0.5, i / segs), zb = lerp(-L + 0.5, L - 0.5, (i + 1) / segs);
      const ya = deck(za), yb = deck(zb);
      ctx.boxB('woodDark', sx * (hw - 0.1), ya, za, 0.16, 1.15, 0.16);
      ctx.beam('woodDark', V3(sx * (hw - 0.1), ya + 1.1, za), V3(sx * (hw - 0.1), yb + 1.1, zb), 0.12, 0.1);
      ctx.beam('woodDark', V3(sx * (hw - 0.1), ya + 0.1, za), V3(sx * (hw - 0.1), yb + 0.1, zb), 0.1, 0.08);
      const mid = V3(sx * (hw - 0.1), (ya + yb) / 2 + 0.6, (za + zb) / 2);
      const len = Math.hypot(zb - za, yb - ya);
      const c2 = ctx.child(mid.x, mid.y, mid.z, Math.PI / 2, 0, 0);
      c2.add('rail', new THREE.PlaneGeometry(len, 0.85), T(0, 0, 0, 0, 0, Math.atan2(yb - ya, zb - za) * -1), null, { uvRepeat: [Math.round(len / 1.4), 1] });
      c2.add('rail', new THREE.PlaneGeometry(len, 0.85), T(0, 0, -0.01, Math.PI, 0, Math.atan2(yb - ya, zb - za)), null, { uvRepeat: [Math.round(len / 1.4), 1] });
    }
  }
  // 桥头华表（立柱与木鹤）
  for (const sz of [-1, 1])
    for (const sx of [-1, 1]) {
      const px = sx * (hw + 0.6), pz = sz * (L - 1);
      ctx.cyl('woodDark', px, BANK, pz, 0.14, 9, 8);
      ctx.box('woodDark', px, BANK + 7.6, pz, 1.4, 0.14, 0.14);
      ctx.sphere('plaster', px, BANK + 9.25, pz, 0.22, 0.14, 0.34, new THREE.Color(0xf5f5f0));
      ctx.cyl('plaster', px, BANK + 9.25, pz + 0.25, 0.04, 0.35, 5, new THREE.Color(0xf5f5f0), { rx: 1.0 });
    }
  // 桥上摊贩（伞与桌）
  const r = new RNG(95);
  const stalls = [];
  for (const sx of [-1, 1])
    for (const zz of [-9, -4.5, 4.5, 9]) {
      if (r.chance(0.2)) continue;
      const y = deck(zz);
      const px = sx * (hw - 1.1);
      ctx.boxB('wood', px, y, zz, 0.9, 0.75, 1.4);
      for (let g = 0; g < 4; g++) ctx.sphere('paint', px + r.range(-0.25, 0.25), y + 0.85, zz + r.range(-0.5, 0.5), 0.14, 0.1, 0.14, r.pick([0xc84a2a, 0xe0b040, 0x6a9a4a, 0xf0e0c0]));
      if (deco) deco.umbrellas.push({ p: new THREE.Vector3(px, y, zz).applyMatrix4(ctx.m), r: 1.3, color: r.pick([0xe8dcc0, 0xd9c79a, 0xc9b27a]) });
      if (deco) deco.vendors.push({ x: x + px - sx * 0.8, z: zz, face: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
      stalls.push({ x0: px - 0.6, x1: px + 0.6, z0: zz - 0.9, z1: zz + 0.9 });
    }
  addBridge({
    x0: x - hw + 0.4, x1: x + hw - 0.4, z0: -L, z1: L,
    h: (X, Z) => deck(Z),
    blocked: (X, Z, rr) => stalls.some((st) => X - x > st.x0 - rr && X - x < st.x1 + rr && Z > st.z0 - rr && Z < st.z1 + rr),
  });
  if (name) addLandmark(name, x, 0);
  return { deck };
}
