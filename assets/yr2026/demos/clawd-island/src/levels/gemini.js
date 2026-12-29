// Gemini · 双子镜像: 你控制 Clawd, 镜子另一边的蓝色双子按"镜像规则"同步移动
// 3 章: 左右镜像 → 前后颠倒 → 中心对称. 利用两边不同的墙让两只 Clawd 错开位置, 同时站上各自的星形按钮
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';

// 每章: 镜像规则 (mx: 左右相反, mz: 前后相反), 起点, 两侧墙体 [x, z, 宽, 深], 按钮位置
const CH = [
  {
    name: '左右镜像', mx: true, mz: false, p: [3, 6], t: [-3, 6],
    wallsR: [[4.9, 0, 1.0, 2.0], [2.8, -3, 4.4, 0.6], [9.0, -3, 4.0, 0.6]],
    wallsL: [[-1.9, 0, 1.0, 2.0], [-1.3, -3, 1.4, 0.6], [-7.5, -3, 7.0, 0.6]],
    padR: [5.8, -8], padL: [-2.8, -8],
  },
  {
    name: '前后颠倒', mx: false, mz: true, p: [5.8, 6], t: [-5.8, -6],
    wallsR: [[10.3, 6, 1.0, 2.0], [4.55, -3, 7.9, 0.6], [10.75, -3, 0.5, 0.6]],
    wallsL: [[-4.3, -6, 1.0, 2.0], [-8.75, 3, 4.5, 0.6], [-2.3, 3, 3.4, 0.6]],
    padR: [9.4, -8], padL: [-5.2, 8],
    intro: ['第二面镜子有点怪：这次左右动作一致，但前后是反的。', '你往前走，双子就往后退。两边的隔墙和缺口位置也换了。'],
  },
  {
    name: '中心对称', mx: true, mz: true, p: [3, 6], t: [-3, -6],
    wallsR: [[5.9, 6, 1.0, 2.0], [1.05, -3, 0.9, 0.6], [7.25, -3, 7.5, 0.6]],
    wallsL: [[-10.1, 3, 1.8, 0.6], [-3.8, 3, 6.4, 0.6]],
    padR: [2.5, -8], padL: [-8.1, 8],
    intro: ['最后一面镜子是「中心对称」：左右和前后全都是反的。', '提示：找一面能挡住你、却挡不住她的墙。'],
  },
];

