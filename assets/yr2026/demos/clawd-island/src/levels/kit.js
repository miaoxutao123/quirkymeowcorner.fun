// 关卡搭建工具: 所有坐标都是关卡本地坐标 (相对 L.origin), y 参数指物体底面高度
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V3 = THREE.Vector3;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function makeKit(api, L, kopt = {}) {
  const G = kopt.group || L.group;
  const track = (c) => { if (kopt.track) kopt.track.push(c); };
  const O = L.origin;
  const V = (x, y, z) => new V3(O.x + x, O.y + y, O.z + z);
  const cache = new Map();
  const mat = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
    return cache.get(k);
  };
  const add = (m, shadow = true) => {
    m.traverse((o) => { if (o.isMesh) { o.castShadow = shadow; o.receiveShadow = true; } });
    G.add(m); return m;
  };
  const toMat = (c, o) => (c && c.isMaterial ? c : mat(c, o));

  function box(x, y, z, w, h, d, color, opt = {}) {
    const r = opt.round ?? 0.06;
    const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)) : new THREE.BoxGeometry(w, h, d);
    const m = add(new THREE.Mesh(geo, toMat(color, opt.mat)), opt.shadow !== false);
    m.position.copy(V(x, y + h / 2, z));
    if (opt.col !== false) {
      const c = { type: 'box', tag: opt.tag || 'solid', minX: m.position.x - w / 2, maxX: m.position.x + w / 2, minZ: m.position.z - d / 2, maxZ: m.position.z + d / 2, bottom: O.y + y, top: O.y + y + h, obj: m };
      (opt.cols || L.cols).push(c); m.userData.col = c; track(c);
      if (opt.cols2) opt.cols2.push(c);
    }
    return m;
  }
  function cyl(x, y, z, r, h, color, opt = {}) {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(opt.r2 ?? r, r, h, opt.seg ?? 24), toMat(color, opt.mat)), opt.shadow !== false);
    m.position.copy(V(x, y + h / 2, z));
    if (opt.col !== false) {
      const c = { type: 'circle', tag: opt.tag || 'solid', x: m.position.x, z: m.position.z, r: opt.colR ?? r, bottom: O.y + y, top: O.y + y + h, obj: m };
      (opt.cols || L.cols).push(c); m.userData.col = c; track(c);
    }
    return m;
  }
  function sprite(text, x, y, z, o = {}) { const s = api.textSprite(text, o); s.position.copy(V(x, y, z)); G.add(s); return s; }
  function clone(name, x, y, z, s = 1) { const m = api.tpl(name); m.position.copy(V(x, y, z)); m.scale.setScalar(s); add(m); return m; }
  function light(color, intensity, dist, x, y, z) { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.copy(V(x, y, z)); G.add(l); return l; }
  // 发光的平面圆盘 (终点、按钮等)
  function pad(x, y, z, r, color, opt = {}) {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, opt.h ?? 0.08, opt.seg ?? 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: opt.glow ?? 0.6, roughness: 0.4 })), false);
    m.position.copy(V(x, y + (opt.h ?? 0.08) / 2, z));
    return m;
  }
  // 空间中漂浮的装饰星星
  function starfield(n = 400, radius = 140, color = '#ffffff', size = 0.6) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = radius * (0.6 + Math.random() * 0.4);
      pos.set([O.x + Math.sqrt(1 - u * u) * Math.cos(a) * r, O.y + u * r * 0.7 + 10, O.z + Math.sqrt(1 - u * u) * Math.sin(a) * r], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: true, fog: false }));
    G.add(p); return p;
  }
  // 手动添加的碰撞体 (圆形平台等)
  function col(c, list = L.cols) { list.push(c); track(c); return c; }
  return { O, V, G, mat, add, box, cyl, sprite, clone, light, pad, starfield, col };
}

// 每个关卡对象的公共骨架
export function baseLevel(o) {
  return { built: false, group: null, cols: [], interactables: [], won: false, ...o };
}

// 章节作用域: 本章的模型和碰撞体放在一起, 切换章节时整体清掉
export function chapterScope(api, L) {
  let g = null, tracked = [];
  const scope = {
    k: null,
    begin() {
      scope.clear();
      g = new THREE.Group(); L.group.add(g); tracked = [];
      scope.k = makeKit(api, L, { group: g, track: tracked });
      return scope.k;
    },
    clear() {
      if (g) L.group.remove(g);
      for (const c of tracked) for (const list of [L.cols, L.twinCols]) {
        if (!list) continue;
        const i = list.indexOf(c); if (i >= 0) list.splice(i, 1);
      }
      tracked = []; g = null;
    },
    get group() { return g; },
  };
  return scope;
}
