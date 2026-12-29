// Qwen · 千问跑酷: 三车道无尽跑酷, 跳过栏架, 冲进正确答案的车道
// 3 章: 常识 → 科技与 AI → 脑筋急转弯, 每章答对 5 题, 3 颗心, 越往后越快
import * as THREE from 'three';
import { makeKit, baseLevel, V3, clamp } from './kit.js';

const LANES = [-2.2, 0, 2.2];
const GOAL = 5;
// [题目, 正确答案, 干扰项, 干扰项, 解析]
const BANKS = [
  [
    ['地球上面积最大的海洋是？', '太平洋', '大西洋', '印度洋', '太平洋约占全球海洋面积的一半。'],
    ['彩虹最外圈是什么颜色？', '红色', '紫色', '蓝色', '红光偏折最小，所以排在彩虹最外侧。'],
    ['一天一共有多少分钟？', '1440', '1200', '3600', '24 小时 × 60 分钟 = 1440。'],
    ['考拉主要吃什么？', '桉树叶', '竹子', '昆虫', '吃竹子的是大熊猫，考拉几乎只吃桉树叶。'],
    ['「光年」是什么单位？', '距离', '时间', '亮度', '光年是光在一年里走过的距离，约 9.46 万亿公里。'],
    ['闰年的二月有几天？', '29 天', '28 天', '30 天', '平年 28 天，闰年多一天。'],
    ['人体最大的器官是？', '皮肤', '肝脏', '大脑', '成年人的皮肤展开大约有 2 平方米。'],
    ['声音在哪里传得最快？', '钢铁中', '空气中', '真空中', '声音在固体里传得最快，在真空里根本不能传播。'],
    ['下面哪个不是中国古代四大发明？', '地动仪', '火药', '印刷术', '四大发明是造纸术、指南针、火药和印刷术。'],
    ['太阳系里最大的行星是？', '木星', '土星', '海王星', '木星的体积能装下 1300 多个地球。'],
    ['水的沸点是 100℃，这是在什么条件下？', '一个标准大气压', '任何地方', '高山上', '高山上气压低，水不到 100℃ 就开了。'],
    ['月亮自己会发光吗？', '不会，反射阳光', '会', '只在满月时会', '月光其实是月球表面反射的太阳光。'],
  ],
  [
    ['大语言模型的英文缩写是？', 'LLM', 'GPU', 'API', 'LLM = Large Language Model。'],
    ['1 字节（Byte）等于多少位（bit）？', '8', '16', '2', '1 Byte = 8 bit。'],
    ['二进制的 101 等于十进制的？', '5', '101', '3', '1×4 + 0×2 + 1×1 = 5。'],
    ['模型的「幻觉」指的是什么？', '编造不存在的内容', '看到幻象', '运行太慢', '模型有时会一本正经地编造事实，这叫幻觉。'],
    ['在大模型里，Token 大致是指？', '文本切成的小片段', '一种加密货币', '登录密码', '模型按 Token 读写文字，一个汉字大约是 1~2 个 Token。'],
    ['图灵测试想判断什么？', '机器能否像人一样对话', '电脑算得多快', '网速快不快', '如果人分不清对面是人还是机器，机器就算通过。'],
    ['Python 这个名字来自哪里？', '一部英国喜剧', '一种蟒蛇', '一位数学家', '作者喜欢喜剧《蒙提·派森的飞行马戏团》。'],
    ['网页显示「404」表示？', '找不到页面', '服务器很忙', '访问成功', '404 Not Found：服务器上没有这个页面。'],
    ['把模型的 Temperature 调高，回答会更？', '随机、有创意', '准确、保守', '简短', '温度越高，选词越随机；越低越稳定。'],
    ['训练时「过拟合」是什么意思？', '只会背训练题', '训练得太慢', '模型太大装不下', '过拟合就是死记硬背，换道新题就不会了。'],
    ['通常被认为是世界上第一位程序员的是？', '阿达·洛芙莱斯', '艾伦·图灵', '比尔·盖茨', '她在 19 世纪为分析机写出了第一个算法。'],
    ['「开源模型」最主要的特点是？', '权重公开可下载', '完全不要钱的网站', '只能在手机上用', '开源模型会公开权重，任何人都能下载和部署。'],
  ],
  [
    ['什么东西越洗越脏？', '水', '衣服', '碗', '洗东西的水会越洗越脏。'],
    ['桌上有 3 个苹果，你拿走 2 个，你有几个？', '2 个', '1 个', '3 个', '你拿走的那 2 个就在你手里。'],
    ['1 公斤棉花和 1 公斤铁，哪个重？', '一样重', '铁', '棉花', '都是 1 公斤。'],
    ['1, 1, 2, 3, 5, 8, 下一个是？', '13', '11', '12', '斐波那契数列：每个数等于前两个数之和。'],
    ['一年中有几个月有 28 天？', '12 个', '1 个', '0 个', '每个月都至少有 28 天。'],
    ['小明的妈妈有三个孩子：大毛、二毛和？', '小明', '三毛', '四毛', '题目第一句就说了，是小明的妈妈。'],
    ['3 点整，时针和分针的夹角是？', '90°', '180°', '45°', '表盘一圈 360°，每小时 30°，3 小时就是 90°。'],
    ['2, 4, 8, 16, 下一个是？', '32', '24', '20', '每次乘以 2。'],
    ['什么门永远关不上？', '球门', '铁门', '木门', '球门只有门框，没有门板。'],
    ['正方形有几条对称轴？', '4 条', '2 条', '1 条', '两条对角线 + 两条中线。'],
    ['赛跑时你超过了第二名，你现在是第几？', '第二', '第一', '第三', '你取代了第二名的位置。'],
    ['什么书在书店里买不到？', '秘书', '字典', '漫画书', '「秘书」是一种职业，不是书。'],
  ],
];
const CH = [
  { name: '常识热身', speed: 1.0, gap: 44, hurdleGap: 8.5, dbl: 0.3,
    intro: ['第一章是常识题。切到正确答案的车道，答对 5 题就过关。'] },
  { name: '科技与 AI', speed: 1.1, gap: 48, hurdleGap: 7.5, dbl: 0.45,
    intro: ['第二章：关于计算机和 AI 的问题。跑道变快了，栏架也更多。', '题目卡片会告诉你你现在在哪条车道。'] },
  { name: '脑筋急转弯', speed: 1.2, gap: 52, hurdleGap: 7, dbl: 0.55,
    intro: ['最后一章是脑筋急转弯——别被题目带偏！', '这是最快的一段跑道，祝你好运。'] },
];

