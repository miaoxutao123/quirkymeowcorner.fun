'use strict';
/* ============================================================
 * 粒子生态园 Particle Garden
 * 随机吸引矩阵 → 自组织生命;演化突变 + 神之手 + 声音化
 * ============================================================ */

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');

const SPECIES = 6;
const MAXN = 6000;
const PALETTE = ['#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9e40'];
const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]; // 五声音阶 C D E G A C'

/* ---------- 可调参数 ---------- */
const FRICTION = 0.75;   // 每步速度保留
const FORCE_K = 0.0010;  // 力 → 速度 系数
const MAXV = 3.0;        // 速度上限 px/步
const BETA = 0.3;        // 近距纯排斥区占比
const RMAX_N = 0.07;     // 作用半径 / min(W,H)
const TOOL_R = 150;      // 神之手半径
const MUTATE_EVERY = 360;// 演化突变间隔(步,≈6s)
const TRAIL = 0.26;      // 拖尾(每帧背景透明度填充)

/* ---------- 状态 ---------- */
let W = 0, H = 0, DPR = 1, rMax = 60;
let px = new Float32Array(MAXN), py = new Float32Array(MAXN);
let vx = new Float32Array(MAXN), vy = new Float32Array(MAXN);
let ty = new Uint8Array(MAXN);
let count = 0;
let matrix = new Float32Array(SPECIES * SPECIES);

let paused = false, evolveOn = true, audioOn = true;
let timeScale = 1, stepAcc = 0;
let mutations = 0, steps = 0;
let tool = 'attract', selected = 0;
let fps = 60, lastT = performance.now();

const mouse = { x: -1e4, y: -1e4, down: false, right: false };
const activity = new Float32Array(SPECIES); // 各物种活跃度(EMA)

/* ---------- 随机数(种子化) ---------- */
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let seedStr = '', rng = Math.random;
function newSeed() {
  const c = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
}
function setSeed(s) {
  seedStr = s;
  rng = mulberry32(xmur3(s)());
  location.hash = 'seed=' + s;
  document.getElementById('seedLabel').textContent = s;
}

/* ---------- 生命周期 ---------- */
function resize() {
  const ow = W || innerWidth, oh = H || innerHeight;
  W = innerWidth; H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sx = W / ow, sy = H / oh;
  for (let i = 0; i < count; i++) { px[i] *= sx; py[i] *= sy; }
  rMax = Math.max(24, RMAX_N * Math.min(W, H));
  ctx.fillStyle = '#05060d';
  ctx.fillRect(0, 0, W, H);
}
addEventListener('resize', resize);

function randomMatrix(m = matrix) {
  for (let i = 0; i < SPECIES * SPECIES; i++) m[i] = rng() * 2 - 1;
}

function spawn(n) {
  for (let k = 0; k < n && count < MAXN; k++, count++) {
    px[count] = rng() * W; py[count] = rng() * H;
    vx[count] = 0; vy[count] = 0;
    ty[count] = k % SPECIES;
  }
}

function initWorld(seed) {
  count = 0; mutations = 0; steps = 0;
  setSeed(seed);
  randomMatrix();
  spawn(parseInt(document.getElementById('sldN').value, 10));
  refreshMatrixPanel();
}

/* ---------- 空间哈希网格 ---------- */
const grid = { gw: 1, gh: 1, cell: 1, cellY: 1, head: new Int32Array(0), next: new Int32Array(MAXN) };
function buildGrid() {
  const gw = Math.max(1, Math.floor(W / rMax));
  const gh = Math.max(1, Math.floor(H / rMax));
  grid.gw = gw; grid.gh = gh;
  grid.cell = W / gw; grid.cellY = H / gh;
  const nc = gw * gh;
  if (grid.head.length !== nc) grid.head = new Int32Array(nc);
  grid.head.fill(-1);
  for (let i = 0; i < count; i++) {
    let cx = Math.floor(px[i] / grid.cell); if (cx < 0) cx = 0; else if (cx >= gw) cx = gw - 1;
    let cy = Math.floor(py[i] / grid.cellY); if (cy < 0) cy = 0; else if (cy >= gh) cy = gh - 1;
    const c = cy * gw + cx;
    grid.next[i] = grid.head[c]; grid.head[c] = i;
  }
}

