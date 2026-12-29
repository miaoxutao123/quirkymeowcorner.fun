// GLM · 完形填空: 推箱子. 把字母箱推进对应的 [MASK] 空位
// 3 章: G L M → A G I → C H A T. 每章的布局都用 BFS 验证过可解 (见 README)
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';

const CELL = 1.4, GW = 7, GH = 6, CS = 1.2;   // 网格 7x6, 木箱缩放 1.2 (边长约 1.32)
const gx = (i) => (i - 3) * CELL, gz = (j) => (j - 2.5) * CELL;
// letters: 字母 → [空位, 起点]
const CH = [
  { name: 'G L M', word: ['G', 'L', 'M'], banner: '通用 · 语言 · 模型 ＝ [MASK] [MASK] [MASK]',
    letters: { G: [[1, 0], [3, 3]], L: [[3, 0], [5, 3]], M: [[5, 0], [1, 3]] }, rocks: [[3, 1]], best: 17 },
  { name: 'A G I', word: ['A', 'G', 'I'], banner: '通用人工智能 ＝ [MASK] [MASK] [MASK]',
    letters: { A: [[0, 1], [5, 4]], G: [[4, 0], [3, 3]], I: [[6, 0], [1, 4]] }, rocks: [[3, 2], [1, 0], [4, 4]], best: 23,
    intro: ['第二章：这次要填的是「通用人工智能」的缩写。', '空位不在一排了，而且箱子要交叉换位。想好顺序再推。'] },
  { name: 'C H A T', word: ['C', 'H', 'A', 'T'], banner: '聊天 ＝ [MASK] [MASK] [MASK] [MASK]',
    letters: { C: [[1, 0], [4, 2]], H: [[2, 0], [5, 3]], A: [[4, 0], [1, 3]], T: [[5, 0], [2, 2]] }, rocks: [[0, 2], [6, 2], [3, 3]], best: 22,
    intro: ['最后一章：四个字母箱！', '箱子一旦推进角落就拉不出来了。卡住的话按 R 重来。'] },
];

