// ChatGPT · 下一个词: 贪吃蛇 + 预测下一个词
// Clawd 自动前进, 方向键转向; 吃掉正确的下一个词让句子变长 (尾巴), 吃错或撞到自己会丢词
// 3 章: 打个招呼 → 续写古诗 (以假乱真的干扰词) → 调高温度 (干扰词更多、词泡会漂移)
import * as THREE from 'three';
import { makeKit, baseLevel, V3 } from './kit.js';

const JUNK = ['香蕉', '量子', '咕噜', '404', '猫猫', '周一', '螺丝', '彩虹', '披萨', '???', '喵', '土豆', '摸鱼', '宇宙', '咖啡'];
const CH = [
  { name: '打个招呼', words: ['你好！', '有', '什么', '我', '可以', '帮', '你的', '吗？'], speed: 1.0, n: 3, drift: 0 },
  {
    name: '续写古诗', speed: 1.1, n: 3, drift: 0,
    words: ['床前', '明月光', '疑是', '地上霜', '举头', '望明月', '低头', '思故乡'],
    near: [['窗前', '门前'], ['太阳光', '灯笼光'], ['原来是', '好像是'], ['水中月', '天上霜'], ['抬头', '点头'], ['看星星', '望太阳'], ['弯腰', '回头'], ['想吃饭', '回故乡']],
    intro: ['第二章：帮我续写一首家喻户晓的诗。', '这次的干扰词都长得很像正确答案——语言模型也常常在这种地方犯错。'],
  },
  {
    name: '调高温度', speed: 1.2, n: 4, drift: 1.1,
    words: ['温度', '越', '高', '，', '模型', '的', '回答', '越', '有创意'],
    near: [['湿度', '速度'], ['很', '不'], ['低', '冷'], ['。', '！'], ['天气', '冰箱'], ['地', '得'], ['温度', '电量'], ['不', '很'], ['无聊', '准确']],
    intro: ['最后一章，我把「温度」调高了：词泡会四处漂移，干扰词也变多了。', '连标点符号也是一个 Token 哦。'],
  },
];
const HALF = 10.4;   // 场地半宽 (可活动范围)

