// 迷宫生成 (纯数据, 无依赖): 固定种子 → 每次都是同一座迷宫
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// n x n 个房间 → (2n+1) x (2n+1) 的格子; braid: 打通死胡同的比例 (制造环路, 方便躲水母)
export function genMaze(n, seed, braid = 0.3) {
  const R = rng(seed), W = 2 * n + 1;
  const g = Array.from({ length: W }, () => Array(W).fill('#'));
  const stack = [[1, 1]]; g[1][1] = '.';
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const nb = DIRS.map(([dr, dc]) => [r + dr * 2, c + dc * 2, dr, dc]).filter(([rr, cc]) => rr > 0 && cc > 0 && rr < W - 1 && cc < W - 1 && g[rr][cc] === '#');
    if (!nb.length) { stack.pop(); continue; }
    const [rr, cc, dr, dc] = nb[(R() * nb.length) | 0];
    g[r + dr][c + dc] = '.'; g[rr][cc] = '.'; stack.push([rr, cc]);
  }
  // 打通部分死胡同
  for (let r = 1; r < W - 1; r += 2) for (let c = 1; c < W - 1; c += 2) {
    const open = DIRS.filter(([dr, dc]) => g[r + dr][c + dc] === '.');
    if (open.length === 1 && R() < braid && !(r === 1 && c === 1)) {
      const walls = DIRS.filter(([dr, dc]) => g[r + dr][c + dc] === '#' && r + dr * 2 > 0 && c + dc * 2 > 0 && r + dr * 2 < W - 1 && c + dc * 2 < W - 1);
      if (walls.length) { const [dr, dc] = walls[(R() * walls.length) | 0]; g[r + dr][c + dc] = '.'; }
    }
  }
  return { g, W, R };
}

export function bfs(g, sr, sc) {
  const W = g.length, dist = Array.from({ length: W }, () => Array(W).fill(-1));
  dist[sr][sc] = 0; const q = [[sr, sc]];
  for (let i = 0; i < q.length; i++) {
    const [r, c] = q[i];
    for (const [dr, dc] of DIRS) { const rr = r + dr, cc = c + dc; if (g[rr][cc] !== '#' && dist[rr][cc] < 0) { dist[rr][cc] = dist[r][c] + 1; q.push([rr, cc]); } }
  }
  return dist;
}

// 在迷宫里摆放: 珍珠 (分散在远处的死胡同), 代币, 水母巡逻线, 暗流
export function populate({ g, W, R }, { pearls = 5, jellies = 4, currents = 0 }) {
  const dist = bfs(g, 1, 1);
  const cells = [];
  for (let r = 1; r < W - 1; r++) for (let c = 1; c < W - 1; c++) if (g[r][c] !== '#') cells.push([r, c]);
  const deg = (r, c) => DIRS.filter(([dr, dc]) => g[r + dr][c + dc] !== '#').length;
  const dead = cells.filter(([r, c]) => deg(r, c) === 1 && !(r === 1 && c === 1)).sort((a, b) => dist[b[0]][b[1]] - dist[a[0]][a[1]]);
  const pool = dead.concat(cells.filter(([r, c]) => dist[r][c] > 6).sort((a, b) => dist[b[0]][b[1]] - dist[a[0]][a[1]]));
  const picks = [];
  const far = (p, min) => picks.every((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) >= min);
  for (const min of [8, 6, 4, 2]) for (const p of pool) { if (picks.length >= pearls + 1) break; if (far(p, min)) picks.push(p); }
  const token = picks.shift();   // 最远的死胡同放代币
  const pearlCells = picks.slice(0, pearls);
  // 直线走廊 (长度 >= 3, 不经过起点)
  const runs = [];
  for (let r = 1; r < W - 1; r++) {
    let s = null;
    for (let c = 1; c <= W - 1; c++) {
      const open = c < W - 1 && g[r][c] !== '#';
      if (open && s === null) s = c;
      if (!open && s !== null) { if (c - s >= 3) runs.push([[r, s], [r, c - 1]]); s = null; }
    }
  }
  for (let c = 1; c < W - 1; c++) {
    let s = null;
    for (let r = 1; r <= W - 1; r++) {
      const open = r < W - 1 && g[r][c] !== '#';
      if (open && s === null) s = r;
      if (!open && s !== null) { if (r - s >= 3) runs.push([[s, c], [r - 1, c]]); s = null; }
    }
  }
  const nearStart = ([[r1, c1], [r2, c2]]) => Math.min(r1, r2) <= 3 && Math.min(c1, c2) <= 3;
  const cand = runs.filter((run) => !nearStart(run)).sort(() => R() - 0.5);
  const used = new Set();
  const take = (k) => {
    const out = [];
    for (const run of cand) {
      if (out.length >= k) break;
      const key = run.flat().join(',');
      if (used.has(key)) continue;
      used.add(key); out.push(run);
    }
    return out;
  };
  const jellyRuns = take(jellies);
  const currentRuns = take(currents).map((run) => (R() < 0.5 ? run : [run[1], run[0]]));
  return { dist, token, pearlCells, jellyRuns, currentRuns };
}
