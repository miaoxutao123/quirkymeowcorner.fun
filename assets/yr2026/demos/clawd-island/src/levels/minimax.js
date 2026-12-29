// MiniMax · 极小化极大: 霓虹音乐舞台上的井字棋, 对手是完美的 minimax AI —— 逼平它就算赢
// 3 章: 你先手 → AI 先手 → 反井字棋 (谁连成三个谁输)
import * as THREE from 'three';
import { makeKit, chapterScope, baseLevel, V3 } from './kit.js';

const CELLW = 2.3;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
// 返回连成三个的一方 ('X' / 'O'), 下满为 'draw'
const liner = (b) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'draw' : null; };
// misere: 反井字棋, 连成三个的一方输
function minimax(b, turn, misere, depth = 0) {
  const w = liner(b);
  if (w === 'draw') return { s: 0 };
  if (w) { const oWins = (w === 'O') !== misere; return { s: oWins ? 10 - depth : depth - 10 }; }
  let best = { s: turn === 'O' ? -1e9 : 1e9, i: -1 }, ties = [];
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = turn; const r = minimax(b, turn === 'O' ? 'X' : 'O', misere, depth + 1); b[i] = null;
    if (turn === 'O' ? r.s > best.s : r.s < best.s) { best = { s: r.s, i }; ties = [i]; } else if (r.s === best.s) ties.push(i);
  }
  // 顶层: 同样好的走法里随机挑一个, 每局都不一样
  if (depth === 0 && ties.length > 1) best.i = ties[(Math.random() * ties.length) | 0];
  return best;
}
const CH = [
  { name: '你先手', aiFirst: false, misere: false },
  { name: 'AI 先手', aiFirst: true, misere: false,
    intro: ['第二章：这次我先手。先手的一方优势更大哦。', '守住平局，你就过关。'] },
  { name: '反井字棋', aiFirst: false, misere: true,
    intro: ['最后一章是「反井字棋」：谁先连成三个，谁就输！', '规则反过来，最优策略也完全不同。提示：中心对称是个好朋友。'] },
];