/* ---------- 物理一步 ---------- */
function step() {
  buildGrid();
  const { gw, gh, cell, cellY, head, next } = grid;
  const r2 = rMax * rMax;

  for (let i = 0; i < count; i++) {
    let fx = 0, fy = 0;
    const ti = ty[i] * SPECIES;
    let cx = Math.floor(px[i] / cell); if (cx < 0) cx = 0; else if (cx >= gw) cx = gw - 1;
    let cy = Math.floor(py[i] / cellY); if (cy < 0) cy = 0; else if (cy >= gh) cy = gh - 1;

    for (let oy = -1; oy <= 1; oy++) {
      let ny = cy + oy; if (ny < 0) ny += gh; else if (ny >= gh) ny -= gh;
      for (let ox = -1; ox <= 1; ox++) {
        let nx = cx + ox; if (nx < 0) nx += gw; else if (nx >= gw) nx -= gw;
        for (let j = head[ny * gw + nx]; j !== -1; j = next[j]) {
          if (j === i) continue;
          let dx = px[j] - px[i], dy = py[j] - py[i];
          // 环面最短距离
          if (dx > W * 0.5) dx -= W; else if (dx < -W * 0.5) dx += W;
          if (dy > H * 0.5) dy -= H; else if (dy < -H * 0.5) dy += H;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r2 || d2 === 0) continue;
          const d = Math.sqrt(d2), rn = d / rMax;
          let f;
          if (rn < BETA) f = rn / BETA - 1;                       // 近距:纯排斥(体积)
          else f = 1 - Math.abs(2 * rn - 1 - BETA) / (1 - BETA);  // 中距:按矩阵
          f *= matrix[ti + ty[j]];
          fx += (f * dx) / d; fy += (f * dy) / d;
        }
      }
    }
    // v = (v + F·k)·摩擦
    let nvx = (vx[i] + fx * rMax * FORCE_K) * FRICTION;
    let nvy = (vy[i] + fy * rMax * FORCE_K) * FRICTION;
    const v2 = nvx * nvx + nvy * nvy;
    if (v2 > MAXV * MAXV) { const s = MAXV / Math.sqrt(v2); nvx *= s; nvy *= s; }
    vx[i] = nvx; vy[i] = nvy;
  }

  // 积分 + 活跃度
  const spd = new Float32Array(SPECIES), cnt = new Float32Array(SPECIES);
  for (let i = 0; i < count; i++) {
    px[i] += vx[i]; py[i] += vy[i];
    if (px[i] < 0) px[i] += W; else if (px[i] >= W) px[i] -= W;
    if (py[i] < 0) py[i] += H; else if (py[i] >= H) py[i] -= H;
    const t = ty[i]; cnt[t]++;
    spd[t] += Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
  }
  for (let s = 0; s < SPECIES; s++) {
    const a = cnt[s] ? spd[s] / cnt[s] : 0;
    activity[s] += (a - activity[s]) * 0.02;
  }

  applyTool();
  stepCount();
}

/* ---------- 神之手 ---------- */
function applyTool() {
  if (!mouse.down) return;
  const useTool = mouse.right ? 'repel' : tool;
  const R = TOOL_R, R2 = R * R;

  if (useTool === 'sow') {
    for (let k = 0; k < 6 && count < MAXN; k++) {
      px[count] = mouse.x + (Math.random() - 0.5) * 26;
      py[count] = mouse.y + (Math.random() - 0.5) * 26;
      vx[count] = 0; vy[count] = 0; ty[count] = selected; count++;
    }
    return;
  }
  if (useTool === 'erase') {
    const r2e = 36 * 36;
    for (let i = 0; i < count;) {
      const dx = px[i] - mouse.x, dy = py[i] - mouse.y;
      if (dx * dx + dy * dy < r2e) {
        count--;
        px[i] = px[count]; py[i] = py[count]; vx[i] = vx[count]; vy[i] = vy[count]; ty[i] = ty[count];
      } else i++;
    }
    return;
  }
  for (let i = 0; i < count; i++) {
    let dx = mouse.x - px[i], dy = mouse.y - py[i];
    const d2 = dx * dx + dy * dy;
    if (d2 > R2 || d2 === 0) continue;
    const d = Math.sqrt(d2), fall = (1 - d / R) * 3.2;
    if (useTool === 'attract') {
      vx[i] += (dx / d) * fall; vy[i] += (dy / d) * fall;
    } else if (useTool === 'repel') {
      vx[i] -= (dx / d) * fall * 1.2; vy[i] -= (dy / d) * fall * 1.2;
    } else if (useTool === 'stir') {
      // 切向力:漩涡
      vx[i] += (-dy / d) * fall; vy[i] += (dx / d) * fall;
    }
  }
  if (audioOn) noteThrottle(useTool === 'stir' ? 'stir' : selected);
}

