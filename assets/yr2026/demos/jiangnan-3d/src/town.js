// 城镇布局：沿河街巷、枕河人家、店铺酒楼、城墙城门、鼓楼、寺院、宝塔、郊野村舍
import * as THREE from 'three';
import { T, V3 } from './batch.js';
import { building, hall, pagoda, pavilion, gableRoof, hipRoof, railing, column, hSign, doorAt, extrudeZY } from './architecture.js';
import { stoneArchBridge, coveredBridge, rainbowBridge } from './bridges.js';
import { buildEmbankments, riverSteps, paveRect, curb, fields } from './terrain.js';
import { HW, BANK, Z, CANAL, WALL_X, WALL_T, TOWN_X1, addCollider, addLandmark, terrainHeight, addBridge } from './world.js';
import { RNG, lerp } from './util.js';

export const BRIDGES = { cover: -135, stone: -30, rainbow: 95 };
const CITY_X0 = -298, CITY_X1 = WALL_X - WALL_T / 2 - 1; // 城内
const OUT_X0 = WALL_X + WALL_T / 2 + 1, OUT_X1 = TOWN_X1 - 5; // 城外

export function buildTown(ctx, deco) {
  const rng = new RNG(1127);
  const net = { streets: [], links: [] };

  // ---------- 桥 ----------
  coveredBridge(ctx, { x: BRIDGES.cover, name: '廊桥' }, deco);
  stoneArchBridge(ctx, { x: BRIDGES.stone, name: '拱宸桥' });
  rainbowBridge(ctx, { x: BRIDGES.rainbow, name: '虹桥' }, deco);
  // 支流上的小拱桥（沿 x 跨越）
  stoneArchBridge(ctx, { x: CANAL.x, zc: 24, L: 8.5, width: 7, ytop: 3.4, R: 3.9, cy: -0.9, alongX: true });
  stoneArchBridge(ctx, { x: CANAL.x, zc: 42.5, L: 7.5, width: 4.2, ytop: 3.1, R: 3.7, cy: -0.9, alongX: true });
  addLandmark('支流', CANAL.x, 90);

  // ---------- 驳岸 ----------
  buildEmbankments(ctx);

  // ---------- 排除区间 ----------
  const excl = [
    { a: BRIDGES.cover - 7, b: BRIDGES.cover + 7, rows: 'AC' },
    { a: BRIDGES.stone - 7.5, b: BRIDGES.stone + 7.5, rows: 'AC' },
    { a: BRIDGES.rainbow - 10, b: BRIDGES.rainbow + 10, rows: 'AC' },
    { a: CANAL.x - 8.5, b: CANAL.x + 8.5, rows: 'CDE' },
    { a: 12, b: 30, rows: 'A' }, // 临河广场
    { a: -283, b: -266, rows: 'CD' }, // 鼓楼
    { a: -262, b: -226, rows: 'B' }, // 寺院
  ];
  const rows = {
    A: { z: Z.rowA, face: 1, kind: 'A' },
    B: { z: Z.rowB, face: 1, kind: 'B' },
    C: { z: Z.rowC, face: 1, kind: 'C', waterBack: true },
    D: { z: Z.rowD, face: -1, kind: 'D' },
    E: { z: Z.rowE, face: -1, kind: 'E' },
  };
  const alleys = { A: [], B: [], C: [], D: [], E: [] };
  let signCursor = 4;
  const special = [
    { row: 'D', x: 40, sign: 0, huanmen: true, w: 13 }, // 孙羊正店
    { row: 'D', x: 112, sign: 1, huanmen: true, w: 11 }, // 十千脚店
    { row: 'A', x: -60, sign: 2, w: 12 }, // 久住王员外家
    { row: 'D', x: -12, sign: 3, w: 9 }, // 赵太丞家
    { row: 'D', x: -95, sign: 4, w: 10 }, // 刘家上色沉檀拣香
    { row: 'A', x: 60, sign: 10, w: 12 }, // 枕河茶楼
    { row: 'C', x: 128, sign: 11, w: 10 }, // 临水客栈
  ];

  for (const key of Object.keys(rows)) {
    const R = rows[key];
    for (const [X0, X1] of [[CITY_X0, CITY_X1], [OUT_X0, OUT_X1]]) {
      let x = X0 + rng.range(0, 1.5);
      let sinceAlley = 0;
      while (x < X1 - 5) {
        // 排除区
        const ex = excl.find((e) => e.rows.includes(key) && x + 5 > e.a && x < e.b);
        if (ex) {
          x = ex.b + 0.5;
          continue;
        }
        const sp = special.find((s) => s.row === key && Math.abs(s.x - (x + s.w / 2)) < 6 && !s.done);
        let w = sp ? sp.w : rng.range(6.2, 10.5);
        const nextEx = excl.find((e) => e.rows.includes(key) && e.a >= x && e.a < x + w);
        if (nextEx) w = nextEx.a - x - 0.3;
        if (x + w > X1) w = X1 - x;
        if (w < 5) {
          x += w + 0.5;
          continue;
        }
        const city = x < WALL_X;
        const spec = pickSpec(key, x + w / 2, w, R, rng, city);
        if (sp) {
          sp.done = true;
          spec.style = key === 'C' ? 'waterside-shop' : 'teahouse';
          spec.floors = key === 'C' ? 2 : 3;
          spec.roof = 'hip';
          spec.hSign = sp.sign;
          spec.banner = 0;
          spec.huanmen = !!sp.huanmen;
          spec.vSign = key === 'D' ? 1 : undefined;
          if (sp.sign === 3) { spec.floors = 2; spec.style = 'shop'; spec.roof = 'gable'; spec.banner = 3; spec.vSign = 2; }
          if (sp.sign === 4) { spec.floors = 2; spec.style = 'shop'; spec.roof = 'horse'; spec.banner = undefined; spec.vSign = 7; }
          if (sp.sign === 2) { spec.banner = 6; }
        } else if (spec.style === 'shop' || spec.style === 'teahouse' || spec.style === 'waterside-shop') {
          spec.hSign = signCursor++ % 16;
          if (spec.hSign < 5) spec.hSign += 5;
        }
        const zz0 = R.z[0], zz1 = R.z[1];
        const depth = zz1 - zz0 - (R.waterBack ? 0 : rng.range(0, 1.2));
        const front = R.face > 0 ? zz1 : zz0;
        const cz = front - R.face * depth / 2;
        const cx = x + w / 2;
        spec.w = w - 0.1;
        spec.d = depth;
        spec.rng = rng;
        const bctx = ctx.child(cx, BANK, cz, R.face > 0 ? 0 : Math.PI);
        building(bctx, spec, deco);
        addCollider(x, x + w, zz0 + (R.face > 0 ? zz1 - zz0 - depth : 0), zz0 + (R.face > 0 ? zz1 - zz0 : depth));
        x += w;
        sinceAlley++;
        if (sinceAlley >= 2 && rng.chance(0.45)) {
          const aw = 2.8;
          alleys[key].push(x + aw / 2);
          x += aw;
          sinceAlley = 0;
        } else x += 0.05;
      }
    }
  }

  // ---------- 街巷铺装与路网 ----------
  const P = (xa, xb, za, zb, c) => paveRect(ctx, xa, xb, za, zb, BANK + 0.02, 'paving', c);
  const segsOut = (xa, xb) => [[xa, xb]];
  // 北岸临河街（城外）
  P(OUT_X0 - 1, TOWN_X1, Z.wfN[0], Z.wfN[1] - 0.6);
  P(CITY_X0 - 2, CITY_X1 + 1, Z.wfN[0], Z.wfN[1] - 0.6);
  P(CITY_X0 - 2, TOWN_X1, Z.laneN[0], Z.laneN[1]);
  // 南岸大街（支流处断开）
  P(CITY_X0 - 4, CANAL.x - CANAL.hw, Z.mainS[0], Z.mainS[1]);
  P(CANAL.x + CANAL.hw, TOWN_X1 + 2, Z.mainS[0], Z.mainS[1]);
  P(CITY_X0 - 2, CANAL.x - CANAL.hw, Z.laneS[0], Z.laneS[1]);
  P(CANAL.x + CANAL.hw, TOWN_X1, Z.laneS[0], Z.laneS[1]);
  // 临街屋排整带铺地：屋间空隙成为小巷或小场地
  const PL = (xa, xb, za, zb) => paveRect(ctx, xa, xb, za, zb, BANK + 0.012, 'paving');
  for (const [a, b] of [[OUT_X0, OUT_X1], [CITY_X0, CITY_X1]]) {
    PL(a, b, Z.rowA[0], Z.rowA[1]);
    for (const zr of [Z.rowC, Z.rowD]) {
      if (a < CANAL.x && b > CANAL.x) {
        PL(a, CANAL.x - CANAL.hw, zr[0], zr[1]);
        PL(CANAL.x + CANAL.hw, b, zr[0], zr[1]);
      } else PL(a, b, zr[0], zr[1]);
    }
  }
  // 路缘
  for (const [a, b] of [[OUT_X0, TOWN_X1], [CITY_X0, CITY_X1]]) curb(ctx, a, b, Z.wfN[0]);
  // 桥头广场
  for (const bx of [BRIDGES.cover, BRIDGES.stone, BRIDGES.rainbow]) {
    const hw = bx === BRIDGES.rainbow ? 10 : 7.5;
    P(bx - hw, bx + hw, Z.rowA[0] + 3, Z.wfN[0]);
    P(bx - hw, bx + hw, Z.rowC[0], Z.rowC[1]);
  }
  // 临河广场
  P(12, 30, Z.rowA[0], Z.wfN[0]);
  // 小巷
  for (const x of alleys.A) P(x - 1.3, x + 1.3, Z.laneN[1], Z.wfN[0]);
  for (const x of alleys.B) P(x - 1.3, x + 1.3, Z.rowB[0], Z.laneN[0]);
  for (const x of alleys.C) P(x - 1.3, x + 1.3, Z.rowC[0] + 0.3, Z.rowC[1]);
  for (const x of alleys.D) P(x - 1.3, x + 1.3, Z.mainS[1], Z.laneS[0]);
  for (const x of alleys.E) P(x - 1.3, x + 1.3, Z.laneS[1], Z.rowE[1]);
  // 支流两侧小道
  for (const sx of [-1, 1]) P(CANAL.x + sx * CANAL.hw + (sx > 0 ? 0 : -3.5), CANAL.x + sx * CANAL.hw + (sx > 0 ? 3.5 : 0), Z.rowC[0], Z.rowE[1]);

  // 河埠头
  for (const x of alleys.C) riverSteps(ctx, x - 1.0, 1, 1, deco);
  for (let x = OUT_X0 + 14; x < TOWN_X1 - 10; x += rng.range(24, 40)) {
    if (Object.values(BRIDGES).some((b) => Math.abs(b - x) < 14)) continue;
    riverSteps(ctx, x, -1, rng.chance(0.5) ? 1 : -1, deco);
    deco.stepsN.push(x);
  }

  // ---------- 路网（行人） ----------
  const S = (id, z, x0, x1, w) => net.streets.push({ id, z, x0, x1, w });
  S('wfN', -13.2, OUT_X0, TOWN_X1 + 1, 2.2);
  S('wfNc', -13.2, CITY_X0, CITY_X1, 2.0);
  S('laneN', -28.5, OUT_X0, TOWN_X1 - 4, 1.6);
  S('laneNc', -28.5, CITY_X0, CITY_X1, 1.6);
  S('main', 24, CITY_X0, TOWN_X1 + 110, 3.0);
  S('laneS', 42.5, CITY_X0, TOWN_X1 - 4, 1.6);
  const L = (x, from, to, w = 0.5, zEnd) => net.links.push({ x, from, to, w, zEnd });
  for (const x of alleys.A) L(x, x < WALL_X ? 'wfNc' : 'wfN', x < WALL_X ? 'laneNc' : 'laneN');
  for (const x of alleys.D) L(x, 'main', 'laneS');
  for (const x of alleys.C) L(x, 'main', null, 0.4, 12.2);
  for (const bx of [BRIDGES.cover, BRIDGES.stone, BRIDGES.rainbow]) L(bx, 'wfN', 'main', bx === BRIDGES.rainbow ? 1.8 : 1.3);
  L(CANAL.x + CANAL.hw + 1.6, 'main', 'laneS', 0.5);

  // ---------- 城墙、城门、水门 ----------
  cityWall(ctx, deco);

  // ---------- 鼓楼 ----------
  drumTower(ctx, -275, deco);

  // ---------- 寺院 ----------
  {
    const t = ctx.child(-244, BANK, -38, 0);
    hall(t, { w: 16, d: 10, h: 4.6, bays: 5, platform: 1.3, deco, plaque: 16 });
    addCollider(-254, -234, -45, -31);
    // 香炉
    const c = ctx.child(-244, BANK, -26.5, 0);
    c.cyl('gold', 0, 0.35, 0, 0.5, 0.8, 10, 0x6a5a3a);
    c.cyl('stone', 0, 0, 0, 0.9, 0.35, 10);
    deco.smokes.push(new THREE.Vector3(-244, BANK + 1.5, -26.5));
    for (const sx of [-1, 1]) deco.trees.push({ type: 'camphor', x: -244 + sx * 11, z: -30, s: 1.25 });
  }

  // ---------- 临河广场：亭 ----------
  {
    const c = ctx.child(21, BANK, -19.5, 0);
    pavilion(c, { r: 2.3 });
    addCollider(18.5, 23.5, -22, -17);
    deco.trees.push({ type: 'camphor', x: 14.5, z: -22.5, s: 1.1 });
    deco.trees.push({ type: 'peach', x: 27.5, z: -22, s: 1 });
    addLandmark('临河亭', 21, -19.5);
  }

  // ---------- 牌坊 ----------
  paifang(ctx, TOWN_X1 - 2, 24, deco);

  // ---------- 街市摊位 ----------
  for (let x = OUT_X0 + 6; x < TOWN_X1 - 6; x += rng.range(7, 13)) {
    if (Math.abs(x - CANAL.x) < 10) continue;
    for (const [zs, face] of [[Z.mainS[0] + 1.1, 0], [Z.mainS[1] - 1.1, Math.PI]]) {
      if (!rng.chance(0.38)) continue;
      stall(ctx, x, zs, face, rng, deco);
    }
  }
  for (let x = CITY_X0 + 8; x < CITY_X1 - 6; x += rng.range(8, 14)) {
    if (x > -285 && x < -264) continue;
    if (rng.chance(0.4)) stall(ctx, x, Z.mainS[0] + 1.1, 0, rng, deco);
  }
  // 临河街摊位
  for (let x = OUT_X0 + 10; x < TOWN_X1 - 6; x += rng.range(12, 22)) {
    if (Object.values(BRIDGES).some((b) => Math.abs(b - x) < 9)) continue;
    if (rng.chance(0.4)) stall(ctx, x, Z.wfN[0] + 0.9, Math.PI, rng, deco);
  }
  // 桥头广场摊位
  for (const bx of Object.values(BRIDGES)) {
    for (const sx of [-1, 1]) {
      stall(ctx, bx + sx * 5.5, Z.mainS[0] - 2.5, 0, rng, deco);
      stall(ctx, bx + sx * 5.2, Z.wfN[0] - 3.0, Math.PI, rng, deco);
    }
  }

  // ---------- 晾衣竹竿 ----------
  for (let i = 0; i < 26; i++) {
    const x = lerp(OUT_X0, TOWN_X1 - 8, rng.next());
    const zc = rng.chance(0.5) ? [Z.laneN[0] + 0.1, Z.laneN[1] - 0.1] : [Z.laneS[0] + 0.1, Z.laneS[1] - 0.1];
    const y = BANK + rng.range(3.6, 4.4);
    ctx.rod('woodLight', V3(x, y, zc[0]), V3(x + rng.range(-0.5, 0.5), y + 0.1, zc[1]), 0.035, 0xb8a060);
    const n = rng.int(2, 5);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const col = rng.pick([0x3b5a8a, 0xe8e0d0, 0xa33a30, 0x5a7a5a, 0xd8b060, 0x2a3040, 0x9a6ab0]);
      const hgt = rng.range(0.6, 1.1);
      ctx.plane('cloth', x, y - hgt / 2 - 0.05, lerp(zc[0], zc[1], t), rng.range(0.5, 0.8), hgt, Math.PI / 2, col);
    }
  }

  // ---------- 杂物：缸、筐、货堆 ----------
  const propsAt = (x, z, n) => {
    for (let k = 0; k < n; k++) {
      const px = x + rng.range(-1.5, 1.5), pz = z + rng.range(-0.6, 0.6);
      const t = rng.int(0, 3);
      if (t === 0) ctx.cyl('paint', px, BANK, pz, rng.range(0.3, 0.45), rng.range(0.6, 0.9), 10, 0x5a4636); // 酒缸
      else if (t === 1) ctx.cyl('thatch', px, BANK, pz, 0.35, 0.45, 8, 0xc8b080, { top: 1.2, open: false }); // 竹筐
      else if (t === 2) ctx.boxB('woodLight', px, BANK, pz, 0.8, 0.6, 0.6, 0xb09070); // 木箱
      else ctx.sphere('cloth', px, BANK + 0.3, pz, 0.45, 0.32, 0.35, 0xd8ccb0); // 麻袋
    }
  };
  // 码头货栈（虹桥东）
  for (let x = BRIDGES.rainbow + 14; x < TOWN_X1 - 4; x += rng.range(5, 9)) propsAt(x, Z.wfN[0] + 1.2, rng.int(2, 5));
  for (let i = 0; i < 40; i++) {
    const x = lerp(OUT_X0, TOWN_X1, rng.next());
    propsAt(x, Z.laneN[0] + 0.5, rng.int(1, 2));
  }

  // ---------- 植物 ----------
  // 北岸柳桃相间
  let k = 0;
  for (let x = CITY_X0; x < TOWN_X1 + 120; x += rng.range(7.5, 11)) {
    if (x > WALL_X - 8 && x < WALL_X + 8) continue;
    if (Object.values(BRIDGES).some((b) => Math.abs(b - x) < 7)) continue;
    if (deco.stepsN.some((s) => Math.abs(s - x) < 3)) continue;
    const outside = x > TOWN_X1;
    deco.trees.push({ type: k % 3 === 2 ? 'peach' : 'willow', x, z: outside ? -(HW + 4 + rng.range(0, 3)) : -(HW + 0.55), s: rng.range(0.85, 1.1), rot: -Math.PI / 2 });
    k++;
  }
  // 南岸郊外柳树
  for (let x = TOWN_X1 + 4; x < 330; x += rng.range(8, 14)) deco.trees.push({ type: rng.chance(0.75) ? 'willow' : 'peach', x, z: HW + 4 + rng.range(0, 3), s: rng.range(0.9, 1.2), rot: Math.PI / 2 });
  // 支流两岸
  for (let z = Z.rowE[1] + 3; z < CANAL.z1; z += rng.range(8, 12)) for (const sx of [-1, 1]) deco.trees.push({ type: rng.chance(0.7) ? 'willow' : 'peach', x: CANAL.x + sx * (CANAL.hw + 1.2), z, s: rng.range(0.8, 1.05) });
  // 屋后园林
  for (let i = 0; i < 160; i++) {
    const x = lerp(-295, TOWN_X1 - 5, rng.next());
    const north = rng.chance(0.5);
    const z = north ? -rng.range(46, 60) : rng.range(60, 72);
    if (Math.abs(x - CANAL.x) < 8) continue;
    deco.trees.push({ type: rng.weighted([['peach', 3], ['camphor', 2], ['bamboo', 3], ['willow', 1]]), x, z, s: rng.range(0.8, 1.2) });
  }

  // ---------- 郊野 ----------
  countryside(ctx, deco, rng, net);

  // ---------- 田地 ----------
  const canalSkip = (x) => Math.abs(x - CANAL.x) < 10;
  const farmSkip = (x, z) => deco.farms.some(([fx, fz]) => Math.abs(x - fx) < 24 && Math.abs(z - fz) < 16) || Math.hypot(x - 205, z + 26) < 12;
  fields(ctx, [
    { x0: TOWN_X1 + 14, x1: 330, z0: -132, z1: -30, skip: farmSkip },
    { x0: TOWN_X1 + 14, x1: 330, z0: 30, z1: 132, skip: farmSkip },
    { x0: -180, x1: TOWN_X1 + 10, z0: -135, z1: -64 },
    { x0: -180, x1: TOWN_X1 + 10, z0: 76, z1: 135, skip: canalSkip },
  ], rng);

  // ---------- 宝塔山 ----------
  {
    const px = -40, pz = -300;
    const py = terrainHeight(px, pz);
    const c = ctx.child(px, py - 0.5, pz, 0.3);
    pagoda(c, { levels: 7, deco });
    const t = ctx.child(px + 26, terrainHeight(px + 26, pz + 16) - 0.3, pz + 16, -0.4);
    hall(t, { w: 14, d: 9, h: 4.4, platform: 1.2 });
    addLandmark('宝塔', px, pz);
  }
  // 山林
  for (let i = 0; i < 900; i++) {
    const x = rng.range(-700, 700), z = (rng.chance(0.5) ? -1 : 1) * rng.range(95, 520);
    const h = terrainHeight(x, z);
    if (h < 3) continue;
    if (Math.hypot(x + 40, z + 300) < 16) continue;
    deco.trees.push({ type: rng.weighted([['pine', 4], ['camphor', 3], ['bamboo', 1]]), x, z, s: rng.range(0.9, 1.6), y: h });
  }
  return net;
}