export default function glm(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'glm', title: 'GLM · 完形填空', short: 'GLM', sub: '完形填空', color: '#ffb020', origin: O,
    desc: '推箱子：把字母箱推进北边对应的 [MASK] 空位，把被遮住的词补完整。',
    env: { top: '#ffd98a', hor: '#fff4dc', bot: '#f6e6c6', fog: ['#fbefd6', 40, 110], hemi: ['#fff6e6', '#a8875a', 1.3], sun: ['#fff1d6', 2.6], exp: 1.0 },
    start: O.clone().add(new V3(gx(3), 0.05, gz(5))), startFacing: Math.PI, camYaw: 0, camPitch: 0.75, camDist: 10.5,
    chapters: CH,
    tokens: [[0, 3.0, -5.3, 0], [gx(6), 0.6, gz(5), 0], [gx(1), 1.75, gz(0), 1], [0, 3.0, -5.3, 2]],
    intro: [
      api.D('GLM', '[MASK] 你好！我是通过「填空」学会语言的——把句子里挖掉的部分补回来。'),
      api.D('GLM', '把字母箱推进北边对应的空位里。贴着箱子往前走就能推，但只能推、不能拉。'),
      api.D('GLM', '推进死角了也别急，按 R 可以重来。'),
    ],
  });
  const scope = chapterScope(api, L);
  const pool = [];      // 4 个木箱, 每章分配字母
  let crates = {}, slotMats = {}, rocks = [], ch = CH[0];

  L.build = () => {
    const k = makeKit(api, L);
    k.box(0, -0.5, 0, GW * CELL + 4, 0.5, GH * CELL + 6, '#efe2c4', { round: 0.15 });
    // 棋盘格地面
    for (let i = 0; i < GW; i++) for (let j = 0; j < GH; j++) {
      k.box(gx(i), 0, gz(j), CELL - 0.06, 0.03, CELL - 0.06, (i + j) % 2 ? '#f6ebd2' : '#eadbb8', { col: false, round: 0, shadow: false });
    }
    const wc = '#c98a2e';
    const hw = GW * CELL / 2, hh = GH * CELL / 2;
    k.box(0, 0, -hh - 0.3, GW * CELL + 1.2, 1.8, 0.6, wc, { round: 0.12 });
    k.box(0, 0, hh + 0.3, GW * CELL + 1.2, 1.8, 0.6, wc, { round: 0.12 });
    k.box(-hw - 0.3, 0, 0, 0.6, 1.8, GH * CELL, wc, { round: 0.12 });
    k.box(hw + 0.3, 0, 0, 0.6, 1.8, GH * CELL, wc, { round: 0.12 });
    // 北墙后的高台 (藏着代币)
    k.box(0, 0, -hh - 1.2, GW * CELL + 1.2, 2.4, 1.2, '#b47a28', { round: 0.12 });
    for (let n = 0; n < 4; n++) {
      const m = api.cloneWorld('Crate'); m.scale.setScalar(CS);
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      L.group.add(m);
      const label = api.textSprite('?', { scale: 0.7, bg: 'rgba(255,176,32,0.95)', fg: '#3a2500' });
      L.group.add(label);
      const st = { ch: '', m, label, i: 0, j: 0, from: new V3(), to: new V3(), t: 1 };
      st.col = { type: 'box', tag: 'crate', minX: 0, maxX: 0, minZ: 0, maxZ: 0, bottom: O.y, top: O.y + 1.1 * CS, pushState: st, onPush: (di, dj) => push(st, di, dj) };
      pool.push(st);
    }
    // 周围装饰: 书本一样的方块
    for (let n = 0; n < 10; n++) {
      const a = n / 10 * Math.PI * 2, r = 10 + (n % 3) * 1.5;
      k.box(Math.cos(a) * r, -0.5, Math.sin(a) * r, 1.2 + (n % 2), 0.6 + (n % 4) * 0.5, 0.9, ['#e07b39', '#ffb020', '#5b8def', '#4fbf7a'][n % 4], { col: false, round: 0.08 });
    }
  };

  L.loadChapter = (ci) => {
    ch = CH[ci];
    const k = scope.begin();
    rocks = ch.rocks;
    for (const [i, j] of rocks) k.cyl(gx(i), 0, gz(j), 0.62, 1.0, '#8f8a84', { seg: 7, r2: 0.45 });
    crates = {}; slotMats = {};
    ch.word.forEach((c, n) => {
      const [[si, sj]] = ch.letters[c];
      const m = k.pad(gx(si), 0.03, gz(sj), 0.6, '#ffb020', { h: 0.04, glow: 0.2, seg: 4 });
      m.rotation.y = Math.PI / 4; slotMats[c] = m.material;
      k.sprite(`[${c}]`, gx(si), 0.5, gz(sj), { scale: 0.42, bg: 'rgba(0,0,0,0)', fg: '#a86a10' });
      const st = pool[n]; st.ch = c; st.label.redraw(c); crates[c] = st;
    });
    // 只启用本章用到的木箱
    pool.forEach((st) => {
      const on = !!st.ch && crates[st.ch] === st;
      st.m.visible = st.label.visible = on;
      const idx = L.cols.indexOf(st.col);
      if (on && idx < 0) L.cols.push(st.col);
      if (!on && idx >= 0) L.cols.splice(idx, 1);
      if (!on) st.ch = '';
    });
    k.sprite(ch.banner, 0, 4.2, -GH * CELL / 2 - 1.4, { scale: 0.6, bg: 'rgba(60,40,10,0.85)' });
  };

  const place = (st, i, j, instant) => {
    st.i = i; st.j = j;
    st.from.copy(st.m.position); st.to.copy(new V3(O.x + gx(i), O.y, O.z + gz(j)));
    if (instant) { st.m.position.copy(st.to); st.t = 1; } else st.t = 0;
  };
  const blocked = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH || rocks.some(([a, b]) => a === i && b === j) || Object.values(crates).some((c) => c.i === i && c.j === j);
  function push(st, di, dj) {
    if (st.t < 1 || L.won) return;
    const ni = st.i + di, nj = st.j + dj;
    if (blocked(ni, nj)) { api.Audio.bump(); return; }
    place(st, ni, nj, false); api.Audio.push(); moves++;
    hud();
  }
  let moves = 0;
  const isOn = (c) => c.i === ch.letters[c.ch][0][0] && c.j === ch.letters[c.ch][0][1];
  const matched = () => Object.values(crates).filter((c) => isOn(c) && c.t >= 1);
  const hud = () => {
    const m = matched();
    const word = ch.word.map((c) => (m.includes(crates[c]) ? `<b>${c}</b>` : '[MASK]')).join(' ');
    api.setHud(`<span style="font-family:var(--mono)">${word}</span>　推动 ${moves} 次<br><small>贴着箱子走就能推　<kbd>R</kbd> 重来</small>`);
  };
  function reset() {
    for (const c of ch.word) { const [, [i, j]] = ch.letters[c]; place(crates[c], i, j, true); }
    moves = 0; wasMatched = 0; hud();
  }
  L.enter = () => { reset(); };
  L.onKey = (code) => {
    if (code === 'KeyR') {
      reset(); api.player.pos.copy(L.start); api.player.vel.set(0, 0, 0); api.Audio.lever(); api.toast('箱子复位了');
      return true;
    }
    return false;
  };
  let wasMatched = 0;
  L.update = (dt, t) => {
    if (!pool.length || !ch.word.every((c) => crates[c])) return;
    for (const st of Object.values(crates)) {
      if (st.t < 1) {
        st.t = Math.min(1, st.t + dt / 0.25);
        const e = st.t * st.t * (3 - 2 * st.t);
        st.m.position.lerpVectors(st.from, st.to, e);
        if (st.t >= 1) hud();
      }
      const p = st.m.position, h = 1.1 * CS / 2 - 0.02;
      Object.assign(st.col, { minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h });
      st.label.position.set(p.x, p.y + 1.1 * CS + 0.55, p.z);
      slotMats[st.ch].emissiveIntensity = isOn(st) ? 2.2 + Math.sin(t * 5) * 0.4 : 0.2;
    }
    const n = matched().length;
    if (n > wasMatched) api.Audio.good();
    wasMatched = n;
    if (n === ch.word.length && !L.won && !api.S.locked) {
      const w = ch.word.join(' · ');
      const last = L.chapter === CH.length - 1;
      const par = moves <= ch.best ? `（${moves} 步，正好是最少步数！）` : `（${moves} 步，最少只要 ${ch.best} 步）`;
      api.winChapter(last ? `${w} —— 四个空全部填满${par}。猜出被遮住的部分，正是我学习语言的方式。` : `${w} —— 填空完成${par}`);
    }
  };
  L.radar = () => Object.values(crates).map((c) => ({ x: c.m.position.x, z: c.m.position.z, c: '#ffb020', r: 4.5, shape: 'diamond' }))
    .concat(ch.word.map((c) => { const [[i, j]] = ch.letters[c]; return { x: O.x + gx(i), z: O.z + gz(j), c: '#a86a10', shape: 'ring' }; }));
  L.radarRange = 10;
  L.debug = () => ({ crates, push, CH });
  L.hudSet = true;
  return L;
}
