// DeepSeek · 深度求索: 深海迷宫, 游泳 (按住空格上浮), 收集 5 颗思维珍珠, 躲开水母
// 3 章: 浅层思考 (手工迷宫) → 更深一层 (更大、更多水母) → 暗流 (会推着你走的水流)
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';
import { genMaze, populate } from './mazegen.js';

const C = 2.6, WH = 3.2;
const HAND = [
  '###########',
  '#S..#....T#',
  '#.#.#.###.#',
  '#.#...#P..#',
  '#.#####.###',
  '#...P.#...#',
  '###.#.#.#.#',
  '#P..#...#P#',
  '#.###.###.#',
  '#T....P...#',
  '###########',
].map((r) => [...r]);

// 每一章统一成: 格子、珍珠、代币、水母路线、暗流
function chapterData() {
  const hand = { g: HAND, W: 11, pearls: [], tokens: [], jellies: [[[1, 5], [1, 8]], [[5, 9], [8, 9]], [[9, 2], [9, 5]], [[5, 5], [7, 5]]], currents: [] };
  HAND.forEach((row, r) => row.forEach((ch, c) => { if (ch === 'P') hand.pearls.push([r, c]); if (ch === 'T') hand.tokens.push([r, c]); }));
  const mk = (n, seed, opt) => {
    const m = genMaze(n, seed, 0.3), P = populate(m, opt);
    return { g: m.g, W: m.W, pearls: P.pearlCells, tokens: [P.token], jellies: P.jellyRuns, currents: P.currentRuns };
  };
  return [hand, mk(6, 7, { pearls: 5, jellies: 5 }), mk(7, 21, { pearls: 5, jellies: 4, currents: 6 })];
}
const DATA = chapterData();
const cellPos = (d, r, c) => [(c - (d.W - 1) / 2) * C, (r - (d.W - 1) / 2) * C];

const CH = [
  { name: '浅层思考', think: ['嗯……先从左上角出发，往右试试看。', '等等，这条路好像是死胡同。让我重新想想。', '换个思路：如果绕到下面去呢？', 'Aha，原来要先往回走一段。验证一下……没错。', '所有线索都串起来了。得出结论！'] },
  { name: '更深一层', think: ['先明确目标：找齐 5 颗珍珠。', '这条路有水母巡逻……先观察它的节奏。', '绕远一点的路，也许更安全。', '回头检查一下：还有角落没去过。', '五步推理完成，答案已经很清楚了。'],
    intro: ['第二章：更深的海底。迷宫更大，水母也更多了。', '慢一点没关系，想清楚再游。'] },
  { name: '暗流', think: ['水流在推我……顺流还是逆流？', '顺着暗流游得快，但可能被冲过头。', '先停下来想一想：这一步真的对吗？', '修正了一个错误的假设。继续。', '所有线索收敛到同一个结论！'],
    intro: ['最后一章：海底有暗流，发光的箭头就是水流方向。', '顺流会被推着走，逆流要用力游。'] },
];