function pickSpec(key, x, w, R, rng, city) {
  const s = { waterBack: !!R.waterBack };
  const nearBridge = Object.values(BRIDGES).some((b) => Math.abs(b - x) < 40);
  if (key === 'A') {
    s.style = rng.weighted([['shop', 45], ['house', nearBridge ? 15 : 35], ['teahouse', nearBridge || city ? 30 : 14]]);
    s.floors = s.style === 'teahouse' ? rng.int(2, 3) : rng.chance(0.7) ? 2 : 1;
  } else if (key === 'B' || key === 'E') {
    s.style = rng.weighted([['house', 80], ['shop', 20]]);
    s.floors = rng.int(1, 2);
  } else if (key === 'C') {
    s.style = rng.weighted([['waterside-shop', 60], ['waterside', 40]]);
    s.floors = 2;
  } else {
    s.style = rng.weighted([['shop', 50], ['teahouse', 28], ['house', 22]]);
    s.floors = s.style === 'teahouse' ? rng.int(2, 3) : 2;
  }
  if (s.floors < 1) s.floors = 1;
  if (s.style === 'teahouse') s.roof = 'hip';
  else if (s.style === 'house') s.roof = rng.chance(0.6) ? 'horse' : 'gable';
  else s.roof = rng.chance(0.25) ? 'horse' : 'gable';
  if (s.style === 'teahouse') s.banner = rng.pick([0, 1, 2, 5]);
  else if (s.style === 'shop' && rng.chance(0.3)) s.banner = rng.pick([3, 4, 5, 7]);
  if ((s.style === 'shop' || s.style === 'waterside-shop') && rng.chance(0.35)) s.vSign = rng.int(0, 15);
  return s;
}

