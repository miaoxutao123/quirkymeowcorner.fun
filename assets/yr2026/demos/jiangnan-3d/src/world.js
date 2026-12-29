// 世界布局：所有建造都在“规范空间”中完成（河道沿 x 轴、中心 z=0），
// 最终通过 z += rz(x) 的弯曲变换得到蜿蜒的河道。
import { smoothstep, lerp, fbm, clamp } from './util.js';

export const HW = 11; // 河道半宽
export const BANK = 1.5; // 岸高（水面 y=0）
export const TOWN_X0 = -330; // 石砌驳岸范围
export const TOWN_X1 = 178;
export const WALL_X = -190; // 城墙中心
export const WALL_T = 12; // 城墙厚度
export const BOUNDS = { x0: -300, x1: 300, z0: -135, z1: 135 };

// 支流（南岸，垂直于主河）
export const CANAL = { x: -60, hw: 4, z0: HW, z1: 170 };

// 街巷（规范空间 z 范围）
export const Z = {
  wfN: [-15, -11], // 北岸临河街
  rowA: [-26, -15],
  laneN: [-31, -26],
  rowB: [-43, -31],
  rowC: [11, 20], // 南岸枕河人家
  mainS: [20, 28], // 南岸大街
  rowD: [28, 40],
  laneS: [40, 45],
  rowE: [45, 57],
};

// 河道中心线
export function rz(x) {
  return 10 * Math.sin(x * 0.006) + 3.5 * Math.sin(x * 0.017 + 1.0);
}
export function rzd(x) {
  return 0.06 * Math.cos(x * 0.006) + 0.0595 * Math.cos(x * 0.017 + 1.0);
}
export function angleAt(x) {
  return Math.atan(rzd(x));
}

export function townMask(x) {
  return smoothstep(TOWN_X0 - 25, TOWN_X0, x) * (1 - smoothstep(TOWN_X1, TOWN_X1 + 25, x));
}

export function inCanal(x, z) {
  return x > CANAL.x - CANAL.hw && x < CANAL.x + CANAL.hw && z > HW - 0.5 && z < CANAL.z1;
}

// 山丘：宝塔山等
const HILLS = [
  { x: -40, z: -300, r: 70, h: 48 },
  { x: 160, z: -330, r: 90, h: 60 },
  { x: -260, z: 280, r: 100, h: 55 },
  { x: 90, z: 300, r: 80, h: 40 },
  { x: 420, z: -200, r: 120, h: 70 },
  { x: -480, z: -160, r: 120, h: 80 },
];

// 地形高度（规范空间，不含桥）
export function terrainHeight(x, z) {
  const az = Math.abs(z);
  if (az < HW) return -2.2;
  if (inCanal(x, z)) return -2.2;
  const town = townMask(x);
  // 郊野自然驳岸
  const s = smoothstep(HW, HW + 7, az);
  let h = lerp(lerp(-0.9, BANK, s), BANK, town);
  // 远处起伏
  const far = smoothstep(85, 220, az) + smoothstep(330, 520, Math.abs(x)) * smoothstep(30, 90, az);
  if (far > 0) {
    let d = (fbm(x * 0.006 + 11.3, z * 0.006 - 4.1, 4) - 0.35) * 42;
    // 低洼成湖只出现在远处，近处田地不被淹没
    if (d < 0) d *= smoothstep(160, 280, az);
    h += far * d;
  }
  for (const hl of HILLS) {
    const dx = x - hl.x, dz = z - hl.z;
    const d2 = (dx * dx + dz * dz) / (hl.r * hl.r);
    if (d2 < 9) h += hl.h * Math.exp(-d2 * 1.4) * (0.85 + 0.3 * fbm(x * 0.03, z * 0.03, 2));
  }
  // 郊野田地微低
  if (x > TOWN_X1 + 10 && az > 24 && az < 140) h -= 0.25 * smoothstep(TOWN_X1 + 10, TOWN_X1 + 30, x);
  return h;
}

// ---------------- 碰撞与桥梁 ----------------
export const colliders = [];
const CELL = 16;
const grid = new Map();
function cellKey(ix, iz) {
  return ix * 100003 + iz;
}
export function addCollider(x0, x1, z0, z1, top = 99) {
  const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top };
  colliders.push(c);
  for (let ix = Math.floor(c.x0 / CELL); ix <= Math.floor(c.x1 / CELL); ix++)
    for (let iz = Math.floor(c.z0 / CELL); iz <= Math.floor(c.z1 / CELL); iz++) {
      const k = cellKey(ix, iz);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(c);
    }
  return c;
}

export const bridges = [];
// 桥：矩形足迹 + 桥面高度函数 h(x,z)
export function addBridge(b) {
  bridges.push(b);
  return b;
}

export function bridgeAt(x, z) {
  for (const b of bridges) {
    if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return b;
  }
  return null;
}

// 行走高度（含桥）
export function groundHeight(x, z) {
  const b = bridgeAt(x, z);
  if (b) return b.h(x, z);
  return terrainHeight(x, z);
}

export function isBlocked(x, z, r = 0.35, y = BANK) {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return true;
  const b = bridgeAt(x, z);
  if (!b && terrainHeight(x, z) < 0.35) return true;
  if (!b && Math.abs(z) < HW + r && townMask(x) > 0.5) return true;
  if (b && b.blocked && b.blocked(x, z, r)) return true;
  const ix0 = Math.floor((x - r) / CELL), ix1 = Math.floor((x + r) / CELL);
  const iz0 = Math.floor((z - r) / CELL), iz1 = Math.floor((z + r) / CELL);
  for (let ix = ix0; ix <= ix1; ix++)
    for (let iz = iz0; iz <= iz1; iz++) {
      const list = grid.get(cellKey(ix, iz));
      if (!list) continue;
      for (const c of list) {
        if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r && y < c.top) return true;
      }
    }
  return false;
}

// 世界 <-> 规范空间
export function toWorld(x, y, z, out) {
  out.set(x, y, z + rz(x));
  return out;
}
export function toCanon(X, Z) {
  return { x: X, z: Z - rz(X) };
}

// 地图注记（小地图用）
export const landmarks = [];
export function addLandmark(name, x, z) {
  landmarks.push({ name, x, z });
}

export { clamp };
