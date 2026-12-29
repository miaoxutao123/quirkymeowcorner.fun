// Grok · 42号星域: 低重力太空跑酷, 移动平台, 一路都是吐槽路牌; 终点答题发射火箭
// 3 章: 42号星域 → 小行星带 (绕圈的星岩) → 黑洞边缘 (踩上去会崩塌的星岩)
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';

// 平台: [x, 顶面高度, z, 缩放, 选项]; 选项 move: [轴, 振幅, 速度] / orbit: [半径, 速度] / cp: 检查点 / crumble: 会崩塌
const CH = [
  {
    name: '42号星域', finish: [0, 5, -54],
    plats: [
      [0, 0, 0, 2.8], [0, 0.5, -8, 1.1], [2.5, 1.2, -13, 1, { move: ['x', 3, 0.7] }], [0, 2, -18, 1.4, { cp: 1 }],
      [-3, 2.5, -23.5, 1, { move: ['y', 1.2, 0.9] }], [0, 3, -29, 1], [6.5, 3, -29, 0.8], [3, 3.5, -34.5, 1, { move: ['z', 2, 0.8] }],
      [0, 4, -40.5, 1.4, { cp: 1 }], [-2.5, 4.5, -46, 1, { move: ['x', 2.5, 1.0] }],
    ],
    q: '生命、宇宙以及一切的终极答案是？', opts: [['24', '24？你把答案倒过来念了。宇宙不接受倒装句。'], ['0', '0？太悲观了吧，朋友。'], ['42', null]],
    win: '答对了。当然是 42。问题是什么？没人知道。',
    signs: [['别慌。', -3.5, 2.4, -1], ['提示：跳之前先看看下面。下面什么都没有。', 3.8, 3.2, -9], ['这块石头在动。我知道，我也很惊讶。', 5, 3.6, -13],
      ['检查点。恭喜，你的进度现在被我记住了。暂时。', -2.6, 4.6, -18], ['想要隐藏代币？往右看。勇敢一点。', 3.4, 5.5, -27],
      ['这块会上下动。时机很重要，就像讲笑话。', -6.2, 4.8, -23.5], ['快到了。大概。宇宙很大的。', 0, 6.6, -40.5]],
  },
  {
    name: '小行星带', finish: [0, 4.5, -56],
    plats: [
      [0, 0, 0, 2.8], [0, 0.5, -8, 1], [0, 1, -14, 1, { orbit: [2.5, 0.8] }], [0, 1.5, -20, 1.4, { cp: 1 }],
      [3, 2, -25.5, 1, { move: ['y', 1.5, 0.8] }], [-1, 2.5, -31, 1, { orbit: [2, -0.9] }], [6, 2, -31, 0.8],
      [0, 3, -37, 1.4, { cp: 1 }], [-3, 3.5, -42.5, 1, { move: ['x', 3, 0.9] }], [0, 4, -48, 1],
    ],
    q: '想搭车游银河系，最重要的随身物品是？', opts: [['手机', '手机？银河系可没有信号。'], ['毛巾', null], ['雨伞', '雨伞？太空里不下雨。大概。']],
    win: '毛巾！一个知道自己毛巾在哪儿的人，才是真正靠谱的银河搭车客。',
    signs: [['欢迎来到小行星带。这里的石头都爱转圈。', -3.8, 2.4, -2], ['跟着它转，别跟它较劲。', 3.6, 3.2, -14],
      ['右边那块孤零零的石头上好像有东西。', 3.5, 4.4, -28], ['往前看。往前看就对了。', -3, 6, -42]],
    intro: ['第二章：小行星带。有些星岩会绕着圈转，看准时机再跳。'],
  },
  {
    name: '黑洞边缘', finish: [0, 5, -56],
    plats: [
      [0, 0, 0, 2.8], [0, 0.5, -7.5, 1, { crumble: 1 }], [-2.5, 1, -12.5, 1, { crumble: 1 }], [0, 1.5, -17.5, 1.4, { cp: 1 }],
      [2.5, 2, -22.5, 1, { move: ['x', 2.5, 1.0] }], [0, 2.5, -27.5, 1, { crumble: 1 }], [-2.5, 3, -32.5, 1, { crumble: 1 }],
      [0, 3.5, -37.5, 1.4, { cp: 1 }], [2.5, 4, -42.5, 1, { orbit: [2, 0.9] }], [0, 4.5, -48, 1, { crumble: 1 }],
    ],
    q: '「Grok」这个词的本意是？', opts: [['深刻地理解', null], ['大声咆哮', '咆哮？那是 Growl。拼写很重要。'], ['吃饱喝足', '吃饱喝足？……其实我也想。']],
    win: '没错。Grok 出自科幻小说，意思是彻底地、直觉地理解一件事。你已经 grok 这片星域了。',
    signs: [['这里离黑洞很近。站久了，石头会被吸走。', -3.8, 2.4, -2], ['裂开的石头别停留。我是认真的。', 3.6, 3.6, -12],
      ['检查点不会塌。这是我唯一的承诺。', -3, 4.2, -17.5], ['两块石头之间的半空中有东西在闪。跳高一点。', -5.2, 4.8, -28]],
    intro: ['最后一章：黑洞边缘。有裂纹的星岩踩上去一会儿就会崩塌，过一阵才会重新出现。', '别犹豫，一路跳过去。'],
  },
];