// 摊位：桌 + 货 + 伞/棚
function stall(ctx, x, z, face, rng, deco) {
  const c = ctx.child(x, BANK, z, face);
  const kind = rng.int(0, 2);
  c.boxB('wood', 0, 0, 0, 1.6, 0.8, 0.8, 0xc8a882);
  for (let g = 0; g < 7; g++) {
    const col = rng.pick([0xc84a2a, 0xe0b040, 0x6a9a4a, 0xf0e0c0, 0x8a5a3b, 0x3f6d8a]);
    if (rng.chance(0.5)) c.sphere('paint', rng.range(-0.6, 0.6), 0.9, rng.range(-0.25, 0.25), 0.12, 0.09, 0.12, col);
    else c.cyl('paint', rng.range(-0.6, 0.6), 0.8, rng.range(-0.25, 0.25), 0.1, 0.18, 7, col);
  }
  c.cyl('thatch', 0.95, 0, 0.1, 0.25, 0.4, 8, 0xc8b080, { top: 1.2 });
  const pos = new THREE.Vector3(0, 0, 0).applyMatrix4(c.m);
  if (kind === 0) {
    deco.umbrellas.push({ p: pos, r: rng.range(1.4, 1.8), color: rng.pick([0xe8dcc0, 0xd9c79a, 0xc9b27a, 0xb8a070]) });
  } else {
    // 布棚
    for (const sx of [-1, 1]) c.cyl('woodLight', sx * 0.95, 0, -0.55, 0.04, 2.3, 5);
    for (const sx of [-1, 1]) c.cyl('woodLight', sx * 0.95, 0, 0.75, 0.04, 1.9, 5);
    c.add('cloth', new THREE.PlaneGeometry(2.2, 1.6), T(0, 2.15, 0.1, 0, -Math.PI / 2 + 0.25, 0), rng.pick([0xe8e0d0, 0x5a7aa0, 0xd8c8a0]));
  }
  const back = new THREE.Vector3(0, 0, -0.9).applyMatrix4(c.m);
  deco.vendors.push({ x: back.x, z: back.z, face: face });
  const hw = Math.abs(Math.cos(face)) > 0.5 ? [0.95, 0.5] : [0.5, 0.95];
  addCollider(pos.x - hw[0], pos.x + hw[0], pos.z - hw[1], pos.z + hw[1], BANK + 2.5);
}

