// 舟楫：乌篷船、漕运货船（过桥落桅）、客船、渔舟 —— 往来穿梭与泊岸
import * as THREE from 'three';
import { Batch, Ctx, T, V3 } from './batch.js';
import { gridGeo, windowAt } from './architecture.js';
import { RNG, lerp, clamp } from './util.js';
import { HW, CANAL, rz, rzd, WALL_X } from './world.js';
import { BRIDGES } from './town.js';

const OBSTACLES = [BRIDGES.cover, BRIDGES.stone, BRIDGES.rainbow, WALL_X];

function hull(ctx, L, W, D, sheer, color) {
  const g = gridGeo(26, 10, (u, v) => {
    const s = 2 * u - 1;
    const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.4)), 0.55);
    const w = (W / 2) * Math.max(0.05, taper);
    const top = 0.3 + sheer * Math.pow(Math.abs(s), 2.6) + (s > 0 ? 0.12 * s * s : 0);
    const keel = -D * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 3)), 0.7) + 0.05;
    const th = Math.PI * v;
    return [(s * L) / 2, top - (top - keel) * Math.sin(th), -Math.cos(th) * w];
  }, (u, v, q) => [q[0] / 1.5, q[1] / 1.5], null);
  ctx.add('hull', g, null, color);
  // 船舷
  for (const sd of [-1, 1]) {
    let prev = null;
    for (let i = 0; i <= 12; i++) {
      const s = (i / 12) * 2 - 1;
      const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.4)), 0.55);
      const w = (W / 2) * Math.max(0.05, taper);
      const top = 0.3 + sheer * Math.pow(Math.abs(s), 2.6) + (s > 0 ? 0.12 * s * s : 0);
      const cur = V3((s * L) / 2, top + 0.04, sd * w);
      if (prev) ctx.beam('woodDark', prev, cur, 0.12, 0.1);
      prev = cur;
    }
  }
  ctx.boxB('woodLight', 0, 0.12, 0, L * 0.78, 0.06, W * 0.78, 0xa89070);
  // 船舱横梁
  for (let i = -2; i <= 2; i++) ctx.box('woodDark', (i * L) / 7, 0.3, 0, 0.1, 0.08, W * 0.85);
}

function figure(ctx, x, y, z, color, hat = true, crouch = false, yaw = 0) {
  const c = ctx.child(x, y, z, yaw);
  const h = crouch ? 0.8 : 1.35;
  c.cyl('paint', 0, 0, 0, 0.24, h, 8, color, { top: 0.72 });
  c.sphere('paint', 0, h + 0.13, 0, 0.11, 0.12, 0.11, 0xe0b890);
  if (hat) c.add('straw', new THREE.ConeGeometry(0.3, 0.16, 10, 1, true), T(0, h + 0.28, 0), 0xd0b070);
}

function awning(ctx, x0, x1, r, y, mat, color) {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 12, 1, true, Math.PI, Math.PI);
  g.rotateZ(-Math.PI / 2);
  ctx.add(mat, g, T((x0 + x1) / 2, y, 0), color);
  // 篷骨
  for (let i = 0; i <= 3; i++) {
    const x = lerp(x0, x1, i / 3);
    ctx.add('woodDark', new THREE.TorusGeometry(r + 0.02, 0.025, 3, 12, Math.PI), T(x, y, 0, Math.PI / 2), null);
  }
}