export default function deepseek(api, X) {
  const O = new V3(X, 0, 0);
  const tokens = [];
  DATA.forEach((d, i) => d.tokens.forEach(([r, c]) => { const [x, z] = cellPos(d, r, c); tokens.push([x, 1.0, z, i]); }));
  const L = baseLevel({
    id: 'deepseek', title: 'DeepSeek · 深度求索', short: 'DeepSeek', sub: '深度求索', color: '#4d6bfe', origin: O,
    desc: '深海迷宫：游泳收集思维珍珠，推进 &lt;think&gt; 推理链，躲开水母。',
    env: { top: '#02132b', hor: '#06306b', bot: '#010814', fog: ['#04234f', 3, 26], hemi: ['#6fb7ff', '#021029', 0.9], sun: ['#9fd4ff', 0.8], exp: 1.1 },
    start: O.clone(), startFacing: 0, camYaw: Math.PI, camPitch: 0.95, camDist: 8,
    phys: { g: 4, jump: 4.2, swim: true, maxFall: 2.5, speed: 0.85, air: 6 },
    killY: -10,
    chapters: CH,
    tokens,
    intro: [
      api.D('DeepSeek', '这里是深海。越往深处想，越接近答案。'),
      api.D('DeepSeek', '在水里，按住空格可以向上游。迷宫里藏着 5 颗思维珍珠——每一颗都是推理链上的一步。'),
      api.D('DeepSeek', '小心发光的水母，碰到会被电回上一颗珍珠的位置。'),
    ],
  });
  const scope = chapterScope(api, L);
  let pearls = [], jellies = [], currents = new Map(), arrows = [], lamp, whale, whaleT = -1, got = 0, caustics, ch = CH[0];

  L.build = () => {
    const k = makeKit(api, L);
    lamp = new THREE.PointLight('#9fd0ff', 5, 14, 1.4); L.group.add(lamp);
    whale = k.clone('Whale', 0, 9, -30, 2.2); whale.visible = false;
    caustics = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: '#5fb6ff', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    caustics.rotation.x = -Math.PI / 2; caustics.position.copy(k.V(0, WH + 2.5, 0)); L.group.add(caustics);
    k.light('#4d6bfe', 20, 40, 0, 6, 0);
  };

  L.loadChapter = (i) => {
    ch = CH[i];
    const d = DATA[i];
    const k = scope.begin();
    const P = (r, c) => cellPos(d, r, c);
    const Wm = d.W * C;
    k.box(0, -0.6, 0, Wm + 1, 0.6, Wm + 1, '#123a5c', { round: 0.2 });
    // 天花板 (看不见的碰撞体): 只能在迷宫里游
    k.col({ type: 'box', tag: 'solid', minX: O.x - Wm / 2, maxX: O.x + Wm / 2, minZ: O.z - Wm / 2, maxZ: O.z + Wm / 2, bottom: O.y + WH, top: O.y + WH + 0.5 });
    const wallMat = new THREE.MeshStandardMaterial({ color: ['#1d4f80', '#183f6e', '#14365c'][i], roughness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#2c6ea8', emissive: '#0b3a7a', emissiveIntensity: 0.6 });
    const capGeo = new THREE.BoxGeometry(C * 0.9, 0.08, C * 0.9);
    const rnd = (() => { let s = 99 + i; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    pearls = []; jellies = []; currents = new Map(); arrows = [];
    const isPearl = (r, c) => d.pearls.some(([pr, pc]) => pr === r && pc === c);
    d.g.forEach((row, r) => row.forEach((cell, c) => {
      const [x, z] = P(r, c);
      if (cell === '#') {
        k.box(x, 0, z, C, WH, C, wallMat, { round: 0.18 });
        const cap = new THREE.Mesh(capGeo, capMat); cap.position.copy(k.V(x, WH + 0.04, z)); k.G.add(cap);
      } else if (isPearl(r, c)) {
        const g = new THREE.Group();
        g.add(api.tpl('Coral')); g.children[0].scale.setScalar(0.8);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#9fd8ff', emissiveIntensity: 1.2, roughness: 0.1, metalness: 0.3 }));
        pearl.position.y = 1.2; g.add(pearl);
        const l = new THREE.PointLight('#9fd8ff', 3, 5, 2); l.position.y = 1.4; g.add(l);
        g.position.copy(k.V(x, 0, z)); k.G.add(g);
        pearls.push({ g, pearl, got: false, r, c });
      } else if (rnd() < 0.3 && !(r === 1 && c === 1)) {
        const co = k.clone('Coral', x + (rnd() - 0.5) * 1.4, 0, z + (rnd() - 0.5) * 1.4, 0.4 + rnd() * 0.4);
        co.rotation.y = rnd() * 6;
      }
    }));
    d.jellies.forEach(([[r1, c1], [r2, c2]], j) => {
      const [x1, z1] = P(r1, c1), [x2, z2] = P(r2, c2);
      const m = k.clone('Jelly', x1, 1.2, z1, 0.9);
      const l = new THREE.PointLight('#ff6bd6', 3, 5, 2); m.add(l); l.position.y = 0.4;
      jellies.push({ m, a: k.V(x1, 1.2, z1), b: k.V(x2, 1.2, z2), ph: j * 1.7, sp: 0.5 + j * 0.07 });
    });
    // 暗流: 每格记录方向, 并放一串流动的发光箭头
    const arrowMat = new THREE.MeshBasicMaterial({ color: '#5ff0ff', transparent: true, opacity: 0.55, depthWrite: false });
    const arrowGeo = new THREE.ConeGeometry(0.28, 0.7, 4); arrowGeo.rotateX(Math.PI / 2);
    for (const [[r1, c1], [r2, c2]] of d.currents) {
      const dir = new V3(Math.sign(c2 - c1), 0, Math.sign(r2 - r1));
      const n = Math.abs(r2 - r1) + Math.abs(c2 - c1);
      for (let s = 0; s <= n; s++) currents.set(`${r1 + dir.z * s},${c1 + dir.x * s}`, dir);
      const [x1, z1] = P(r1, c1);
      for (let s = 0; s < n * 2 + 2; s++) {
        const a = new THREE.Mesh(arrowGeo, arrowMat);
        a.lookAt(dir); k.G.add(a);
        arrows.push({ a, from: k.V(x1, 0.5, z1), dir, len: n * C, off: s * C / 2 });
      }
    }
    const [sx, sz] = P(1, 1);
    L.start = O.clone().add(new V3(sx, 0.05, sz));
  };

  const hud = () => {
    const think = got === 0 ? '……' : ch.think[got - 1];
    api.setHud(`<span style="font-family:var(--mono);color:#5d6b8a">&lt;think&gt; ${think} &lt;/think&gt;</span><br>思维珍珠 <b>${got}/5</b>　按住 <kbd>空格</kbd> 上浮`);
  };
  L.enter = () => {
    got = 0; whaleT = -1; whale.visible = false;
    pearls.forEach((p) => { p.got = false; p.g.visible = true; });
    hud();
  };
  const cellOf = (pos) => {
    const d = DATA[L.chapter];
    return [Math.round((pos.z - O.z) / C + (d.W - 1) / 2), Math.round((pos.x - O.x) / C + (d.W - 1) / 2)];
  };
  L.update = (dt, t) => {
    if (!lamp || !pearls.length) return;
    const pl = api.player;
    lamp.position.copy(pl.pos).add(new V3(0, 3.0, 0));
    caustics.material.opacity = 0.1 + Math.sin(t * 0.8) * 0.03;
    if (Math.random() < dt * 8) api.sparks.emit(new V3(pl.pos.x + (Math.random() - 0.5) * 16, O.y, pl.pos.z + (Math.random() - 0.5) * 16), new V3(0, 1 + Math.random(), 0), '#bfe9ff', 0.12, 3, 0);
    // 暗流
    for (const ar of arrows) {
      const s = ((ar.off + t * 2.4) % (ar.len + C)) - C / 2;
      ar.a.position.copy(ar.from).addScaledVector(ar.dir, s);
      ar.a.position.y = O.y + 0.5 + Math.sin(t * 3 + ar.off) * 0.1;
    }
    if (currents.size && !api.S.locked) {
      const [r, c] = cellOf(pl.pos);
      const dir = currents.get(`${r},${c}`);
      if (dir) {
        // 推着走, 但前方是墙就停 (加上身体半径检查, 不会穿墙)
        const np = pl.pos.clone().addScaledVector(dir, 2.3 * dt);
        const [fr, fc] = cellOf(np.clone().addScaledVector(dir, 0.5));
        if (DATA[L.chapter].g[fr]?.[fc] !== '#') pl.pos.copy(np);
        if (Math.random() < dt * 10) api.sparks.emit(pl.pos.clone().add(new V3(0, 0.5, 0)), dir.clone().multiplyScalar(3), '#9ff4ff', 0.15, 0.6, 0);
      }
    }
    for (const p of pearls) {
      if (p.got) continue;
      p.pearl.position.y = 1.2 + Math.sin(t * 2 + p.c) * 0.12;
      const wp = p.g.position.clone().add(p.pearl.position);
      if (wp.distanceTo(pl.pos.clone().add(new V3(0, 0.45, 0))) < 1.1 && !api.S.locked) {
        p.got = true; p.g.visible = false; got++;
        L.checkpoint = p.g.position.clone().add(new V3(0, 0.05, 0));
        api.Audio.collect();
        api.sparks.burst(wp, 30, { color: '#9fd8ff', speed: 3, up: 1, size: 0.3, life: 0.8, grav: 0 });
        hud();
        if (got === 5) { whaleT = 0; whale.visible = true; api.toast('深海传来一声低沉的鲸鸣……', 2500); }
        else api.toast(`思维珍珠 ${got}/5，检查点已保存`, 1600);
      }
    }
    for (const j of jellies) {
      const s = (Math.sin(t * j.sp + j.ph) + 1) / 2;
      j.m.position.lerpVectors(j.a, j.b, s);
      j.m.position.y = O.y + 1.0 + Math.sin(t * 2.2 + j.ph) * 0.6;
      j.m.scale.set(0.9 + Math.sin(t * 4 + j.ph) * 0.08, 0.9 - Math.sin(t * 4 + j.ph) * 0.08, 0.9 + Math.sin(t * 4 + j.ph) * 0.08);
      const d = j.m.position.clone().sub(pl.pos.clone().add(new V3(0, 0.45, 0)));
      if (Math.hypot(d.x, d.z) < 0.8 && Math.abs(d.y) < 1.0 && whaleT < 0) api.hurt('被水母电到了！思路中断……', 'zap');
    }
    if (whaleT >= 0) {
      whaleT += dt;
      const k = Math.min(1, whaleT / 4);
      whale.position.set(pl.pos.x + Math.sin(whaleT * 0.6) * 5, O.y + 10 - k * 2, pl.pos.z + 32 - k * 20);
      whale.rotation.y = Math.PI + Math.sin(whaleT * 0.6) * 0.3;
      whale.rotation.z = Math.sin(whaleT * 1.5) * 0.08;
      if (whaleT > 4 && !L.won) {
        whaleT = -2;
        const last = L.chapter === CH.length - 1;
        api.winChapter(last ? '三层推理全部完成。从提出问题、反复验证到得出结论——这就是深度求索。' : `「${ch.name}」的推理链完成了。我们再往深处想一层。`);
      }
    }
  };
  L.radar = () => pearls.filter((p) => !p.got).map((p) => ({ x: p.g.position.x, z: p.g.position.z, c: '#9fd8ff', shape: 'diamond' }))
    .concat(jellies.map((j) => ({ x: j.m.position.x, z: j.m.position.z, c: '#ff6bd6', r: 3 })));
  L.radarRange = 14;
  L.debug = () => ({ pearls, jellies, currents, data: DATA[L.chapter] });
  L.hudSet = true;
  return L;
}