// 城墙 + 城门楼 + 水门
function cityWall(ctx, deco) {
  const x = WALL_X, t = WALL_T;
  const top = BANK + 9;
  const gz = 24, gw = 3.2, gH = BANK + 4.2;
  const pts = [[-135, 0.4], [-HW, 0.4], [-HW, -1.6], [-8, -1.6], [-8, 0]];
  for (let i = 1; i < 20; i++) {
    const a = Math.PI - (i / 20) * Math.PI;
    pts.push([Math.cos(a) * 8, Math.sin(a) * 8]);
  }
  pts.push([8, 0], [8, -1.6], [HW, -1.6], [HW, 0.4], [gz - gw, 0.4], [gz - gw, gH]);
  for (let i = 1; i < 14; i++) {
    const a = Math.PI - (i / 14) * Math.PI;
    pts.push([gz + Math.cos(a) * gw, gH + Math.sin(a) * gw]);
  }
  pts.push([gz + gw, gH], [gz + gw, 0.4], [135, 0.4], [135, top], [-135, top]);
  ctx.add('brick', extrudeZY(pts, t), T(x, 0, 0), 0xd8d4cc);
  // 城门券与门扇
  const c = ctx.child(x, 0, 0, 0);
  const ring = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; ring.push([gz + Math.cos(a) * (gw + 0.6), gH + Math.sin(a) * (gw + 0.6)]); }
  for (let i = 14; i >= 0; i--) { const a = Math.PI - (i / 14) * Math.PI; ring.push([gz + Math.cos(a) * gw, gH + Math.sin(a) * gw]); }
  c.add('stone', extrudeZY(ring, t + 0.2), null, 0xc8c4bc);
  for (const sz of [-1, 1]) doorAt(c, t / 2 - 1.2, BANK, gz + sz * (gw - 0.12), 2.2, 4.4, sz > 0 ? Math.PI : 0, 2, false);
  paveRect(ctx, x - t / 2 - 1, x + t / 2 + 1, gz - gw, gz + gw, BANK + 0.02);
  // 垛口
  for (let z = -134; z < 134; z += 1.3) {
    if (Math.abs(z - gz) < 7.5 && false) continue;
    for (const sx of [-1, 1]) c.boxB('brick', sx * (t / 2 - 0.25), top, z, 0.5, 0.7 + ((Math.round(z / 1.3) % 2) ? 0.55 : 0), 1.25, 0xd0ccc4);
  }
  c.boxB('stone', 0, top - 0.05, 0, t - 0.2, 0.08, 268, 0xa8a49c);
  // 城门楼
  const tower = ctx.child(x, top, gz, Math.PI / 2);
  hall(tower, { w: 15, d: 8, h: 4.2, bays: 5, platform: 0, doubleEave: true, deco, gallery: true, plaque: 19 });
  // 水门上的小楼
  const wt = ctx.child(x, top, 0, Math.PI / 2);
  hall(wt, { w: 9, d: 6, h: 3.4, bays: 3, platform: 0, wallColor: 0xa8503e });
  // 碰撞
  addCollider(x - t / 2, x + t / 2, -135, -HW);
  addCollider(x - t / 2, x + t / 2, HW, gz - gw);
  addCollider(x - t / 2, x + t / 2, gz + gw, 135);
  addLandmark('城门', x, gz);
  deco.gate = { x, z: gz };
}