export default function minimaxLevel(api, X) {
  const O = new V3(X, 0, 0);
  const L = baseLevel({
    id: 'minimax', title: 'MiniMax · 极小化极大', short: 'MiniMax', sub: '极小化极大', color: '#ff4f8b', origin: O,
    desc: '霓虹舞台上的井字棋。对手是每一步都最优的 minimax AI——逼平它就算赢。',
    env: { top: '#12021f', hor: '#4a0f4f', bot: '#0a0012', fog: ['#1e0629', 30, 100], hemi: ['#ffc2e6', '#2a0a3a', 0.9], sun: ['#ffd6f0', 1.6], exp: 1.1, stars: 0.5 },
    start: O.clone().add(new V3(0, 0.05, 5.4)), startFacing: Math.PI, camYaw: 0, camPitch: 0.7, camDist: 10,
    chapters: CH,
    tokens: [[-6.5, 2.1, -4.5, 0], [6.5, 2.1, -4.5, 0], [-7.2, 2.1, 2.5, 1], [7.2, 2.1, 2.5, 2]],
    intro: [
      api.D('MiniMax', '欢迎来到霓虹舞台！每块地砖都是一个音符，走在上面就能演奏。'),
      api.D('MiniMax', '我们来下井字棋。站在格子上按 E 落下你的 ✕。我会用 minimax 算法回应——我每一步都是最优解。'),
      api.D('MiniMax', '想赢我？不可能。但如果你能逼成平局，就算你赢。'),
    ],
  });
  const scope = chapterScope(api, L);
  let ch = CH[0], titleSprite;
  let board, turn, aiT, tiles = [], pieces = [], speakers = [], resetT = 0, beat = 0, lastTile = -1;

  L.build = () => {
    const k = makeKit(api, L);
    k.cyl(0, -0.6, 0, 9.5, 0.6, '#1a0b24', { seg: 40 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.08, 8, 80), new THREE.MeshBasicMaterial({ color: '#ff4f8b' }));
    ring.rotation.x = Math.PI / 2; ring.position.copy(k.V(0, 0.02, 0)); L.group.add(ring);
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) - 1) * CELLW, z = (Math.floor(i / 3) - 1) * CELLW;
      const m = k.box(x, 0, z, CELLW - 0.18, 0.12, CELLW - 0.18, new THREE.MeshStandardMaterial({ color: '#2a1036', emissive: '#ff4f8b', emissiveIntensity: 0.08, roughness: 0.35 }), { round: 0.05 });
      tiles.push({ m, x: O.x + x, z: O.z + z, glow: 0 });
    }
    // 音箱 (代币在上面)
    for (const [x, z, ry] of [[-6.5, -4.5, 0.6], [6.5, -4.5, -0.6], [-7.2, 2.5, 1.2], [7.2, 2.5, -1.2]]) {
      const s = k.clone('Speaker', x, 0, z, 0.85); s.rotation.y = ry;
      L.cols.push({ type: 'box', tag: 'solid', minX: O.x + x - 0.55, maxX: O.x + x + 0.55, minZ: O.z + z - 0.5, maxZ: O.z + z + 0.5, bottom: O.y, top: O.y + 1.36 });
      speakers.push(s);
    }
    // 霓虹灯柱
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ff4f8b' : '#58e1ff' }));
      c.position.copy(k.V(Math.cos(a) * 12, 3.5, Math.sin(a) * 12)); L.group.add(c);
    }
    k.light('#ff4f8b', 30, 20, -5, 5, 0); k.light('#58e1ff', 30, 20, 5, 5, 0);

    k.starfield(300, 120, '#ffb0e0', 0.5);
  };

  L.loadChapter = (i) => {
    ch = CH[i];
    const k = scope.begin();
    const t = ch.misere ? '反井字棋：连成三个就输！' : ch.aiFirst ? 'MiniMax ◯ 先手　vs　你 ✕' : '你 ✕　vs　MiniMax ◯';
    k.sprite(t, 0, 4.5, -5.5, { scale: 0.7, bg: ch.misere ? 'rgba(88,225,255,0.9)' : 'rgba(255,79,139,0.9)', fg: ch.misere ? '#12021f' : '#ffffff' });
  };
  const hud = (msg) => api.setHud(`${ch.misere ? '<b>反井字棋</b>：连成三个的一方输　' : ''}${msg}<br><small>站在格子上按 <kbd>E</kbd> 落子　平局即为胜利</small>`);
  function clearBoard() {
    board = Array(9).fill(null); aiT = 0; resetT = 0;
    pieces.forEach((p) => L.group.remove(p)); pieces = [];
    if (ch.aiFirst) { turn = 'O'; aiT = 1.0; hud('MiniMax 先手……'); }
    else { turn = 'X'; hud('你先手。'); }
  }
  function put(i, who) {
    board[i] = who;
    const m = api.tpl(who === 'X' ? 'PieceX' : 'PieceO');
    m.scale.setScalar(0.85);
    m.position.set(tiles[i].x, O.y + 4, tiles[i].z); m.userData.drop = 0;
    L.group.add(m); pieces.push(m);
    api.Audio.pad(who === 'X' ? i : i + 3);
    tiles[i].glow = 1;
    const w = liner(board);
    if (w) end(w === 'draw' ? 'draw' : ((w === 'O') !== ch.misere ? 'O' : 'X'));
    else { turn = who === 'X' ? 'O' : 'X'; if (turn === 'O') { aiT = 0.7; hud('MiniMax 正在搜索博弈树……'); } else hud('轮到你了。'); }
  }
  function end(w) {
    turn = null;
    if (w === 'O') {
      api.Audio.wrong(); hud('MiniMax 赢了！再来一局。');
      api.toast(ch.misere ? '✕ 连成三个了……反井字棋里，这就输了。' : '◯ 三连！最优策略不会放过任何失误。', 2400); resetT = 2.2;
    } else {
      api.Audio.solve(); hud(w === 'X' ? '你赢了！' : '平局！');
      const last = L.chapter === CH.length - 1;
      const msg = last ? '连反井字棋都守住了！规则怎么变，minimax 都在找均衡点——而你找到了它。'
        : ch.aiFirst ? '后手也逼平了最优 AI！面对先手优势，你一步都没走错。'
        : '平局！你找到了极小化极大的均衡点——双方都不犯错时，这就是最好的结局。';
      setTimeout(() => { if (api.level === L && !L.won) api.winChapter(msg); }, 900);
    }
  }
  L.enter = () => {
    clearBoard();
    L.interactables.length = 0;
    tiles.forEach((t, i) => L.interactables.push({
      obj: t.m, pos: t.m.position, r: 1.3, label: '落下 ✕', act: () => { if (turn === 'X' && !board[i]) put(i, 'X'); },
      enabled: () => turn === 'X' && !board[i] && Math.hypot(api.player.pos.x - t.x, api.player.pos.z - t.z) < CELLW / 2,
    }));
  };
  L.update = (dt, t) => {
    if (!tiles.length) return;
    const pl = api.player;
    // 地砖音符
    let cur = -1;
    tiles.forEach((tl, i) => { if (pl.onGround && Math.abs(pl.pos.x - tl.x) < CELLW / 2 && Math.abs(pl.pos.z - tl.z) < CELLW / 2) cur = i; });
    if (cur !== lastTile) { lastTile = cur; if (cur >= 0) { api.Audio.pad(cur); tiles[cur].glow = Math.max(tiles[cur].glow, 0.6); } }
    tiles.forEach((tl, i) => {
      tl.glow = Math.max(0, tl.glow - dt * 1.5);
      const mine = board[i] === 'X' ? 0.25 : board[i] === 'O' ? 0.25 : 0;
      tl.m.material.emissiveIntensity = 0.08 + tl.glow * 1.8 + mine + (i === cur ? 0.35 : 0);
      tl.m.material.emissive.set(board[i] === 'O' ? '#58e1ff' : '#ff4f8b');
    });
    for (const p of pieces) {
      if (p.userData.drop < 1) { p.userData.drop = Math.min(1, p.userData.drop + dt * 3); const e = 1 - (1 - p.userData.drop) ** 3; p.position.y = O.y + 4 - e * 3.85; }
      p.rotation.y += dt * 0.6;
    }
    beat += dt;
    speakers.forEach((s, i) => { const k = 1 + Math.max(0, Math.sin(beat * 8 + i)) * 0.04; s.scale.set(0.85 * k, 0.85, 0.85 * k); });
    if (turn === 'O') { aiT -= dt; if (aiT <= 0) put(minimax(board.slice(), 'O', ch.misere).i, 'O'); }
    if (resetT > 0) { resetT -= dt; if (resetT <= 0) clearBoard(); }
  };
  L.radar = () => tiles.map((t, i) => ({ x: t.x, z: t.z, c: board?.[i] === 'X' ? '#ff4f8b' : board?.[i] === 'O' ? '#58e1ff' : '#553366', r: 5 }));
  L.radarRange = 10;
  L.hudSet = true;
  return L;
}