/* ---------- 演化 ---------- */
function stepCount() {
  steps++;
  if (evolveOn && steps % MUTATE_EVERY === 0) mutate(0.18, false);
}
function mutate(sigma, heavy) {
  const times = heavy ? 5 : 1;
  for (let k = 0; k < times; k++) {
    const i = Math.floor(rng() * SPECIES), j = Math.floor(rng() * SPECIES);
    matrix[i * SPECIES + j] = Math.max(-1, Math.min(1, matrix[i * SPECIES + j] + (rng() * 2 - 1) * (heavy ? 0.5 : sigma)));
    flashMatrixCell(i, j);
  }
  mutations++;
  refreshMatrixPanel();
}

/* ---------- 渲染 ---------- */
const sprites = PALETTE.map((col) => {
  const s = document.createElement('canvas');
  const S = 48; s.width = S; s.height = S;
  const g = s.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, col);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return s;
});

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(5,6,13,${TRAIL})`;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';
  const R = 7;
  for (let i = 0; i < count; i++) {
    const s = sprites[ty[i]];
    ctx.drawImage(s, px[i] - R, py[i] - R, R * 2, R * 2);
  }

  // 神之手反馈圈
  if (mouse.x > -1000) {
    ctx.globalCompositeOperation = 'source-over';
    const rr = tool === 'erase' ? 36 : TOOL_R;
    ctx.strokeStyle = tool === 'erase' ? 'rgba(255,120,120,.6)' : 'rgba(180,200,255,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, rr, 0, Math.PI * 2); ctx.stroke();
    if (mouse.down && tool === 'sow' && !mouse.right) {
      ctx.fillStyle = PALETTE[selected] + 'cc';
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

/* ---------- 主循环 ---------- */
let manualMode = false; // advanceTime 驱动时暂停 rAF 步进,保证测试确定性
function frame(t) {
  const dt = t - lastT; lastT = t;
  if (dt > 0) fps += (1000 / dt - fps) * 0.05;
  if (!paused && !manualMode) {
    stepAcc += timeScale;
    while (stepAcc >= 1) { step(); stepAcc -= 1; }
  }
  render();
  updateStat();
  audioTick();
  requestAnimationFrame(frame);
}

function updateStat() {
  document.getElementById('statLabel').textContent =
    `${count} 粒子 · ${fps.toFixed(0)}fps · 突变 ${mutations} · ${evolveOn ? '🧬演化中' : '⏸稳定'}`;
}

/* ---------- 音频:生态声音化 ---------- */
let actx = null, master = null, nextNote = 0, lastNoteT = 0;
function ensureAudio() {
  if (actx || !audioOn) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.14;
    const lp = actx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    master.connect(lp); lp.connect(actx.destination);
  } catch (e) { actx = null; }
}
function pluck(freq, vol = 1, when = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + when;
  const o1 = actx.createOscillator(), o2 = actx.createOscillator();
  const g = actx.createGain();
  o1.type = 'sine'; o1.frequency.value = freq;
  o2.type = 'sine'; o2.frequency.value = freq * 2; // 泛音
  const g2 = actx.createGain(); g2.gain.value = 0.25;
  o1.connect(g); o2.connect(g2); g2.connect(g);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
  g.connect(master);
  o1.start(t0); o2.start(t0);
  o1.stop(t0 + 1.5); o2.stop(t0 + 1.5);
}
function audioTick() {
  if (!audioOn || !actx || paused || count === 0) return;
  if (actx.currentTime >= nextNote) {
    // 活跃度加权选物种:越活跃越常发声
    let total = 0.01;
    const w = [];
    for (let s = 0; s < SPECIES; s++) { w[s] = activity[s] + 0.08; total += w[s]; }
    let r = Math.random() * total, pick = 0;
    for (let s = 0; s < SPECIES; s++) { r -= w[s]; if (r <= 0) { pick = s; break; } }
    const vol = Math.min(0.9, 0.25 + activity[pick] * 0.35);
    pluck(NOTES[pick], vol);
    nextNote = actx.currentTime + 0.25 + Math.random() * 0.5;
  }
}
function noteThrottle(kind) {
  const now = performance.now();
  if (now - lastNoteT < 260) return;
  lastNoteT = now;
  if (!actx) return;
  if (kind === 'stir') { pluck(196, 0.25); return; }
  pluck(NOTES[selected], 0.5);
}
function boom() {
  if (!actx) return;
  const t0 = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t0);
  o.frequency.exponentialRampToValueAtTime(30, t0 + 1.2);
  g.gain.setValueAtTime(0.9, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.4);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + 1.5);
}

/* ---------- UI ---------- */
const $ = (id) => document.getElementById(id);

function toast(msg, ms = 2000) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}

/* 物种选择 chips */
PALETTE.forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'chip' + (i === 0 ? ' active' : '');
  b.style.background = c; b.style.color = c;
  b.title = `物种 ${i + 1}(${['粉', '金', '绿', '蓝', '紫', '橙'][i]})`;
  b.onclick = () => selectSpecies(i);
  $('speciesGroup').appendChild(b);
});
function selectSpecies(i) {
  selected = i;
  document.querySelectorAll('.chip').forEach((el, k) => el.classList.toggle('active', k === i));
  if (audioOn) { ensureAudio(); pluck(NOTES[i], 0.6); }
}

/* 工具切换 */
document.querySelectorAll('[data-tool]').forEach((b) => {
  b.onclick = () => setTool(b.dataset.tool);
});
function setTool(t) {
  tool = t;
  document.querySelectorAll('[data-tool]').forEach((el) => el.classList.toggle('active', el.dataset.tool === t));
}

/* 顶部按钮 */
$('btnPause').onclick = () => togglePause();
function togglePause() {
  paused = !paused;
  $('btnPause').textContent = paused ? '▶️' : '⏸';
  toast(paused ? '暂停' : '继续');
}
$('btnNew').onclick = () => { initWorld(newSeed()); toast('🎲 新宇宙 · 种子 ' + seedStr); };
$('btnExtinct').onclick = () => {
  // 保留 ~10% 随机幸存者 + 配方剧变
  const keep = Math.max(1, Math.floor(count * 0.1));
  for (let i = 0; i < count; i++) { // 洗牌
    const j = i + Math.floor(Math.random() * (count - i));
    let t;
    t = px[i]; px[i] = px[j]; px[j] = t;
    t = py[i]; py[i] = py[j]; py[j] = t;
    t = vx[i]; vx[i] = vx[j]; vx[j] = t;
    t = vy[i]; vy[i] = vy[j]; vy[j] = t;
    const u = ty[i]; ty[i] = ty[j]; ty[j] = u;
  }
  count = keep;
  mutate(0.5, true);
  const f = $('flash'); f.classList.add('boom');
  setTimeout(() => f.classList.remove('boom'), 60);
  if (audioOn) { ensureAudio(); boom(); }
  toast('☄️ 大灭绝!幸存者将重新演化', 3000);
};
$('btnEvolve').onclick = () => {
  evolveOn = !evolveOn;
  $('btnEvolve').classList.toggle('on', evolveOn);
  toast(evolveOn ? '🧬 演化开启:配方将自动突变' : '⏸ 演化关闭:配方锁定');
};
$('btnAudio').onclick = () => {
  audioOn = !audioOn;
  $('btnAudio').classList.toggle('on', audioOn);
  $('btnAudio').textContent = audioOn ? '🔊' : '🔇';
  if (audioOn) { ensureAudio(); pluck(NOTES[selected], 0.5); }
  toast(audioOn ? '🔊 声音开启' : '🔇 声音关闭');
};
$('btnMatrix').onclick = () => {
  $('matrixPanel').classList.toggle('hidden');
  $('btnMatrix').classList.toggle('on');
};
$('btnHelp').onclick = () => {
  $('helpPanel').classList.toggle('hidden');
  $('btnHelp').classList.toggle('on');
};
$('btnShot').onclick = () => {
  const a = document.createElement('a');
  a.download = `particle-garden-${seedStr}-${Date.now()}.png`;
  a.href = cv.toDataURL('image/png');
  a.click();
  toast('📷 截图已保存');
};
$('btnShare').onclick = shareLink;
$('seedLabel').onclick = shareLink;
function shareLink() {
  const url = location.origin + location.pathname + '#seed=' + seedStr;
  (navigator.clipboard?.writeText(url) || Promise.reject()).then(
    () => toast('🔗 已复制链接:打开即复活这颗生命'),
    () => toast(url, 4000)
  );
}

/* 滑块 */
$('sldN').oninput = (e) => {
  const target = +e.target.value;
  $('sldNv').textContent = target;
  if (target > count) spawn(target - count);
  else count = target;
};
$('sldSpeed').oninput = (e) => {
  timeScale = +e.target.value;
  $('sldSpv').textContent = timeScale.toFixed(1) + '×';
};

/* ---------- 配方矩阵面板 ---------- */
function buildMatrixPanel() {
  const g = $('matrixGrid');
  g.innerHTML = '';
  g.appendChild(div('')); // 左上角空
  for (let j = 0; j < SPECIES; j++) {
    const h = div('hd col'); h.style.background = PALETTE[j];
    h.title = `施加者 ${j + 1}`;
    g.appendChild(h);
  }
  for (let i = 0; i < SPECIES; i++) {
    const h = div('hd'); h.style.background = PALETTE[i];
    h.title = `感受者 ${i + 1}`;
    g.appendChild(h);
    for (let j = 0; j < SPECIES; j++) {
      const c = div('cell');
      c.dataset.i = i; c.dataset.j = j;
      c.title = `${PALETTE[i]} 对 ${PALETTE[j]}:拖动调整,右键归零`;
      c.addEventListener('pointerdown', cellDrag);
      c.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        matrix[i * SPECIES + j] = 0; refreshMatrixPanel();
      });
      g.appendChild(c);
    }
  }
  refreshMatrixPanel();
}
function div(cls) { const d = document.createElement('div'); d.className = cls; return d; }

let dragCell = null, dragY0 = 0, dragV0 = 0;
function cellDrag(e) {
  if (e.button !== 0) return;
  dragCell = e.currentTarget;
  dragY0 = e.clientY;
  dragV0 = matrix[dragCell.dataset.i * SPECIES + +dragCell.dataset.j];
  dragCell.setPointerCapture(e.pointerId);
  dragCell.addEventListener('pointermove', cellMove);
  dragCell.addEventListener('pointerup', () => {
    dragCell.removeEventListener('pointermove', cellMove);
    dragCell = null;
  }, { once: true });
}
function cellMove(e) {
  if (!dragCell) return;
  const v = Math.max(-1, Math.min(1, dragV0 + (dragY0 - e.clientY) * 0.012));
  matrix[dragCell.dataset.i * SPECIES + +dragCell.dataset.j] = v;
  refreshMatrixPanel();
}
function cellColor(v) {
  // -1 红 → 0 暗 → +1 青绿
  const a = Math.abs(v);
  const r = v < 0 ? 30 + a * 200 : 12;
  const g2 = 14 + a * (v > 0 ? 200 : 30);
  const b = 20 + a * (v > 0 ? 150 : 30);
  return `rgb(${r | 0},${g2 | 0},${b | 0})`;
}
function refreshMatrixPanel() {
  document.querySelectorAll('#matrixGrid .cell').forEach((c) => {
    const v = matrix[c.dataset.i * SPECIES + +c.dataset.j];
    c.style.background = cellColor(v);
    c.textContent = v.toFixed(1);
  });
}
function flashMatrixCell(i, j) {
  const c = document.querySelector(`#matrixGrid .cell[data-i="${i}"][data-j="${j}"]`);
  if (!c) return;
  c.classList.add('flash');
  setTimeout(() => c.classList.remove('flash'), 800);
}
$('mxRandom').onclick = () => { randomMatrix(); refreshMatrixPanel(); toast('🎲 随机配方'); };
$('mxSym').onclick = () => {
  for (let i = 0; i < SPECIES; i++)
    for (let j = i + 1; j < SPECIES; j++) {
      const v = (matrix[i * SPECIES + j] + matrix[j * SPECIES + i]) / 2;
      matrix[i * SPECIES + j] = v; matrix[j * SPECIES + i] = v;
    }
  refreshMatrixPanel(); toast('🪞 已对称化(共生系)');
};