// 鼓楼（跨街的砖台 + 楼阁）
function drumTower(ctx, x, deco) {
  const zc = 24, w = 14, dz = 12, h = 7.5;
  const gw = 3.0, gH = BANK + 3.2;
  const pts = [[zc - dz / 2, 0.4], [zc - gw, 0.4], [zc - gw, gH]];
  for (let i = 1; i < 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    pts.push([zc + Math.cos(a) * gw, gH + Math.sin(a) * gw]);
  }
  pts.push([zc + gw, gH], [zc + gw, 0.4], [zc + dz / 2, 0.4], [zc + dz / 2, BANK + h], [zc - dz / 2, BANK + h]);
  ctx.add('brick', extrudeZY(pts, w), T(x, 0, 0), 0xc8b8a8);
  const c = ctx.child(x, BANK + h, zc, Math.PI / 2);
  for (const sz of [-1, 1]) railing(c, -dz / 2 + 0.3, sz * (w / 2 - 0.3), dz / 2 - 0.3, sz * (w / 2 - 0.3), 0, 0.9, { postMat: 'woodRed' });
  hall(c, { w: 9, d: 7, h: 3.8, bays: 3, platform: 0, doubleEave: true, deco, plaque: 18 });
  addCollider(x - w / 2, x + w / 2, zc - dz / 2, zc - gw);
  addCollider(x - w / 2, x + w / 2, zc + gw, zc + dz / 2);
  addLandmark('鼓楼', x, zc);
}

