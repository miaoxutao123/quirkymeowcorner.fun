// 行人：沿街巷路网漫游的市民、挑夫、撑伞者，以及摊贩、浣衣妇等 —— 实例化渲染
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, lerp, clamp } from './util.js';
import { groundHeight, rz, rzd, BANK } from './world.js';

const ROBES = [0x3b4a5c, 0x5a6b7a, 0x8a7a62, 0xd8d0c0, 0x6a4a3a, 0x9a3a2a, 0x4a6a5a, 0x2a2a30, 0xb0906a, 0x7a5a8a, 0xc8b8a0, 0x46607a, 0xa06040, 0xe0d6c8];
const SKIN = [0xe6c09a, 0xd8ae88, 0xcf9f78, 0xeccaa8];

function bodyGeo() {
  const pts = [
    [0.0, 0.1], [0.27, 0.1], [0.26, 0.3], [0.22, 0.7], [0.19, 0.95], [0.2, 1.15], [0.21, 1.32], [0.17, 1.43], [0.07, 1.5], [0.0, 1.5],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 10);
  g.scale(1, 1, 0.78);
  // 腰带
  const belt = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10, 1, true).scale(1, 1, 0.8).translate(0, 0.98, 0);
  const col = (geo, c) => {
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(c, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  };
  return mergeGeometries([col(g.toNonIndexed(), [1, 1, 1]), col(belt.toNonIndexed(), [0.35, 0.3, 0.28])]);
}
function headGeo() {
  const h = new THREE.SphereGeometry(0.105, 10, 8).scale(0.95, 1.08, 1).translate(0, 1.61, 0.01);
  return h;
}
function strawHat() {
  return new THREE.ConeGeometry(0.3, 0.17, 12, 1, true).translate(0, 1.76, 0);
}
function capHat() {
  // 幞头：黑纱帽 + 两侧硬翅
  const a = new THREE.CylinderGeometry(0.1, 0.11, 0.13, 8).translate(0, 1.72, 0).toNonIndexed();
  const b = new THREE.BoxGeometry(0.62, 0.03, 0.04).translate(0, 1.7, -0.06).toNonIndexed();
  return mergeGeometries([a, b]);
}
function bunHat() {
  return new THREE.SphereGeometry(0.12, 8, 6).scale(1, 0.8, 1).translate(0, 1.66, -0.03);
}
function armGeo() {
  return new THREE.CylinderGeometry(0.06, 0.05, 0.6, 6).translate(0, -0.3, 0);
}
function poleLoad() {
  const parts = [];
  parts.push(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 5).rotateZ(Math.PI / 2).translate(0, 1.47, 0).toNonIndexed());
  for (const s of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(0.004, 0.004, 0.7, 3).translate(s * 0.9, 1.1, 0).toNonIndexed());
    parts.push(new THREE.CylinderGeometry(0.22, 0.17, 0.32, 9).translate(s * 0.9, 0.62, 0).toNonIndexed());
    parts.push(new THREE.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(s * 0.9, 0.78, 0).toNonIndexed());
  }
  return mergeGeometries(parts);
}
function umbrellaGeo() {
  const parts = [];
  parts.push(new THREE.ConeGeometry(0.62, 0.28, 16, 1, true).translate(0, 2.2, 0).toNonIndexed());
  parts.push(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4).translate(0, 1.65, 0).toNonIndexed());
  return mergeGeometries(parts);
}

