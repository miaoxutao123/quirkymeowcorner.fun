// Kimi · 月之暗面: 记忆游戏 (Simon Says). 长上下文 —— 每一轮都要记住之前所有的序列
// 3 章: 记住上下文 → 更长更快 → 倒序回忆 (按相反的顺序踩)
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';

const COLORS = ['#ff6b6b', '#ffb347', '#ffe66d', '#6bff95', '#6bc7ff', '#c08bff'];
const CH = [
  { name: '记住上下文', rounds: [3, 5, 7], gap: 0.7, on: 0.5 },
  { name: '更长更快', rounds: [4, 6, 8], gap: 0.5, on: 0.38,
    intro: ['第二章：序列更长，播放得也更快。', '小技巧：把颜色编成一句话来记，比如「红黄绿蓝」。'],
    rocks: [[1.6, -9.6, 1.2], [0.6, -10.6, 2.4], [-0.6, -11.4, 3.6]] },
  { name: '倒序回忆', rounds: [4, 6], gap: 0.6, on: 0.45, reverse: true,
    intro: ['最后一章：我会正常播放序列，但你要倒着踩回来。', '从最后亮起的那块开始，一路踩回第一块。'],
    rocks: [[-10, 4, 2.1], [-8.8, 4.8, 1.0]] },
];