// 牌坊
function paifang(ctx, x, z, deco) {
  const c = ctx.child(x, BANK, z, Math.PI / 2);
  const xs = [-4.6, -1.8, 1.8, 4.6];
  for (const cx of xs) {
    c.boxB('stone', cx, 0, 0, 0.9, 0.9, 1.6, 0xc8c4bc);
    column(c, cx, 0.2, 0, 6.2 - (Math.abs(cx) > 3 ? 1.2 : 0), 0.22, 'woodRed');
  }
  c.boxB('woodRed', 0, 5.6, 0, 3.8, 0.45, 0.4);
  c.boxB('paint', 0, 5.1, 0, 3.8, 0.3, 0.42, 0x2f6f7a);
  hSign(c, 0, 4.55, 0.24, 2.6, 0.62, 0, 17);
  hSign(c, 0, 4.55, -0.24, 2.6, 0.62, Math.PI, 17);
  for (const s of [-1, 1]) {
    c.boxB('woodRed', s * 3.2, 4.4, 0, 2.9, 0.35, 0.36);
    gableRoof(c, s * 3.2, 5.1, 0, 1.8, 1.1, 0.7, { endLift: 0.35, under: false, boards: false });
  }
  gableRoof(c, 0, 6.3, 0, 2.6, 1.3, 0.9, { endLift: 0.5, under: false, boards: false });
  for (const cx of xs) addCollider(x - 0.5, x + 0.5, z + cx - 0.5, z + cx + 0.5);
  addLandmark('牌坊', x, z);
  deco.lanterns.push({ p: new THREE.Vector3(0, 3.9, 0).applyMatrix4(c.m), s: 1.2, type: 0 });
}