const TYPES = {
  wupeng(ctx) {
    hull(ctx, 7.5, 1.55, 0.45, 0.28, 0x3c322b);
    awning(ctx, -1.2, 1.3, 0.72, 0.25, 'mat', 0x2c2a28);
    figure(ctx, -2.9, 0.15, 0, 0x4a5a6a, true, false, Math.PI / 2);
    return { L: 7.5, oar: V3(-3.4, 0.55, 0.2), speed: 2.2 };
  },
  sampan(ctx, r) {
    hull(ctx, 5.2, 1.15, 0.35, 0.2, 0x5a4a3a);
    awning(ctx, -0.5, 0.6, 0.5, 0.2, 'mat', 0x6a5a40);
    figure(ctx, -1.7, 0.15, 0, 0x6a6050, true, true, Math.PI / 2);
    // 鸬鹚
    for (let i = 0; i < 3; i++) {
      const bx = 1.0 + i * 0.5, bz = (i % 2 ? 0.45 : -0.45);
      ctx.sphere('paint', bx, 0.52, bz, 0.12, 0.1, 0.08, 0x111214);
      ctx.sphere('paint', bx + 0.1, 0.68, bz, 0.05, 0.05, 0.05, 0x111214);
    }
    return { L: 5.2, oar: V3(-2.4, 0.45, 0.15), speed: 1.2 };
  },
  cargo(ctx, r) {
    hull(ctx, 17, 4.4, 1.1, 0.9, 0x7a5c42);
    // 货物
    for (let i = 0; i < 14; i++) {
      const x = r.range(-1.5, 4.5), z = r.range(-1.3, 1.3);
      if (r.chance(0.5)) ctx.boxB('woodLight', x, 0.15, z, r.range(0.7, 1.1), r.range(0.5, 0.8), r.range(0.6, 0.9), 0xb09070);
      else ctx.sphere('cloth', x, 0.5, z, 0.5, 0.35, 0.4, 0xd8ccb0);
    }
    awning(ctx, -1.8, 4.8, 1.55, 0.35, 'mat', 0x9a8460);
    // 船屋
    ctx.boxB('wood', -5.2, 0.15, 0, 3.6, 2.2, 3.4, 0xb08868);
    for (const sd of [-1, 1]) windowAt(ctx.child(0, 0, 0, 0), -5.2, 1.4, sd * 1.71, 2.2, 0.8, sd > 0 ? 0 : Math.PI, true, 0);
    awning(ctx, -7.3, -3.1, 2.0, 1.9, 'mat', 0x6a5a48);
    ctx.boxB('woodDark', -8.2, -0.8, 0, 0.3, 2.2, 0.08); // 舵
    figure(ctx, -7.8, 0.6, 0.6, 0x3b4a5c, true);
    figure(ctx, 6.6, 0.8, -0.4, 0x8a7a62, true);
    return { L: 17, mast: V3(3.2, 0.5, 0), speed: 1.5 };
  },
  passenger(ctx, r) {
    hull(ctx, 13, 3.4, 0.8, 0.6, 0x7a3e2c);
    ctx.boxB('wood', -0.5, 0.15, 0, 7.8, 2.0, 3.0, 0x9a6a4a);
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) windowAt(ctx, -3.8 + i * 1.9, 1.35, sd * 1.51, 1.4, 0.8, sd > 0 ? 0 : Math.PI, true, (i + 1) % 4);
    awning(ctx, -4.6, 3.6, 1.8, 1.65, 'mat', 0x3a3430);
    ctx.boxB('woodRed', -0.5, 2.05, 0, 8.4, 0.12, 0.2);
    for (const x of [-5.6, 4.8]) {
      ctx.cyl('woodDark', x, 0.2, 0, 0.04, 2.3, 5);
      ctx.sphere('lantern', x, 2.25, 0, 0.22, 0.28, 0.22, null, { geo: new THREE.SphereGeometry(1, 10, 8) });
    }
    figure(ctx, -6.1, 0.4, 0, 0x2a2a30, true);
    figure(ctx, 5.6, 0.5, 0.3, 0xd8d0c0, false);
    return { L: 13, speed: 1.8 };
  },
};