export default function kimi(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'kimi', title: 'Kimi · 月之暗面', short: 'Kimi', sub: '月之暗面', color: '#e9ecf5', hudColor: '#4a4f6e', origin: O,
    desc: '记忆游戏：记住月面石板亮起的顺序，按顺序踩一遍。序列会越来越长。',
    env: { top: '#000000', hor: '#14161f', bot: '#000000', fog: ['#07080d', 40, 130], hemi: ['#cfd6ff', '#1a1a22', 0.75], sun: ['#f4f6ff', 3.0], exp: 1.1, stars: 1 },
    start: O.clone().add(new V3(0, 0.05, 2.2)), startFacing: Math.PI, camYaw: 0, camPitch: 0.62, camDist: 11,
    phys: { g: 10, jump: 6 },
    chapters: CH,
    tokens: [[-8.2, 3.2, -6, 0], [8.8, 2.6, 5.5, 0], [-0.6, 4.3, -11.4, 1], [-10, 2.8, 4, 2]],
    intro: [
      api.D('Kimi', '欢迎来到月之暗面。我最擅长的事情，是记住很长很长的上下文。'),
      api.D('Kimi', '站到中间的月石上，我会点亮一串彩色石板。按同样的顺序踩一遍。'),
      api.D('Kimi', '每一轮都会在上一轮的基础上变长。全部记住，就算通过。'),
    ],
  });
  const pads = [];
  const scope = chapterScope(api, L);
  let ch = CH[0];
  const ROUNDS = () => ch.rounds;
  let seq = [], round = 0, state = 'idle', playT = 0, playIdx = 0, inputIdx = 0, onPad = -1, center, centerRing, earth;

  L.build = () => {
    const k = makeKit(api, L);
    k.cyl(0, -1.2, 0, 13, 1.2, '#9a9aa3', { seg: 40 });
    const moonMat = new THREE.MeshStandardMaterial({ color: '#b9b9c2', roughness: 1 });
    // 环形山
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.3, r = 9.5 + (i % 3);
      const cr = new THREE.Mesh(new THREE.TorusGeometry(0.5 + (i % 3) * 0.3, 0.12, 6, 20), moonMat);
      cr.rotation.x = Math.PI / 2; cr.position.copy(k.V(Math.cos(a) * r, 0.02, Math.sin(a) * r)); L.group.add(cr);
    }
    // 6 块记忆石板
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + i / 6 * Math.PI * 2;
      const x = Math.cos(a) * 5, z = Math.sin(a) * 5;
      const m = k.pad(x, 0, z, 1.25, COLORS[i], { h: 0.16, glow: 0.12, seg: 6 });
      m.material = m.material.clone();
      const l = k.light(COLORS[i], 0, 6, x, 1.2, z);
      pads.push({ m, l, x: O.x + x, z: O.z + z, flash: 0 });
    }
    center = k.cyl(0, 0, 0, 1.1, 0.25, '#d7d7e0', { seg: 24 });
    centerRing = k.pad(0, 0.25, 0, 0.7, '#e9ecf5', { glow: 0.4 });
    // 月岩 (代币藏在上面)
    k.cyl(-8.2, 0, -6, 1.1, 2.5, '#8e8e98', { seg: 7, r2: 0.8 });
    k.cyl(-6.8, 0, -6.6, 0.8, 1.2, '#9a9aa3', { seg: 6 });
    k.cyl(8.8, 0, 5.5, 1.0, 1.9, '#8e8e98', { seg: 7, r2: 0.75 });
    k.cyl(7.6, 0, 6.6, 0.7, 0.9, '#9a9aa3', { seg: 6 });
    // 天空中的地球
    earth = new THREE.Mesh(new THREE.SphereGeometry(9, 40, 24), new THREE.MeshStandardMaterial({ color: '#3d7bd9', emissive: '#0a2a66', emissiveIntensity: 0.5, roughness: 0.6, fog: false }));
    earth.position.copy(k.V(-35, 30, -70)); L.group.add(earth);
    for (let i = 0; i < 7; i++) {
      const land = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random() * 2.5, 10, 8), new THREE.MeshStandardMaterial({ color: '#5fb35a', roughness: 0.9, fog: false }));
      const d = new V3().randomDirection().multiplyScalar(7.6); land.position.copy(d); land.scale.set(1, 1, 0.35); land.lookAt(0, 0, 0); earth.add(land);
    }
    k.starfield(800, 170, '#ffffff', 0.6);
    k.sprite('站上中间的月石开始', 0, 1.7, 0, { scale: 0.5, bg: 'rgba(20,20,30,0.8)' });
  };
  // 本章额外的月岩 (代币在最高的一块上)
  L.loadChapter = (i) => {
    ch = CH[i];
    const k = scope.begin();
    (ch.rocks || []).forEach(([x, z, h], j) => k.cyl(x, 0, z, j === 0 && i === 2 ? 1.1 : 0.85, h, j % 2 ? '#9a9aa3' : '#8e8e98', { seg: 7, r2: 0.7 }));
    if (ch.reverse) k.sprite('倒序：从最后一块踩回第一块', 0, 2.5, 0, { scale: 0.45, bg: 'rgba(80,40,120,0.85)' });
  };
  const hud = (extra = '') => {
    const R = ROUNDS();
    const dots = R.map((n, i) => (i < round ? '●' : i === round ? '◐' : '○')).join(' ');
    api.setHud(`${ch.reverse ? '<b>倒序</b>　' : ''}上下文长度 <b>${R[Math.min(round, R.length - 1)]}</b>　进度 ${dots}${extra ? '<br>' + extra : ''}`);
  };
  function newGame() {
    seq = []; for (let i = 0; i < 8; i++) { let n; do { n = (Math.random() * 6) | 0; } while (n === seq[i - 1]); seq.push(n); }
    round = 0; state = 'idle';
  }
  function flash(i, dur = 0.45) { pads[i].flash = dur; api.Audio.pad(i); }
  L.enter = () => { newGame(); onPad = -1; hud('站上中间的月石，开始第一轮'); };
  L.update = (dt, t) => {
    if (!pads.length) return;
    earth.rotation.y += dt * 0.05;
    for (const p of pads) {
      p.flash = Math.max(0, p.flash - dt);
      const on = p.flash > 0;
      p.m.material.emissiveIntensity = on ? 2.6 : 0.12; p.l.intensity = on ? 9 : 0;
      p.m.position.y = O.y + 0.08 - (on ? 0.04 : 0);
    }
    centerRing.material.emissiveIntensity = state === 'idle' ? 0.6 + Math.sin(t * 4) * 0.5 : 0.1;
    const pl = api.player;
    const onCenter = Math.hypot(pl.pos.x - O.x, pl.pos.z - O.z) < 1.1 && pl.onGround;
    if (state === 'idle' && onCenter && !api.S.locked) {
      state = 'play'; playT = 0.8; playIdx = 0; hud('仔细看……');
    }
    if (state === 'play') {
      playT -= dt;
      if (playT <= 0) {
        if (playIdx < ROUNDS()[round]) { flash(seq[playIdx], ch.on); playIdx++; playT = ch.gap; }
        else { state = 'input'; inputIdx = 0; hud(`轮到你了：${ch.reverse ? '<b>倒着</b>' : '按顺序'}踩 <b>${ROUNDS()[round]}</b> 块石板`); }
      }
    }
    // 踩石板 (进入时触发一次)
    let cur = -1;
    if (pl.onGround) pads.forEach((p, i) => { if (Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 1.15) cur = i; });
    if (cur !== onPad) {
      onPad = cur;
      if (cur >= 0) {
        flash(cur, 0.3);
        if (state === 'input') {
          const n = ROUNDS()[round];
          const want = ch.reverse ? seq[n - 1 - inputIdx] : seq[inputIdx];
          if (cur === want) {
            inputIdx++;
            hud(`${inputIdx}/${n}`);
            if (inputIdx === n) {
              round++;
              api.Audio.good();
              if (round === ROUNDS().length) {
                state = 'done'; hud('全部记住了！');
                const last = L.chapter === CH.length - 1;
                api.winChapter(last ? '连倒序都难不倒你。正着记、倒着找——长上下文的精髓就是随时都能回头翻。' : `「${ch.name}」完成！${n} 步的序列，一步不差。`);
              }
              else { state = 'idle'; hud(`第 ${round} 轮通过！回到中间的月石，序列会变得更长`); api.toast('上下文 +2', 1500); }
            }
          } else {
            api.Audio.wrong(); api.toast('上下文丢失！回到中间重新看一遍', 2200);
            state = 'idle'; hud('上下文丢失……回到中间的月石重看一遍');
          }
        }
      }
    }
  };
  L.radar = () => pads.map((p, i) => ({ x: p.x, z: p.z, c: COLORS[i], r: p.flash > 0 ? 7 : 4.5 }));
  L.radarRange = 13;
  L.debug = () => ({ seq, round, state, ch, pads });
  L.hudSet = true;
  return L;
}