// 郊野村舍、茶亭、水车、草垛
function countryside(ctx, deco, rng, net) {
  // 土路
  const dirt = new THREE.Color(0.85, 0.72, 0.55);
  paveRect(ctx, TOWN_X1, 330, 21.5, 26.5, BANK + 0.03, 'dirt', dirt);
  paveRect(ctx, TOWN_X1, 330, -21, -17.5, BANK + 0.03, 'dirt', dirt);
  paveRect(ctx, TOWN_X1 - 2, TOWN_X1 + 3, -17.5, -11, BANK + 0.03, 'dirt', dirt);
  net.streets.push({ id: 'dirtN', z: -19.2, x0: TOWN_X1 + 1, x1: 300, w: 1.2 });
  net.links.push({ x: TOWN_X1 + 1, from: 'wfN', to: 'dirtN', w: 0.5 });
  const farms = [
    [210, -40], [255, -52], [290, -36], [220, 44], [265, 56], [300, 40], [240, -95], [230, 100],
  ];
  deco.farms = farms;
  for (const [fx, fz] of farms) {
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      const w = rng.range(6, 9), d = rng.range(5.5, 7);
      const ox = fx + (i - 1) * 10 + rng.range(-1, 1), oz = fz + rng.range(-3, 3);
      const y = terrainHeight(ox, oz);
      const thatch = rng.chance(0.6);
      const b = ctx.child(ox, y - 0.1, oz, fz > 0 ? Math.PI : 0);
      building(b, { w, d, floors: 1, style: thatch ? 'thatch' : 'house', roof: 'gable', rng }, deco);
      addCollider(ox - w / 2, ox + w / 2, oz - d / 2, oz + d / 2);
    }
    // 竹篱笆
    const fc = ctx.child(fx, terrainHeight(fx, fz), fz, 0);
    const fr = 16;
    for (let a = 0; a < 16; a++) {
      const a0 = (a / 16) * Math.PI * 2, a1 = ((a + 1) / 16) * Math.PI * 2;
      if (a === 4 || a === 12) continue;
      fc.beam('woodLight', V3(Math.cos(a0) * fr, 0.7, Math.sin(a0) * fr * 0.6), V3(Math.cos(a1) * fr, 0.7, Math.sin(a1) * fr * 0.6), 0.05, 0.05, 0xb09a70);
      fc.beam('woodLight', V3(Math.cos(a0) * fr, 0.35, Math.sin(a0) * fr * 0.6), V3(Math.cos(a1) * fr, 0.35, Math.sin(a1) * fr * 0.6), 0.05, 0.05, 0xb09a70);
      fc.cyl('woodLight', Math.cos(a0) * fr, 0, Math.sin(a0) * fr * 0.6, 0.05, 1.0, 5, 0xa08a60);
    }
    // 草垛
    for (let i = 0; i < 2; i++) {
      const hx = fx + rng.range(-12, 12), hz = fz + (fz > 0 ? 7 : -7);
      const hy = terrainHeight(hx, hz);
      ctx.cyl('thatch', hx, hy, hz, 1.3, 1.6, 10, 0xe0c890, { top: 0.9 });
      ctx.add('thatch', new THREE.ConeGeometry(1.3, 1.3, 10).translate(0, 0.65, 0), T(hx, hy + 1.6, hz), 0xd8c080);
    }
    for (let i = 0; i < 5; i++) deco.trees.push({ type: rng.weighted([['peach', 3], ['camphor', 2], ['bamboo', 2], ['willow', 1]]), x: fx + rng.range(-18, 18), z: fz + (fz > 0 ? 1 : -1) * rng.range(8, 14), s: rng.range(0.9, 1.2) });
  }
  // 茶亭
  {
    const px = 205, pz = -26;
    pavilion(ctx.child(px, BANK, pz, 0), { r: 2.2 });
    addCollider(px - 2.8, px + 2.8, pz - 2.8, pz + 2.8);
    addLandmark('茶亭', px, pz);
    deco.vendors.push({ x: px + 0.5, z: pz, face: 0 });
  }
  // 水车
  {
    const wx = 262, wz = HW + 0.3;
    const c = ctx.child(wx, 0, wz, 0);
    const R = 3.2;
    c.cyl('woodDark', 0, 1.4, -1.2, 0.2, 2.8, 8, null, { rx: Math.PI / 2 });
    for (const sx of [-1, 1]) c.boxB('woodDark', sx * 0.4, -1, 1.1, 0.25, 3.0, 0.25);
    addLandmark('水车', wx, wz);
    deco.waterwheel = { x: wx, z: wz, R, y: 1.4 };
  }
}