export default function chatgpt(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'chatgpt', title: 'ChatGPT · 下一个词', short: 'ChatGPT', sub: '下一个词', color: '#10a37f', origin: O,
    desc: '贪吃蛇 + 预测下一个词：吃掉能接上句子的词，句子会变成你的尾巴。',
    env: { top: '#e9f6f1', hor: '#ffffff', bot: '#dff1ea', fog: ['#eef8f4', 45, 120], hemi: ['#ffffff', '#9fc9b8', 1.35], sun: ['#ffffff', 2.2], exp: 1.0 },
    start: O.clone().add(new V3(0, 0.05, 4)), startFacing: Math.PI, camYaw: 0,
    camera: { pos: new V3(0, 23, 11), look: new V3(0, 0, 0.6) },
    chapters: CH,
    tokens: [[-9.4, 0.7, -9.4, 0], [9.4, 0.7, 9.4, 0], [-9.4, 0.7, 9.4, 1], [9.4, 0.7, -9.4, 2]],
    intro: [
      api.D('ChatGPT', '你好！我是一个语言模型。我的工作说穿了只有一件事：预测下一个词。'),
      api.D('ChatGPT', '现在轮到你了。Clawd 会自动前进，用方向键转向。'),
      api.D('ChatGPT', '吃掉能接上句子的那个词，句子会像尾巴一样跟在你后面。吃错了或者咬到自己的尾巴，就会忘掉词。'),
    ],
  });
  const bubbles = [];
  const tail = [];
  let hist = [], heading = null, progress = 0, cutCd = 0, segGeo, segMats, k, ch = CH[0];

  L.build = () => {
    k = makeKit(api, L);
    k.box(0, -0.6, 0, 23.4, 0.6, 23.4, '#f7fbf9', { round: 0.15 });
    // 网格线
    const grid = new THREE.GridHelper(22, 11, '#bfe3d5', '#d9efe6'); grid.position.copy(k.V(0, 0.01, 0)); L.group.add(grid);
    const wall = (x, z, w, d) => k.box(x, 0, z, w, 1.8, d, '#10a37f', { round: 0.2 });
    wall(0, -11.4, 23.4, 0.8); wall(0, 11.4, 23.4, 0.8); wall(-11.4, 0, 0.8, 22); wall(11.4, 0, 0.8, 22);
    // 场景中的装饰光标
    k.sprite('▍', 0, 6, -14, { scale: 1.4, bg: 'rgba(0,0,0,0)', fg: '#10a37f' });
    segGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    segMats = [new THREE.MeshStandardMaterial({ color: '#10a37f', roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#e6f6f0', roughness: 0.4 })];
    for (let i = 0; i < 4; i++) {
      const b = { obj: k.clone('Bubble', 0, 0.3, 0, 1.1), label: null, word: '', ok: false, vel: new V3() };
      b.label = api.textSprite(' ', { scale: 0.75 }); L.group.add(b.label);
      b.obj.visible = b.label.visible = false;
      bubbles.push(b);
    }
  };
  L.loadChapter = (i) => { ch = CH[i]; };

  function freeSpot() {
    for (let n = 0; n < 60; n++) {
      const x = (Math.random() * 2 - 1) * (HALF - 1.2), z = (Math.random() * 2 - 1) * (HALF - 1.2);
      const w = new V3(O.x + x, O.y, O.z + z);
      if (w.distanceTo(api.player.pos) < 4) continue;
      if (tail.some((s) => s.obj.position.distanceTo(w) < 1.5)) continue;
      if (bubbles.some((b) => b.obj.visible && b.obj.position.distanceTo(w) < 3)) continue;
      return w;
    }
    return new V3(O.x, O.y, O.z - 6);
  }
  function placeBubble(b, word, ok) {
    b.word = word; b.ok = ok; b.obj.visible = true; b.label.visible = true;
    b.obj.position.copy(freeSpot()).setY(O.y + 0.3);
    const a = Math.random() * Math.PI * 2; b.vel.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(ch.drift);
    b.label.redraw(word, '#ffffff', 'rgba(43,38,34,0.85)');
  }
  function newRound() {
    if (progress >= ch.words.length) return;
    const near = (ch.near?.[progress] || []).slice();
    const junk = JUNK.filter((w) => !ch.words.includes(w)).sort(() => Math.random() - 0.5);
    const wrong = near.concat(junk).slice(0, ch.n - 1);
    const words = [[ch.words[progress], true], ...wrong.map((w) => [w, false])].sort(() => Math.random() - 0.5);
    bubbles.forEach((b, i) => {
      if (i < words.length) placeBubble(b, ...words[i]);
      else { b.obj.visible = false; b.label.visible = false; }
    });
    hud();
  }
  function hud() {
    const done = ch.words.slice(0, progress).join('');
    api.setHud(`<span style="font-family:var(--mono)">${done}<b style="border-bottom:2px solid #10a37f">${progress < ch.words.length ? '＿＿' : ''}</b></span>`
      + `<br><small>方向键 / WASD 转向　吃掉能接上句子的词　(${progress}/${ch.words.length})</small>`);
  }
  function addSeg(word) {
    const obj = new THREE.Mesh(segGeo, segMats[tail.length % 2]); obj.castShadow = true;
    const label = api.textSprite(word, { scale: 0.55, bg: 'rgba(16,163,127,0.92)' });
    const idx = hist.length - 1 - (tail.length + 1) * 7;
    obj.position.copy(hist[Math.max(0, idx)] || api.player.pos).y += 0.31;
    L.group.add(obj, label);
    tail.push({ obj, label, word });
  }
  function cutTail(n) {
    while (tail.length > n) {
      const s = tail.pop();
      api.sparks.burst(s.obj.position.clone().add(new V3(0, 0.4, 0)), 10, { color: '#10a37f', speed: 2, up: 1.5, size: 0.25, life: 0.5 });
      L.group.remove(s.obj, s.label);
    }
    progress = tail.length;
  }
  function reset() {
    cutTail(0); heading = null; hist = []; cutCd = 0;
    api.player.pos.copy(L.start); api.player.vel.set(0, 0, 0); api.player.facing = Math.PI;
    newRound();
  }
  L.enter = () => {
    api.PHYS.speed = ch.speed;
    reset();
    api.S.inputOverride = () => {
      const tm = api.touchMove;
      if (Math.hypot(tm.x, tm.y) > 0.5) setHeading(Math.abs(tm.x) > Math.abs(tm.y) ? Math.sign(tm.x) : 0, Math.abs(tm.x) > Math.abs(tm.y) ? 0 : -Math.sign(tm.y));
      return { move: heading ? heading.clone() : new V3(), running: false };
    };
  };
  L.exit = () => { cutTail(0); };
  L.onRespawn = () => {};
  function setHeading(x, z) {
    if (heading && heading.x === -x && heading.z === -z && tail.length) return;   // 不能掉头
    if (heading && heading.x === x && heading.z === z) return;
    heading = new V3(x, 0, z);
  }
  const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  L.onKey = (code) => {
    if (DIRS[code]) { setHeading(...DIRS[code]); return true; }
    if (code === 'KeyR') { reset(); return true; }
    return false;
  };

  L.update = (dt, t) => {
    if (!bubbles.length) return;
    const p = api.player.pos;
    // 记录路径, 尾巴沿路径跟随
    const last = hist[hist.length - 1];
    if (!last || last.distanceTo(p) > 0.12) { hist.push(p.clone()); if (hist.length > 400) hist.shift(); }
    tail.forEach((s, i) => {
      const idx = hist.length - 1 - (i + 1) * 7;
      const want = hist[Math.max(0, idx)];
      s.obj.position.lerp(new V3(want.x, want.y + 0.31, want.z), 1 - Math.exp(-20 * dt));
      s.obj.rotation.y = Math.sin(t * 3 + i) * 0.2;
      s.label.position.copy(s.obj.position).add(new V3(0, 0.75, 0));
    });
    // 词泡
    for (const b of bubbles) {
      if (!b.obj.visible) continue;
      if (ch.drift && !api.S.locked) {
        // 漂移, 碰到场地边缘反弹
        b.obj.position.addScaledVector(b.vel, dt);
        for (const ax of ['x', 'z']) {
          const off = b.obj.position[ax] - O[ax];
          if (Math.abs(off) > HALF - 1) { b.vel[ax] = -Math.sign(off) * Math.abs(b.vel[ax]); b.obj.position[ax] = O[ax] + Math.sign(off) * (HALF - 1); }
        }
      }
      b.obj.rotation.y = Math.sin(t * 1.5 + b.obj.position.x) * 0.4;
      b.obj.position.y = O.y + 0.3 + Math.sin(t * 2.5 + b.obj.position.z) * 0.12;
      b.label.position.copy(b.obj.position).add(new V3(0, 1.75, 0));
      if (api.S.locked || L.won) continue;
      if (Math.hypot(b.obj.position.x - p.x, b.obj.position.z - p.z) < 1.05) {
        if (b.ok) {
          api.Audio.good();
          api.sparks.burst(b.obj.position.clone().add(new V3(0, 0.8, 0)), 20, { color: '#10a37f', speed: 3, up: 2, size: 0.3, life: 0.6 });
          addSeg(b.word); progress = tail.length;
          if (progress >= ch.words.length) {
            bubbles.forEach((q) => { q.obj.visible = false; q.label.visible = false; });
            hud(); heading = null;
            const s = ch.words.join('');
            const last = L.chapter === CH.length - 1;
            api.winChapter(last ? `「${s}」——没错！温度高时我更爱冒险，温度低时我更稳妥。你已经是合格的「下一个词」预测器了！` : `「${s}」——你一个词一个词地预测出了整句话！`);
            return;
          }
          newRound();
        } else {
          api.Audio.bad(); api.toast(`「${b.word}」接不上这句话……`, 1500);
          cutTail(Math.max(0, tail.length - 1));
          newRound();
        }
        break;
      }
    }
    // 咬到自己的尾巴
    cutCd -= dt;
    if (cutCd <= 0 && heading) {
      for (let i = 2; i < tail.length; i++) {
        const s = tail[i].obj.position;
        if (Math.hypot(s.x - p.x, s.z - p.z) < 0.5) {
          api.Audio.bad(); api.toast('咬到自己的尾巴了，后面的词都忘了！', 1800);
          cutTail(i); cutCd = 1; newRound();
          break;
        }
      }
    }
  };
  L.radar = () => bubbles.filter((b) => b.obj.visible).map((b) => ({ x: b.obj.position.x, z: b.obj.position.z, c: '#10a37f', r: 4.5 }));
  L.radarRange = 14;
  L.debug = () => ({ bubbles, tail, progress });
  L.hudSet = true;
  return L;
}