export class Fleet {
  constructor(scene, registry, lanternMat) {
    this.rng = new RNG(303);
    const rng = this.rng;
    const reg = { ...registry, lantern: { material: lanternMat, world: false } };
    this.types = {};
    for (const [name, fn] of Object.entries(TYPES)) {
      const b = new Batch({ warp: false });
      const info = fn(new Ctx(b), rng);
      const parts = b.mergeAll(reg);
      this.types[name] = { info, parts, list: [] };
    }
    // 桅杆与帆
    const mb = new Batch({ warp: false });
    const mc = new Ctx(mb);
    mc.cyl('woodDark', 0, 0, 0, 0.14, 12, 8, null, { top: 0.6 });
    mc.box('woodDark', 0.3, 11.5, 0, 0.1, 0.1, 3.6, null);
    mc.box('woodDark', 0.3, 2.2, 0, 0.1, 0.1, 4.0, null);
    this.mastParts = mb.mergeAll(reg);
    const sb = new Batch({ warp: false });
    const sgeo = new THREE.BufferGeometry();
    {
      // 梯形硬帆（竹篾撑条）
      const pos = [], uv = [], idx = [];
      const rows = 8;
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        const y = lerp(2.3, 11.3, t);
        const w = lerp(4.0, 3.3, t);
        const bulge = Math.sin(t * Math.PI) * 0.35;
        pos.push(0.35 + bulge, y, -w / 2, 0.35 + bulge, y, w / 2);
        uv.push(0, t * 4, 3, t * 4);
      }
      for (let i = 0; i < rows; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      sgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      sgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      sgeo.setIndex(idx);
      sgeo.computeVertexNormals();
    }
    new Ctx(sb).add('sail', sgeo, null, 0xc8a070);
    for (let i = 0; i <= 8; i++) new Ctx(sb).box('woodDark', 0.36 + Math.sin((i / 8) * Math.PI) * 0.35, lerp(2.3, 11.3, i / 8), 0, 0.06, 0.06, lerp(4.0, 3.3, i / 8));
    this.sailParts = sb.mergeAll(reg);
    // 橹
    const ob = new Batch({ warp: false });
    new Ctx(ob).beam('woodLight', V3(0, 0, 0), V3(-3.0, -1.1, 0), 0.08, 0.05, 0x9a8060);
    new Ctx(ob).box('woodLight', -2.9, -1.08, 0, 0.6, 0.03, 0.18, 0x9a8060, { rz: 0.35 });
    this.oarParts = ob.mergeAll(reg);

    this.boats = [];
    const add = (type, o) => {
      const b = { type, x: o.x, z: o.z, dir: o.dir ?? 1, speed: o.speed ?? 0, moving: !!o.moving, phase: rng.range(0, 10), mast: 0, heading: o.heading, axis: o.axis || 'x', lane: o.lane };
      this.boats.push(b);
      this.types[type].list.push(b);
      return b;
    };
    // 往来船只
    const plan = [['wupeng', 8], ['cargo', 4], ['passenger', 3], ['sampan', 3]];
    for (const [type, n] of plan)
      for (let i = 0; i < n; i++) {
        const dir = rng.chance(0.5) ? 1 : -1;
        add(type, { x: rng.range(-400, 400), z: dir > 0 ? -3.6 : 3.6, dir, speed: TYPES_INFO(this, type).speed * rng.range(0.85, 1.15), moving: true, lane: dir });
      }
    // 泊岸船只
    for (let x = -300; x < 176; x += rng.range(9, 22)) {
      if (OBSTACLES.some((o) => Math.abs(o - x) < 16)) continue;
      if (Math.abs(x - CANAL.x) < 10) continue;
      const port = x > BRIDGES.rainbow + 12;
      for (const sd of [-1, 1]) {
        if (!rng.chance(port ? 0.8 : 0.4)) continue;
        const type = port ? rng.weighted([['cargo', 3], ['wupeng', 1], ['passenger', 1]]) : rng.weighted([['wupeng', 4], ['sampan', 2], ['passenger', 1]]);
        const L = TYPES_INFO(this, type).L;
        const hwid = type === 'cargo' ? 2.2 : type === 'passenger' ? 1.7 : 0.8;
        add(type, { x: x + L / 2, z: sd * (HW - hwid - 0.35), dir: rng.chance(0.5) ? 1 : -1 });
        x += L * 0.6;
      }
    }
    // 支流泊船
    for (const zz of [95, 120, 150]) add(rng.chance(0.6) ? 'wupeng' : 'sampan', { x: CANAL.x + 1.8, z: zz, heading: Math.PI / 2, axis: 'z' });

    // 实例化
    this.meshes = [];
    const mk = (parts, count) => parts.map((p) => {
      const im = new THREE.InstancedMesh(p.geometry, p.material, Math.max(1, count));
      im.count = count;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
      this.meshes.push(im);
      return im;
    });
    for (const t of Object.values(this.types)) t.meshes = mk(t.parts, t.list.length);
    const cargo = this.types.cargo.list;
    this.mastMeshes = mk(this.mastParts, cargo.length);
    this.sailMeshes = mk(this.sailParts, cargo.length);
    this.oarBoats = this.boats.filter((b) => TYPES_INFO(this, b.type).oar);
    this.oarMeshes = mk(this.oarParts, this.oarBoats.length);
    this._m = new THREE.Matrix4();
    this._m2 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this.wakes = [];
    this.update(0, 0, new THREE.Vector3());
  }