export default function grok(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'grok', title: 'Grok · 42号星域', short: 'Grok', sub: '42号星域', color: '#ff6a3d', origin: O,
    desc: '<b>低重力</b>太空跑酷！跳过漂浮的星岩到达终点并答对问题。按住 Shift 冲刺可以跳得更远。',
    env: { top: '#020308', hor: '#1d1b2e', bot: '#000000', fog: ['#0b0a14', 40, 140], hemi: ['#c9c6ff', '#2a2233', 1.0], sun: ['#fff4e8', 2.8], exp: 1.1, stars: 1 },
    start: O.clone().add(new V3(0, 0.05, 2)), startFacing: Math.PI, camYaw: 0, camPitch: 0.36, camDist: 9.5,
    phys: { g: 9, jump: 6.5, air: 9 }, killY: -12,
    fallText: '你飘进了虚空。虚空表示：无所谓。',
    chapters: CH,
    tokens: [[-3, 5.4, -23.5, 0], [6.5, 3.7, -29, 0], [6, 2.7, -31, 1], [-1.25, 4.6, -30, 2]],
    intro: [
      api.D('Grok', '哟，欢迎来到 42 号星域。这里重力只有平时的四成，所以别跳太嗨——跳过头我可不负责。'),
      api.D('Grok', '前面有些星岩会动。站稳了它会带着你走。掉下去？没事，宇宙很大，会把你送回检查点的。'),
      api.D('Grok', '每段路的终点都有一道题。提示：别想太复杂。真的。'),
    ],
  });
  const scope = chapterScope(api, L);
  let movers = [], crumbles = [], pads = [], cps = [], rocket, rocketT = -1, knockCd = 0, flame, ch = CH[0];

  L.build = () => {
    const k = makeKit(api, L);
    flame = new THREE.PointLight('#ff8a3d', 0, 12, 2); L.group.add(flame);
    k.starfield(700, 180, '#ffffff', 0.7);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(30, 40, 20), new THREE.MeshStandardMaterial({ color: '#3a2e55', emissive: '#1a1030', roughness: 0.9, fog: false }));
    planet.position.copy(k.V(70, -10, -80)); L.group.add(planet);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(30.8, 40, 20), new THREE.MeshBasicMaterial({ color: '#ff6a3d', transparent: true, opacity: 0.15, side: THREE.BackSide, fog: false }));
    rim.position.copy(planet.position); L.group.add(rim);
    for (let i = 0; i < 18; i++) {
      const m = k.clone('AstroPlat', (Math.random() - 0.5) * 60 + (i % 2 ? 22 : -22), -8 + Math.random() * 20, -Math.random() * 70, 0.3 + Math.random() * 0.6);
      m.userData.spin = (Math.random() - 0.5) * 0.4;
      L.deco = (L.deco || []).concat(m);
    }
    // 黑洞 (第三章远景)
    const hole = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), new THREE.MeshBasicMaterial({ color: '#000000', fog: false }));
    const disk = new THREE.Mesh(new THREE.RingGeometry(10, 22, 64), new THREE.MeshBasicMaterial({ color: '#ff8a3d', side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false }));
    disk.rotation.x = 1.25; L.blackHole = new THREE.Group(); L.blackHole.add(hole, disk); L.blackHole.position.copy(k.V(-45, 18, -95));
    L.group.add(L.blackHole);
  };

  L.loadChapter = (i) => {
    ch = CH[i];
    const k = scope.begin();
    movers = []; crumbles = []; pads = []; cps = [];
    for (const [x, y, z, s, opt = {}] of ch.plats) {
      const m = k.clone('AstroPlat', x, y, z, s);
      const c = k.col({ type: 'circle', tag: 'plat', x: O.x + x, z: O.z + z, r: 1.6 * s, top: O.y + y, bottom: O.y + y - 0.9 * s, obj: m });
      const base = new V3(O.x + x, O.y + y, O.z + z);
      let mv = null;
      if (opt.move) mv = { m, c, base, axis: opt.move[0], amp: opt.move[1], sp: opt.move[2], ph: Math.random() * 6 };
      if (opt.orbit) mv = { m, c, base, orbit: opt.orbit[0], sp: opt.orbit[1], ph: Math.random() * 6 };
      if (mv) movers.push(mv);
      if (opt.crumble) {
        // 裂纹: 几道红色的发光线
        for (let j = 0; j < 3; j++) {
          const crack = new THREE.Mesh(new THREE.BoxGeometry(1.8 * s, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: '#ff5a36' }));
          crack.position.set(0, 0.02, (j - 1) * 0.5 * s); crack.rotation.y = (j - 1) * 0.6; m.add(crack);
        }
        crumbles.push({ m, c, base, top: c.top, t: 0, gone: 0 });
      }
      if (opt.cp) {
        const ring = k.pad(x, y + 0.02, z, 0.6, '#ff6a3d', { glow: 0.3 });
        cps.push({ c, ring, pos: base.clone().add(new V3(0, 0.05, 0)), on: false });
      }
    }
    // 终点平台
    const [fx, fy, fz] = ch.finish;
    k.box(fx, fy - 1, fz, 10, 1, 8, '#2b2838', { round: 0.3 });
    k.box(fx, fy - 1.6, fz, 8.6, 0.6, 6.6, '#1a1824', { col: false });
    cps.push({ c: L.cols[L.cols.length - 1], ring: null, pos: new V3(O.x + fx, O.y + fy + 0.05, O.z + fz + 3), on: false });
    // 答案按钮 (每章打乱位置)
    const order = [0, 1, 2].sort(() => Math.random() - 0.5);
    order.forEach((oi, slot) => {
      const [label, snark] = ch.opts[oi];
      const x = fx + (slot - 1) * 3;
      const p = k.pad(x, fy, fz - 1, 0.9, '#8a8aa0', { glow: 0.3 });
      k.sprite(label, x, fy + 1.4, fz - 1, { scale: 0.75, bg: 'rgba(20,18,30,0.9)' });
      pads.push({ label, snark, p, x: O.x + x, z: O.z + fz - 1 });
    });
    k.sprite(ch.q, fx, fy + 3.2, fz - 2.5, { scale: 0.6, bg: 'rgba(255,106,61,0.9)' });
    rocket = k.clone('Rocket', fx, fy, fz - 3.3, 1.1);
    for (const [t, x, y, z] of ch.signs) k.sprite(t, x, y, z, { scale: 0.5, bg: 'rgba(240,240,240,0.92)', fg: '#111' });
    L.start = O.clone().add(new V3(0, 0.05, 2));
    L.blackHole.visible = i === 2;
  };

  L.enter = () => {
    rocketT = -1; knockCd = 0; flame.intensity = 0;
    rocket.visible = true;
    cps.forEach((c) => { c.on = false; if (c.ring) c.ring.material.emissiveIntensity = 0.3; });
    crumbles.forEach((c) => { c.t = 0; c.gone = 0; c.m.visible = true; c.c.top = c.top; c.m.position.copy(c.base); });
    api.setHud(`跳到终点，站上正确答案的按钮　<small>终点题目：${ch.q}</small>`);
  };
  L.onRespawn = () => { crumbles.forEach((c) => { c.t = 0; c.gone = 0; c.m.visible = true; c.c.top = c.top; c.m.position.copy(c.base); }); };
  L.update = (dt, t) => {
    if (!rocket) return;
    for (const mv of movers) {
      const np = mv.base.clone();
      if (mv.orbit) { const a = t * mv.sp + mv.ph; np.x += Math.cos(a) * mv.orbit; np.z += Math.sin(a) * mv.orbit; }
      else np[mv.axis] += Math.sin(t * mv.sp + mv.ph) * mv.amp;
      const d = np.clone().sub(mv.m.position);
      if (d.lengthSq() > 4) d.set(0, 0, 0);   // 首帧
      mv.m.position.copy(np);
      const c = mv.c; c.x = np.x; c.z = np.z; c.top = np.y; c.bottom = np.y - 0.9; c.d = d;
    }
    (L.deco || []).forEach((m) => { m.rotation.y += dt * m.userData.spin; });
    if (L.blackHole.visible) L.blackHole.children[1].rotation.z += dt * 0.3;
    const pl = api.player;
    // 崩塌的星岩: 站上 0.8 秒后开始下沉消失, 3 秒后复原
    for (const cr of crumbles) {
      if (cr.gone > 0) {
        cr.gone -= dt;
        cr.m.position.y -= dt * 4;
        if (cr.gone <= 0) { cr.m.position.copy(cr.base); cr.m.visible = true; cr.c.top = cr.top; cr.t = 0; }
        continue;
      }
      if (pl.onGround && pl.groundCol === cr.c) cr.t += dt; else if (cr.t > 0) cr.t += dt;   // 一旦踩过就开始倒计时
      if (cr.t > 0) cr.m.position.set(cr.base.x + Math.sin(t * 60) * 0.05 * Math.min(1, cr.t * 2), cr.base.y, cr.base.z);
      if (cr.t > 0.8) { cr.gone = 3; cr.c.top = -1000; api.Audio.bump(); setTimeout(() => { if (cr.gone > 0) cr.m.visible = false; }, 600); }
    }
    // 检查点
    if (pl.onGround) for (const cp of cps) {
      if (pl.groundCol === cp.c && !cp.on) {
        cps.forEach((q) => { q.on = false; if (q.ring) q.ring.material.emissiveIntensity = 0.3; });
        cp.on = true; L.checkpoint = cp.pos.clone();
        if (cp.ring) { cp.ring.material.emissiveIntensity = 2.5; api.Audio.good(); api.toast('检查点已保存'); }
      }
    }
    // 答题
    knockCd -= dt;
    if (rocketT < 0 && knockCd <= 0 && pl.onGround && !api.S.locked) {
      for (const p of pads) {
        if (Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 0.9) {
          if (!p.snark) {
            rocketT = 0; api.Audio.solve(); p.p.material.emissive.set('#ff6a3d'); p.p.material.emissiveIntensity = 3;
            api.toast(ch.win, 3500);
          } else {
            api.Audio.bad(); knockCd = 1.2;
            api.toast(p.snark, 2600);
            pl.vel.set(0, 6, 7); pl.onGround = false;
          }
          break;
        }
      }
    }
    // 火箭发射
    if (rocketT >= 0) {
      rocketT += dt;
      const lift = rocketT < 1.2 ? 0 : (rocketT - 1.2) ** 2 * 4;
      const by = O.y + ch.finish[1];
      rocket.position.y = by + lift;
      rocket.position.x = O.x + ch.finish[0] + (rocketT < 1.2 ? Math.sin(rocketT * 60) * 0.03 : 0);
      flame.position.copy(rocket.position).add(new V3(0, -0.3, 0)); flame.intensity = 15;
      for (let i = 0; i < 3; i++) api.sparks.emit(rocket.position.clone().add(new V3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)), new V3((Math.random() - 0.5) * 2, -6 - Math.random() * 3, (Math.random() - 0.5) * 2), i ? '#ffb347' : '#ffffff', 0.4, 0.8, 2);
      if (rocketT > 3.2 && !L.won) {
        rocket.visible = false; flame.intensity = 0; rocketT = -2;
        const last = L.chapter === CH.length - 1;
        api.winChapter(last ? '三段星路全部跑完。你已经彻底 grok 了这片宇宙。不用谢，祝你好运。' : `火箭飞走了。「${ch.name}」完成——下一段路更刺激。`);
      }
    }
  };
  L.radar = () => movers.map((m) => ({ x: m.m.position.x, z: m.m.position.z, c: '#888' }))
    .concat(crumbles.filter((c) => c.gone <= 0).map((c) => ({ x: c.m.position.x, z: c.m.position.z, c: '#ff5a36', r: 3 })))
    .concat(cps.filter((c) => c.ring).map((c) => ({ x: c.pos.x, z: c.pos.z, c: '#ff6a3d', shape: 'ring' })), [{ x: O.x + ch.finish[0], z: O.z + ch.finish[2], c: '#ff6a3d', r: 5, shape: 'diamond' }]);
  L.radarRange = 24;
  L.debug = () => ({ movers, crumbles, pads, cps });
  L.hudSet = true;
  return L;
}