/* ---------- 输入 ---------- */
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId);
  mouse.down = true; mouse.right = e.button === 2;
  mouse.x = e.clientX; mouse.y = e.clientY;
  ensureAudio();
});
// 挂在 window 上:工具栏/面板悬浮于画布之上,只挂画布会导致
// 指针进入 UI 后反馈圈冻在原地(不在指针正中间的根因)
addEventListener('pointermove', (e) => {
  if (e.target === cv) { mouse.x = e.clientX; mouse.y = e.clientY; }
  else { mouse.x = -1e4; mouse.y = -1e4; } // 悬停在 UI 上:隐藏圈圈,不留残影
});
addEventListener('pointerup', () => { mouse.down = false; mouse.right = false; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
document.documentElement.addEventListener('mouseleave', () => {
  mouse.x = -1e4; mouse.y = -1e4; mouse.down = false;
});

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); togglePause(); }
  else if (k === 'f') {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  }
  else if (k === 'q') setTool('attract');
  else if (k === 'w') setTool('repel');
  else if (k === 'e') setTool('stir');
  else if (k === 'r') setTool('sow');
  else if (k === 't') setTool('erase');
  else if (k >= '1' && k <= '6') selectSpecies(+k - 1);
});

/* ---------- 测试钩子 ---------- */
window.advanceTime = (ms) => {
  manualMode = true; // 此后由本函数独占步进
  const n2 = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < n2; i++) step();
  render();
};
window.render_game_to_text = () => {
  const cnt = new Array(SPECIES).fill(0);
  let nearMouse = -1, angMom = null;
  if (mouse.x > -1000) {
    nearMouse = densityAt(mouse.x, mouse.y, 90);
    angMom = window.__garden.angMom(mouse.x, mouse.y, 150);
  }
  for (let i = 0; i < count; i++) cnt[ty[i]]++;
  return JSON.stringify({
    seed: seedStr, particles: count,
    speciesCounts: cnt,
    activity: activity.map((a) => +a.toFixed(2)),
    matrix: Array.from(matrix, (v) => +v.toFixed(2)),
    mutations, tool, selectedSpecies: selected,
    paused, evolveOn, audioOn, timeScale, fps: +fps.toFixed(0),
    nearMouse, angMom,
    mouse: { x: Math.round(mouse.x), y: Math.round(mouse.y), down: mouse.down, right: mouse.right },
    hint: '坐标=屏幕像素,画布全屏,边界环绕;activity=各物种平均速度;nearMouse=鼠标90px内粒子数'
  });
};
function densityAt(x, y, r) {
  const r2 = r * r;
  let c = 0;
  for (let i = 0; i < count; i++) {
    const dx = px[i] - x, dy = py[i] - y;
    if (dx * dx + dy * dy < r2) c++;
  }
  return c;
}
window.__garden = { // 测试辅助:强制确定性输入
  setMouse(x, y, down, right) { mouse.x = x; mouse.y = y; mouse.down = down; mouse.right = !!right; },
  densityAt,
  angMom: (x, y, r = 150) => { // 位置(x,y)半径r内粒子的角动量(涡旋强度)
    const r2 = r * r;
    let s = 0, c = 0;
    for (let i = 0; i < count; i++) {
      const dx = px[i] - x, dy = py[i] - y;
      if (dx * dx + dy * dy < r2) { s += dx * vy[i] - dy * vx[i]; c++; }
    }
    return c ? +(s / c).toFixed(3) : 0;
  },
  com: () => { // 各物种质心
    const out = [];
    for (let s = 0; s < SPECIES; s++) {
      let x = 0, y = 0, c = 0;
      for (let i = 0; i < count; i++) if (ty[i] === s) { x += px[i]; y += py[i]; c++; }
      out.push(c ? [Math.round(x / c), Math.round(y / c)] : null);
    }
    return out;
  },
  getState: () => ({ count, mutations, paused, evolveOn, matrix: Array.from(matrix) }),
};

/* ---------- 启动 ---------- */
const m = location.hash.match(/seed=([A-Z2-9]+)/i);
resize();
buildMatrixPanel();
initWorld(m ? m[1].toUpperCase() : newSeed());
requestAnimationFrame(frame);