export default function gemini(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'gemini', title: 'Gemini · 双子镜像', short: 'Gemini', sub: '双子镜像', color: '#8ab4f8', origin: O,
    desc: '你和镜子里的<b>双子</b>按镜像规则同步移动。利用障碍物错开位置，让两只 Clawd <b>同时</b>站上各自的星形按钮。',
    env: { top: '#1b2a6b', hor: '#b7a8ff', bot: '#2a2f6b', fog: ['#7c79c9', 40, 110], hemi: ['#dfe4ff', '#5a4c8a', 1.25], sun: ['#ffffff', 2.4], exp: 1.05, stars: 0.6 },
    start: O.clone().add(new V3(3, 0.05, 6)), startFacing: Math.PI, camYaw: 0,
    camera: { pos: new V3(0, 19, 12.5), look: new V3(0, 0, -0.5) },
    chapters: CH,
    tokens: [[9.5, 0.7, 7.5, 0], [-9.5, 0.7, -1, 0], [-10, 0.7, -1.5, 1], [-10.2, 0.7, -8.2, 2]],
    intro: [
      api.D('Gemini', '欢迎来到双子镜像。我是多模态的——这里的一切都有两面。'),
      api.D('Gemini', '你往左，镜子里的她就往右；你往前，她也往前。'),
      api.D('Gemini', '两边的墙不一样。贴着墙走，可以让一个停下、另一个继续——这样就能错开位置。按 R 两只一起回到起点。'),
    ],
  });
  L.twinCols = [];
  const scope = chapterScope(api, L);
  let twin, rig, padR, padL, star, glowR, glowL, ch = CH[0];

  L.build = () => {
    const k = makeKit(api, L);
    const both = { cols: L.cols, cols2: L.twinCols };
    // 地面
    k.box(5.8, -0.5, 0, 10.4, 0.5, 18, '#ffe6d6', { round: 0.1, ...both });
    k.box(-5.8, -0.5, 0, 10.4, 0.5, 18, '#d8e1ff', { round: 0.1, ...both });
    // 中间的镜子
    const mirror = k.box(0, -0.5, 0, 1.2, 3.2, 18.6, new THREE.MeshStandardMaterial({ color: '#cfd8ff', metalness: 0.9, roughness: 0.08, emissive: '#5468c8', emissiveIntensity: 0.35 }), both);
    mirror.castShadow = false;
    // 外墙
    const wall = (x, z, w, d, c) => k.box(x, 0, z, w, 1.1, d, c, { round: 0.12, ...both });
    wall(11.3, 0, 0.6, 18.6, '#f2b89c'); wall(5.8, 9.3, 11.6, 0.6, '#f2b89c'); wall(5.8, -9.3, 11.6, 0.6, '#f2b89c');
    wall(-11.3, 0, 0.6, 18.6, '#a9b8f2'); wall(-5.8, 9.3, 11.6, 0.6, '#a9b8f2'); wall(-5.8, -9.3, 11.6, 0.6, '#a9b8f2');
    // 大号四角星 (Gemini 标志性的闪光)
    star = k.clone('Star4', 0, 5.2, -10.5, 3.2);
    k.light('#b7a8ff', 30, 30, 0, 6, -8);
    k.starfield(300, 120, '#e6e0ff', 0.5);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const s = k.clone('Star4', Math.cos(a) * 20, 2 + Math.sin(i * 3) * 4, Math.sin(a) * 16 - 4, 0.6 + (i % 3) * 0.3);
      s.userData.spin = 0.5 + (i % 4) * 0.3;
      L.deco = (L.deco || []).concat(s);
    }
    glowR = k.light('#ff9d6b', 0, 5, 0, 1, 0); glowL = k.light('#6b8cff', 0, 5, 0, 1, 0);
    // 双子
    rig = api.makeTwin('#6b8cff');
    L.group.add(rig.root);
    rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    twin = api.newBody(new V3(), Math.PI);
  };

  // 搭建某一章的隔墙和按钮
  L.loadChapter = (i) => {
    ch = CH[i];
    const k = scope.begin();
    for (const [x, z, w, d] of ch.wallsR) k.box(x, 0, z, w, 1.1, d, '#e98a6a', { round: 0.12, cols: L.cols });
    for (const [x, z, w, d] of ch.wallsL) k.box(x, 0, z, w, 1.1, d, '#6f86e6', { round: 0.12, cols: L.twinCols });
    padR = k.pad(ch.padR[0], 0, ch.padR[1], 0.8, '#ff9d6b', { glow: 0.4 });
    padL = k.pad(ch.padL[0], 0, ch.padL[1], 0.8, '#6b8cff', { glow: 0.4 });
    const s1 = k.clone('Star4', ch.padR[0], 0.15, ch.padR[1], 0.5); s1.rotation.x = -Math.PI / 2;
    const s2 = k.clone('Star4', ch.padL[0], 0.15, ch.padL[1], 0.5); s2.rotation.x = -Math.PI / 2;
    glowR.position.copy(padR.position).setY(O.y + 1); glowL.position.copy(padL.position).setY(O.y + 1);
    k.sprite('Clawd', ch.p[0], 2.0, ch.p[1] + 1.6, { scale: 0.5 });
    k.sprite('双子', ch.t[0], 2.0, ch.t[1] + 1.6, { scale: 0.5, bg: 'rgba(60,80,170,0.85)' });
    L.start = O.clone().add(new V3(ch.p[0], 0.05, ch.p[1]));
  };

  const reset = () => {
    api.player.pos.copy(L.start); api.player.vel.set(0, 0, 0); api.player.facing = Math.PI;
    twin.pos.set(O.x + ch.t[0], O.y + 0.05, O.z + ch.t[1]); twin.vel.set(0, 0, 0); twin.facing = Math.PI;
  };
  let winT = 0;
  L.enter = () => {
    reset(); winT = 0;
    api.ctx.collectors = [api.player, twin];
    api.camCtl.yaw = 0;
    const rule = (ch.mx ? '左右<b>相反</b>' : '左右相同') + '、' + (ch.mz ? '前后<b>相反</b>' : '前后相同');
    api.setHud(`镜像规则：${rule}<br><small>两只 Clawd 同时站上星形按钮　<kbd>R</kbd> 回到起点</small>`);
  };
  L.onRespawn = reset;
  L.onKey = (code) => {
    if (code === 'KeyR') { reset(); api.toast('两只 Clawd 回到起点'); api.Audio.blip(); return true; }
    if (code === 'Space') twin.jumpBuf = 0.15;
    return false;
  };
  L.afterPlayer = (dt, move, running) => {
    const m = new V3(ch.mx ? -move.x : move.x, 0, ch.mz ? -move.z : move.z);
    twin.coyote -= dt; twin.jumpBuf -= dt;
    for (let s = 0; s < 3; s++) api.physicsStep(twin, dt / 3, m, running, L.twinCols, true);
    api.turnToward(twin, m, dt);
    const hs = Math.hypot(twin.vel.x, twin.vel.z);
    if (twin.onGround && hs > 0.3) twin.walkPhase += dt * hs * 3.2;
    if (twin.pos.y < O.y - 5) reset();
  };
  const onPad = (b, pad) => Math.hypot(b.pos.x - pad.position.x, b.pos.z - pad.position.z) < 0.9 && b.onGround;
  L.update = (dt, t) => {
    if (!twin || !padR) return;
    api.animateRig(rig, twin, dt, Math.hypot(twin.vel.x, twin.vel.z));
    if (api.player.celebrate > 0) twin.celebrate = api.player.celebrate;
    star.rotation.y = t * 0.6; star.position.y = O.y + 5.2 + Math.sin(t) * 0.3;
    (L.deco || []).forEach((s) => { s.rotation.y += dt * s.userData.spin; });
    const a = onPad(api.player, padR), b = onPad(twin, padL);
    padR.material.emissiveIntensity = a ? 2.5 : 0.4; padL.material.emissiveIntensity = b ? 2.5 : 0.4;
    glowR.intensity = a ? 6 : 0; glowL.intensity = b ? 6 : 0;
    if (a && b && !L.won && !api.S.locked) {
      winT += dt;
      if (winT > 0.4) {
        winT = 0;
        api.sparks.burst(star.position.clone(), 80, { color: '#ffffff', speed: 6, up: 0, size: 0.5, life: 1.2, grav: 0 });
        const last = L.chapter === CH.length - 1;
        api.winChapter(last ? '三面镜子都被你看穿了。两个视角合二为一——这就是多模态的力量！' : `「${ch.name}」破解！下一面镜子的规则可不一样哦。`);
      }
    } else winT = 0;
  };
  L.radar = () => [{ x: padR.position.x, z: padR.position.z, c: '#ff9d6b', shape: 'ring' }, { x: padL.position.x, z: padL.position.z, c: '#6b8cff', shape: 'ring' }, { x: twin.pos.x, z: twin.pos.z, c: '#6b8cff', r: 4.5 }];
  L.radarRange = 14;
  L.hudSet = true;
  return L;
}