  update(dt, t, cam) {
    // 同道跟船
    for (const lane of [-1, 1]) {
      const ls = this.boats.filter((b) => b.moving && b.lane === lane).sort((a, b) => (a.x - b.x) * lane);
      for (let i = 0; i < ls.length; i++) {
        const b = ls[i];
        const info = TYPES_INFO(this, b.type);
        let sp = b.speed;
        const lead = ls[i + 1];
        if (lead) {
          const gap = (lead.x - b.x) * lane - (info.L + TYPES_INFO(this, lead.type).L) / 2;
          if (gap < 6) sp = Math.min(sp, lead.speed * clamp(gap / 6, 0, 1));
        }
        b.x += lane * sp * dt;
        if (b.x > 430) b.x = -430;
        if (b.x < -430) b.x = 430;
        if (b.type === 'cargo') {
          const near = OBSTACLES.some((o) => (o - b.x) * lane > -18 && (o - b.x) * lane < 36);
          const target = near ? 1.38 : 0;
          b.mast += clamp(target - b.mast, -dt * 0.35, dt * 0.35);
        }
      }
    }
    const m = this._m, m2 = this._m2, q = this._q, e = this._e, p = this._p, s = this._s;
    const cursor = { mast: 0, oar: 0 };
    const wakes = [];
    for (const [name, T0] of Object.entries(this.types)) {
      T0.list.forEach((b, i) => {
        const wx = b.x, wz = b.z + rz(b.x);
        let yaw;
        if (b.axis === 'z') yaw = -(b.heading || Math.PI / 2);
        else {
          const dzw = rzd(b.x) * b.dir;
          yaw = Math.atan2(-dzw, b.dir);
        }
        const bob = Math.sin(t * 1.2 + b.phase) * 0.04 + (b.moving ? 0 : 0);
        e.set(Math.sin(t * 0.9 + b.phase) * 0.012, yaw, Math.sin(t * 1.1 + b.phase * 1.3) * 0.015, 'YXZ');
        q.setFromEuler(e);
        p.set(wx, bob, wz);
        m.compose(p, q, s);
        for (const im of T0.meshes) im.setMatrixAt(i, m);
        if (name === 'cargo') {
          const k = cursor.mast++;
          m2.makeRotationZ(b.mast);
          m2.setPosition(T0.info.mast);
          m2.premultiply(m);
          for (const im of this.mastMeshes) im.setMatrixAt(k, m2);
          const vis = b.moving ? clamp(1 - b.mast / 0.35, 0, 1) : 0;
          if (vis < 0.02) m2.makeScale(0, 0, 0);
          else {
            m2.makeRotationZ(b.mast);
            m2.scale(this._p.set(1, vis, 1));
            m2.setPosition(T0.info.mast);
            m2.premultiply(m);
          }
          for (const im of this.sailMeshes) im.setMatrixAt(k, m2);
        }
        if (T0.info.oar) {
          const k = this.oarBoats.indexOf(b);
          const sw = b.moving ? Math.sin(t * 2.3 + b.phase) * 0.4 : 0.1;
          m2.makeRotationY(sw);
          m2.setPosition(T0.info.oar);
          m2.premultiply(m);
          for (const im of this.oarMeshes) im.setMatrixAt(k, m2);
        }
        if (b.moving) {
          const d2 = (wx - cam.x) ** 2 + (wz - cam.z) ** 2;
          wakes.push({ d2, v: [wx, wz, Math.atan2(rzd(b.x) * b.dir, b.dir), T0.info.L] });
        }
      });
    }
    wakes.sort((a, b) => a.d2 - b.d2);
    this.wakes = wakes.slice(0, 16).map((w) => w.v);
    for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
  }

  // 供“乘舟游河”使用：挑选一只往西行的乌篷船
  pickRideBoat() {
    return this.boats.find((b) => b.moving && b.type === 'wupeng' && b.dir < 0) || this.boats.find((b) => b.moving);
  }
}

function TYPES_INFO(fleet, type) {
  return fleet.types[type].info;
}