export default function qwen(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'qwen', title: 'Qwen · 千问跑酷', short: 'Qwen', sub: '千问跑酷', color: '#615ced', origin: O,
    desc: '三车道跑酷问答：换道、跳栏、冲进正确答案的车道。',
    env: { top: '#6d5cf0', hor: '#f4d9ff', bot: '#c9b8ff', fog: ['#e4d6ff', 30, 110], hemi: ['#ffffff', '#8a6fd6', 1.3], sun: ['#fff4fb', 2.5], exp: 1.0 },
    start: O.clone().add(new V3(0, 0.05, 0)), startFacing: Math.PI,
    camLock: { yaw: 0, pitch: 0.4, dist: 8.5 },
    chapters: CH,
    tokens: [[-2.2, 1.9, -48, 0], [2.2, 1.9, -116, 0], [0, 1.9, -70, 1], [-2.2, 1.9, -130, 2]],
    intro: [
      api.D('Qwen', '你好呀！我是千问——名字的意思就是「千个问题」。'),
      api.D('Qwen', '跑道会自动前进。按 A / D（或 ← →）切换车道，空格跳过栏架。'),
      api.D('Qwen', '每隔一段会有问题门：冲进正确答案的车道。撞到栏架或答错会扣一颗心。一共三章。'),
    ],
  });
  let nextGate = 0, lane = 1, hearts = 3, correct = 0, state = 'ready', readyT = 0, nextSpawn = 0, qOrder = [], qIdx = 0, hitCd = 0, k, ch = CH[0];
  const tiles = [], objs = [];
  let floorCol, bigQ, quizShown = null, resultT = 0;
  const quizEl = document.getElementById('quiz');
  const quizSpans = [...quizEl.querySelectorAll('.opts span')];
  const hideQuiz = () => { quizEl.classList.add('hidden'); quizShown = null; resultT = 0; if (bigQ) bigQ.visible = false; };

  L.build = () => {
    k = makeKit(api, L);
    floorCol = { type: 'box', tag: 'solid', minX: O.x - 3.4, maxX: O.x + 3.4, minZ: 0, maxZ: 0, bottom: O.y - 1, top: O.y };
    L.cols.push(floorCol);
    const fm = [new THREE.MeshStandardMaterial({ color: '#f3efff', roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: '#e6defc', roughness: 0.6 })];
    const stripeM = new THREE.MeshStandardMaterial({ color: '#615ced', emissive: '#615ced', emissiveIntensity: 0.4 });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.6, 10), fm[i % 2]); f.position.y = -0.3; f.receiveShadow = true; g.add(f);
      for (const x of [-1.1, 1.1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 9), stripeM); s.position.set(x, 0.01, 0); g.add(s); }
      for (const x of [-3.6, 3.6]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 10), stripeM); s.position.set(x, 0.05, 0); g.add(s); }
      if (i % 2 === 0) for (const x of [-6, 6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 4 + (i % 3), 8), fm[1]); p.position.set(x, 1.5, 0); p.castShadow = true; g.add(p);
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), stripeM); b.position.set(x, 3.8 + (i % 3), 0); g.add(b);
      }
      L.group.add(g); tiles.push(g);
    }
    // 问题门里的题目牌
    bigQ = api.textSprite(' ', { scale: 0.8, bg: 'rgba(97,92,237,0.94)' }); L.group.add(bigQ); bigQ.visible = false;
  };
  L.loadChapter = (i) => { ch = CH[i]; };

  const hud = (msg = '') => {
    api.setHud(`${'❤️'.repeat(hearts)}${'🤍'.repeat(3 - hearts)}　答对 <b>${correct}/${GOAL}</b>${msg ? '<br>' + msg : ''}`);
  };
  function clearObjs() { objs.forEach((o) => { L.group.remove(o.m); o.labels?.forEach((s) => L.group.remove(s)); }); objs.length = 0; }
  function restart() {
    clearObjs();
    lane = 1; hearts = 3; correct = 0; state = 'ready'; readyT = 1.6; nextSpawn = -14; nextGate = -ch.gap; hitCd = 0;
    const bank = BANKS[L.chapter];
    qOrder = bank.map((_, i) => i).sort(() => Math.random() - 0.5); qIdx = 0;
    api.player.pos.copy(L.start); api.player.vel.set(0, 0, 0); api.player.facing = Math.PI;
    tiles.forEach((t, i) => t.position.set(O.x, O.y, O.z - i * 10 + 15));
    hideQuiz();
    hud('准备……');
  }
  // z: 关卡本地坐标
  function spawnGate(z) {
    const bank = BANKS[L.chapter];
    const q = bank[qOrder[qIdx++ % qOrder.length]];
    const opts = [1, 2, 3].sort(() => Math.random() - 0.5);
    const m = k.clone('GateFrame', 0, 0, z, 0.95);
    const labels = opts.map((oi, li) => {
      const s = k.sprite(q[oi], LANES[li], 1.7, z, { scale: 1.2, bg: 'rgba(255,255,255,0.95)', fg: '#3b2fbf' });
      if (s.scale.x > 2.1) s.scale.multiplyScalar(2.1 / s.scale.x);   // 长答案缩小, 不和隔壁车道重叠
      return s;
    });
    objs.push({ type: 'gate', m, labels, z: O.z + z, q, texts: opts.map((oi) => q[oi]), answer: opts.indexOf(1), done: false });
  }
  function spawnHurdle(z) {
    // 栏架: 1~2 条车道, 至少留一条空车道
    const l1 = (Math.random() * 3) | 0;
    const ls = Math.random() < ch.dbl ? [l1, (l1 + 1 + ((Math.random() * 2) | 0)) % 3] : [l1];
    for (const li of ls) {
      const m = k.clone('Hurdle', LANES[li], 0, z, 1);
      objs.push({ type: 'hurdle', m, lane: li, z: O.z + z, done: false });
    }
  }
  L.enter = () => {
    api.PHYS.speed = ch.speed;
    restart();
    api.S.inputOverride = () => {
      const p = api.player.pos;
      const tm = api.touchMove;
      if (Math.abs(tm.x) > 0.6 && !L.touchLatch) { L.touchLatch = true; lane = clamp(lane + Math.sign(tm.x), 0, 2); }
      if (Math.abs(tm.x) < 0.3) L.touchLatch = false;
      if (state !== 'run') return { move: new V3(), running: false };
      const dx = O.x + LANES[lane] - p.x;
      return { move: new V3(clamp(dx * 2.2, -1.6, 1.6), 0, -1), running: true };
    };
  };
  L.exit = () => { clearObjs(); hideQuiz(); };
  L.onKey = (code) => {
    if (code === 'KeyA' || code === 'ArrowLeft') { lane = Math.max(0, lane - 1); return true; }
    if (code === 'KeyD' || code === 'ArrowRight') { lane = Math.min(2, lane + 1); return true; }
    if (code === 'KeyW' || code === 'KeyS' || code === 'ArrowUp' || code === 'ArrowDown') return true;
    return false;
  };
  function loseHeart(msg) {
    hearts--; hitCd = 0.8; api.Audio.bad();
    api.sparks.burst(api.player.pos.clone().add(new V3(0, 0.6, 0)), 16, { color: '#ff6b6b', speed: 3, up: 2, size: 0.3, life: 0.5 });
    if (hearts <= 0) {
      state = 'over'; hud('心用完了……'); api.toast('心用完了！本章重新开始', 2200);
      setTimeout(() => { if (api.level === L) restart(); }, 1600);
    } else { if (msg) api.toast(msg, 1800); hud(); }
  }
  L.update = (dt, t) => {
    if (!tiles.length) return;
    const pl = api.player, p = pl.pos;
    floorCol.minZ = p.z - 80; floorCol.maxZ = p.z + 30;
    if (state === 'ready' && !api.S.locked) {
      readyT -= dt;
      hud(readyT > 0 ? `${Math.ceil(readyT / 0.55)}……` : '出发！');
      if (readyT <= 0) state = 'run';
    }
    // 地面块循环
    for (const tl of tiles) if (tl.position.z > p.z + 20) tl.position.z -= 140;
    // 生成前方的障碍和问题门 (问题门前后 6 米内不放栏架)
    while (O.z + nextGate > p.z - 80) { spawnGate(nextGate); nextGate -= ch.gap; }
    while (O.z + nextSpawn > p.z - 80) {
      const g = Math.round(-nextSpawn / ch.gap) * ch.gap;
      if (!(g > 0 && Math.abs(-nextSpawn - g) < 6)) spawnHurdle(nextSpawn);
      nextSpawn -= ch.hurdleGap;
    }
    // 碰撞 & 判题
    hitCd -= dt;
    let nearGate = null;
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if (o.z > p.z + 12) { L.group.remove(o.m); o.labels?.forEach((s) => L.group.remove(s)); objs.splice(i, 1); continue; }
      if (o.type === 'gate' && !o.done && o.z < p.z + 1 && o.z > p.z - 55 && (!nearGate || o.z > nearGate.z)) nearGate = o;
      if (o.done || state !== 'run') continue;
      if (o.type === 'hurdle' && Math.abs(o.z - p.z) < 0.45 && Math.abs(O.x + LANES[o.lane] - p.x) < 0.9 && p.y < O.y + 0.6 && hitCd <= 0) {
        o.done = true; o.m.rotation.x = -1.2; o.m.position.y -= 0.2;
        loseHeart('撞到栏架了！记得按空格跳');
      }
      if (o.type === 'gate' && p.z < o.z) {
        o.done = true;
        const li = LANES.reduce((b, x, j) => (Math.abs(O.x + x - p.x) < Math.abs(O.x + LANES[b] - p.x) ? j : b), 0);
        const ok = li === o.answer;
        o.labels.forEach((s, j) => { s.material.opacity = j === o.answer ? 1 : 0.25; });
        quizSpans.forEach((s, j) => { s.classList.remove('on'); s.classList.toggle('ok', j === o.answer); s.classList.toggle('no', j !== o.answer); });
        quizEl.querySelector('.dist').textContent = ok ? `✓ 答对了！${o.q[4]}` : `✗ 正确答案是「${o.q[1]}」：${o.q[4]}`;
        quizShown = o; resultT = 2.2;
        if (ok) {
          correct++; api.Audio.good();
          api.sparks.burst(p.clone().add(new V3(0, 1.5, 0)), 30, { color: '#615ced', speed: 4, up: 2, size: 0.35, life: 0.7 });
          if (correct >= GOAL) {
            state = 'done'; hud('本章全部答对！');
            const last = L.chapter === CH.length - 1;
            api.winChapter(last ? '三章、十五道题，全部拿下！千个问题也难不倒你——下次换你来问我吧。' : `「${ch.name}」通关！准备好迎接更难的问题了吗？`);
          } else hud();
        } else loseHeart(null);
      }
    }
    // 题目卡片: 大字显示题目和三个车道的选项, 高亮当前车道
    if (resultT > 0) { resultT -= dt; if (resultT <= 0) hideQuiz(); }
    else if (nearGate && state === 'run') {
      if (quizShown !== nearGate) {
        quizShown = nearGate;
        quizEl.querySelector('.q').textContent = nearGate.q[0];
        quizSpans.forEach((s, j) => { s.textContent = nearGate.texts[j]; s.classList.remove('ok', 'no'); });
        quizEl.classList.remove('hidden');
        bigQ.redraw(nearGate.q[0]); bigQ.visible = true;
        bigQ.position.set(O.x, O.y + 2.85, nearGate.z + 0.05);
      }
      quizSpans.forEach((s, j) => s.classList.toggle('on', j === lane));
      quizEl.querySelector('.dist').textContent = `还有 ${Math.max(0, Math.ceil(p.z - nearGate.z))} 米　切到正确答案的车道`;
    } else if (quizShown && state !== 'run' && state !== 'done') hideQuiz();
    if (state === 'run' && pl.onGround && Math.random() < dt * 20) api.dust.emit(p.clone().add(new V3((Math.random() - 0.5) * 0.4, 0.05, 0.3)), new V3(0, 0.8, 1.5), '#d9ccff', 0.25, 0.35, -2);
  };
  L.radar = () => objs.map((o) => ({ x: o.type === 'gate' ? O.x : O.x + LANES[o.lane], z: o.z, c: o.type === 'gate' ? '#615ced' : '#ff8a8a', r: o.type === 'gate' ? 6 : 3 }));
  L.radarRange = 30;
  L.debug = () => ({ objs, lane, state, hearts, correct });
  L.hudSet = true;
  L.hudSide = true;   // 关卡信息面板放到左上角, 不挡住正前方的问题门
  return L;
}