export class Crowd {
  constructor(scene, net, deco, tex, opts = {}) {
    this.rng = new RNG(777);
    const rng = this.rng;
    this.people = [];
    this.buildGraph(net);
    const walkers = opts.walkers ?? 380;
    // 行人
    const totalLen = this.edges.reduce((s, e) => s + e.len, 0);
    for (let i = 0; i < walkers; i++) {
      let r = rng.next() * totalLen;
      let e = this.edges[0];
      for (const ed of this.edges) {
        r -= ed.len;
        if (r <= 0) {
          e = ed;
          break;
        }
      }
      const fwd = rng.chance(0.5);
      const p = {
        kind: 'walk',
        from: fwd ? e.a : e.b,
        to: fwd ? e.b : e.a,
        edge: e,
        lane: rng.range(-1, 1),
        speed: rng.range(0.95, 1.5),
        x: 0,
        z: 0,
        y: BANK,
        yaw: 0,
        phase: rng.range(0, 10),
        pause: 0,
        load: rng.chance(0.09),
        umbrella: rng.chance(0.5),
      };
      const t = rng.next();
      const A = this.nodes[p.from], B = this.nodes[p.to];
      p.x = lerp(A.x, B.x, t);
      p.z = lerp(A.z, B.z, t);
      this.people.push(p);
    }
    // 摊贩
    for (const v of deco.vendors) this.people.push({ kind: 'idle', x: v.x, z: v.z, y: BANK, yaw: v.face, phase: rng.range(0, 10), anim: rng.range(0.5, 1.5) });
    // 浣衣者
    for (const w of deco.washers) if (rng.chance(0.6)) this.people.push({ kind: 'crouch', x: w.x, z: w.z, y: w.y, yaw: w.face, phase: rng.range(0, 10) });
    // 桥头闲聊的人群
    for (const g of deco.gatherings || []) {
      for (let k = 0; k < g.n; k++) {
        const a = (k / g.n) * Math.PI * 2;
        this.people.push({ kind: 'idle', x: g.x + Math.cos(a) * 0.8, z: g.z + Math.sin(a) * 0.8, y: BANK, yaw: -a - Math.PI / 2, phase: rng.range(0, 10), anim: 1 });
      }
    }
    const N = this.people.length;
    for (const p of this.people) {
      p.robe = new THREE.Color(rng.pick(ROBES)).offsetHSL(0, rng.range(-0.05, 0.05), rng.range(-0.05, 0.05));
      p.skin = new THREE.Color(rng.pick(SKIN));
      p.hat = rng.weighted([[0, 4], [1, 3], [2, 2]]);
      p.scale = rng.range(0.92, 1.08) * (rng.chance(0.08) ? 0.72 : 1);
      if (p.kind !== 'walk') {
        p.load = false;
        if (p.kind === 'idle') p.y = groundHeight(p.x, p.z);
      }
    }
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true });
    const matPlain = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const straw = new THREE.MeshStandardMaterial({ color: 0xc8aa70, roughness: 0.9, side: THREE.DoubleSide, map: tex.thatch });
    const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.6 });
    const load = new THREE.MeshStandardMaterial({ color: 0xa88a5a, roughness: 0.9, map: tex.thatch });
    this.umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const mkI = (geo, m, n) => {
      const im = new THREE.InstancedMesh(geo, m, Math.max(1, n));
      im.count = n;
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.layers.set(1);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(im);
      return im;
    };
    this.body = mkI(bodyGeo(), mat, N);
    this.head = mkI(headGeo(), matPlain, N);
    this.armL = mkI(armGeo(), matPlain, N);
    this.armR = mkI(armGeo(), matPlain, N);
    this.hats = [mkI(bunHat(), black, 0), mkI(strawHat(), straw, 0), mkI(capHat(), black, 0)];
    this.hatIdx = [[], [], []];
    this.loaders = [];
    this.umbrellers = [];
    this.people.forEach((p, i) => {
      this.hatIdx[p.hat].push(i);
      if (p.load) this.loaders.push(i);
      else if (p.umbrella) this.umbrellers.push(i);
    });
    this.hats.forEach((h, k) => (h.count = this.hatIdx[k].length));
    // 重新分配容量
    this.hats = this.hats.map((h, k) => {
      scene.remove(h);
      return mkI(h.geometry, h.material, this.hatIdx[k].length);
    });
    this.loadMesh = mkI(poleLoad(), load, this.loaders.length);
    this.umbMesh = mkI(umbrellaGeo(), this.umbMat, this.umbrellers.length);
    const umbCols = [0xc8543a, 0xe0c080, 0x5a7aa0, 0xd8d0b8, 0x8a4a6a, 0x6a9a7a];
    this.umbrellers.forEach((pi, k) => this.umbMesh.setColorAt(k, new THREE.Color(rng.pick(umbCols))));
    this.people.forEach((p, i) => {
      this.body.setColorAt(i, p.robe);
      this.head.setColorAt(i, p.skin);
      this.armL.setColorAt(i, p.robe);
      this.armR.setColorAt(i, p.robe);
    });
    this.rain = 0;
    this._m = new THREE.Matrix4();
    this._m2 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._e = new THREE.Euler();
    this.update(0, new THREE.Vector3(), 0);
  }

  buildGraph(net) {
    const nodes = [];
    const edges = [];
    const key = (x, z) => Math.round(x * 10) + ':' + Math.round(z * 10);
    const map = new Map();
    const node = (x, z) => {
      const k = key(x, z);
      if (map.has(k)) return map.get(k);
      const id = nodes.length;
      nodes.push({ x, z, edges: [] });
      map.set(k, id);
      return id;
    };
    const streets = new Map(net.streets.map((s) => [s.id, s]));
    const attach = new Map(net.streets.map((s) => [s.id, [s.x0, s.x1]]));
    for (const l of net.links) {
      if (attach.has(l.from)) attach.get(l.from).push(l.x);
      if (l.to && attach.has(l.to)) attach.get(l.to).push(l.x);
    }
    const addEdge = (a, b, w, axis) => {
      if (a === b) return;
      const A = nodes[a], B = nodes[b];
      const e = { a, b, w, axis, len: Math.hypot(A.x - B.x, A.z - B.z) };
      edges.push(e);
      A.edges.push(e);
      B.edges.push(e);
    };
    for (const [id, xs] of attach) {
      const s = streets.get(id);
      const sorted = [...new Set(xs.filter((x) => x >= s.x0 && x <= s.x1).map((x) => Math.round(x * 10) / 10))].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) addEdge(node(sorted[i], s.z), node(sorted[i + 1], s.z), s.w, 'x');
    }
    for (const l of net.links) {
      const f = streets.get(l.from);
      if (!f) continue;
      const a = node(Math.round(l.x * 10) / 10, f.z);
      let b;
      if (l.to) {
        const t = streets.get(l.to);
        if (!t) continue;
        b = node(Math.round(l.x * 10) / 10, t.z);
      } else b = node(Math.round(l.x * 10) / 10, l.zEnd);
      addEdge(a, b, l.w, 'z');
    }
    this.nodes = nodes;
    this.edges = edges;
  }

  pickNext(p) {
    const n = this.nodes[p.to];
    const opts = n.edges.filter((e) => e !== p.edge);
    let e;
    if (!opts.length) e = p.edge;
    else {
      // 偏好继续沿主街行走
      const straight = opts.filter((o) => o.axis === p.edge.axis);
      e = straight.length && this.rng.chance(0.6) ? this.rng.pick(straight) : this.rng.pick(opts);
    }
    const from = p.to;
    p.edge = e;
    p.from = from;
    p.to = e.a === from ? e.b : e.a;
    if (this.rng.chance(0.08)) p.pause = this.rng.range(1.5, 6);
  }

  update(dt, cam, t) {
    const m = this._m, m2 = this._m2, q = this._q, pos = this._p, sc = this._s, eu = this._e;
    const hatCursor = [0, 0, 0];
    let li = 0, ui = 0;
    const showUmb = this.rain > 0.15;
    const camX = cam.x, camZ = cam.z;
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      let walking = false;
      if (p.kind === 'walk') {
        if (p.pause > 0) {
          p.pause -= dt;
        } else if (dt > 0) {
          const B = this.nodes[p.to];
          const e = p.edge;
          const off = p.lane * e.w;
          const tx = B.x + (e.axis === 'x' ? 0 : off);
          const tz = B.z + (e.axis === 'x' ? off : 0);
          const dx = tx - p.x, dz = tz - p.z;
          const d = Math.hypot(dx, dz);
          const sp = p.speed * (this.rain > 0.5 ? 1.25 : 1) * (p.load ? 0.8 : 1);
          if (d < 0.4) this.pickNext(p);
          else {
            const step = Math.min(d, sp * dt);
            p.x += (dx / d) * step;
            p.z += (dz / d) * step;
            const wantYaw = Math.atan2(dx / d, (dz / d) + rzd(p.x) * (dx / d));
            let dy = wantYaw - p.yaw;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            p.yaw += dy * Math.min(1, dt * 6);
            walking = true;
            p.phase += dt * sp * 5.2;
          }
        }
        const gy = groundHeight(p.x, p.z);
        p.y += (gy - p.y) * Math.min(1, dt * 8);
        if (dt === 0) p.y = gy;
      } else p.phase += dt;

      // 远处的人降低更新频率
      const wx = p.x, wz = p.z + rz(p.x);
      const far = (wx - camX) * (wx - camX) + (wz - camZ) * (wz - camZ) > 220 * 220;
      if (far && dt > 0 && (i + Math.floor(t * 10)) % 6 !== 0) {
        // 仍需推进帽子/负载游标
        hatCursor[p.hat]++;
        if (p.load) li++;
        else if (p.umbrella) ui++;
        continue;
      }
      const bob = walking ? Math.abs(Math.sin(p.phase)) * 0.035 : 0;
      const crouch = p.kind === 'crouch';
      pos.set(wx, p.y + bob - (crouch ? 0.45 : 0), wz);
      const sway = walking ? Math.sin(p.phase) * 0.05 : p.kind === 'idle' ? Math.sin(p.phase * 0.7) * 0.04 : 0;
      eu.set(crouch ? 0.35 : 0, p.yaw + sway, 0, 'YXZ');
      q.setFromEuler(eu);
      // 贴近相机的行人隐藏，避免镜头穿进人物内部
      const near = (wx - camX) ** 2 + (wz - camZ) ** 2 + (p.y + 1.2 - cam.y) ** 2 < 1.4;
      const s = near ? 0 : p.scale;
      sc.set(s, s * (crouch ? 0.75 : 1), s);
      m.compose(pos, q, sc);
      this.body.setMatrixAt(i, m);
      this.head.setMatrixAt(i, m);
      const hc = hatCursor[p.hat]++;
      this.hats[p.hat].setMatrixAt(hc, m);
      // 手臂
      let swingL, swingR;
      if (p.load) {
        swingL = -1.9;
        swingR = -0.2;
      } else if (walking) {
        swingL = Math.sin(p.phase) * 0.5;
        swingR = -swingL;
        if (p.umbrella && showUmb) swingR = -1.2;
      } else if (crouch) {
        swingL = swingR = -1.1 + Math.sin(p.phase * 2) * 0.25;
      } else {
        swingL = -0.1 + Math.sin(p.phase * p.anim) * 0.15;
        swingR = -0.3 - Math.max(0, Math.sin(p.phase * 0.9 * p.anim)) * 0.8;
      }
      m2.makeRotationX(-swingL);
      m2.setPosition(-0.24, 1.42, 0);
      this.armL.setMatrixAt(i, this._m2.premultiply(m));
      m2.makeRotationX(-swingR);
      m2.setPosition(0.24, 1.42, 0);
      this.armR.setMatrixAt(i, this._m2.premultiply(m));
      if (p.load) {
        m2.makeRotationY(Math.PI / 2);
        m2.premultiply(m);
        this.loadMesh.setMatrixAt(li++, m2);
      } else if (p.umbrella) {
        if (showUmb) {
          m2.makeTranslation(0.12, 0, 0.1);
          m2.premultiply(m);
        } else m2.makeScale(0, 0, 0);
        this.umbMesh.setMatrixAt(ui++, m2);
      }
    }
    for (const im of [this.body, this.head, this.armL, this.armR, this.loadMesh, this.umbMesh, ...this.hats]) im.instanceMatrix.needsUpdate = true;
  }
}
