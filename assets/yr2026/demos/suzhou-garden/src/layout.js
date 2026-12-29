export const POND_POINTS = [
  [-7.7, 4.2],
  [-7.0, 1.5],
  [-5.9, -1.15],
  [-3.8, -3.0],
  [-1.0, -3.72],
  [2.2, -3.62],
  [4.6, -3.0],
  [6.35, -1.55],
  [7.15, 0.55],
  [6.55, 2.9],
  [4.6, 4.75],
  [2.0, 5.5],
  [-1.5, 5.8],
  [-4.7, 5.45],
];

export const WALL_Z = -6.42;
export const WALL_HEIGHT = 3.34;
export const MOON_GATE = { x: -4.15, y: 1.48, radius: 1.22 };
export const WINDOWS = [
  { x: 1.35, y: 2.12, w: 1.42, h: 1.34, style: 'ice' },
  { x: 6.95, y: 2.16, w: 1.5, h: 1.38, style: 'hex' },
  { x: -9.1, y: 2.1, w: 1.3, h: 1.25, style: 'hex' },
];
export const PAVILION = { x: 5.12, z: -3.38, rotation: -0.1, floor: 0.56 };

export const INNER_COURT = {
  xMin: -12,
  xMax: 12,
  zFront: -6.42,
  zBack: -11.8,
  wallHeight: 3.8,
  study: { x: 6.5, z: -10.55 },
  basin: { x: 1.5, z: -10.35, radius: 1.02 },
  table: { x: -2.2, z: -9.9 },
  lantern: { x: -0.55, z: -9.35 },
};

export const CAMERA = {
  position: [3.4, 2.92, 12.2],
  target: [-0.35, 1.42, -1.8],
  minDistance: 12.2,
  maxDistance: 16.2,
  thetaRange: 0.55,
  phiMin: 1.34,
  phiMax: 1.49,
  radiusMin: 12.6,
  radiusMax: 15.8,
};

export const COURT_CAMERA = {
  position: [-1.6, 2.02, -7.15],
  target: [2.6, 1.56, -11.0],
  thetaMinOffset: -0.13,
  thetaMaxOffset: 0.07,
  phiMin: 1.45,
  phiMax: 1.52,
  radiusMin: 5.3,
  radiusMax: 6.2,
};

export const COURT_CAMERA_MOBILE = {
  position: [-4.2, 2.38, -7.15],
  target: [2.8, 1.36, -10.8],
  thetaMinOffset: -0.13,
  thetaMaxOffset: 0.07,
  phiMin: 1.4,
  phiMax: 1.49,
  radiusMin: 7.4,
  radiusMax: 8.5,
};

export const SPOTS = [
  {
    id: 'gate',
    name: '月洞门',
    en: 'MOON GATE',
    index: '壹',
    coord: '31°18′N · 120°37′E',
    anchor: [-4.15, 1.48, -6.22],
    labelSide: 'left',
    desc: '一堵粉墙，借一轮明月开窗。门外是尘世，门内是山林；脚步跨过石槛，心也就慢了下来。',
    quote: '庭院深深深几许，云窗雾阁春迟。',
  },
  {
    id: 'pavilion',
    name: '听雨水榭',
    en: 'WATERSIDE PAVILION',
    index: '贰',
    coord: '临池 · 东岸',
    anchor: [5.8, 2.25, -2.0],
    labelSide: 'left',
    desc: '水榭三面临池，黛瓦微微翘起。雨天倚栏而坐，听水珠顺着檐角落进池里，一声一声，把时光敲得很轻。',
    quote: '小楼一夜听春雨，深巷明朝卖杏花。',
  },
  {
    id: 'rock',
    name: '太湖石',
    en: 'TAIHU SCHOLAR ROCK',
    index: '叁',
    coord: '池北 · 竹西',
    anchor: [-5.95, 1.58, 1.65],
    labelSide: 'left',
    desc: '瘦、皱、漏、透，是太湖石的四字风骨。水浪用一千年在石上留孔，风又从孔中穿过，替它把故事说完。',
    quote: '一峰则太华千寻，一勺则江湖万里。',
  },
  {
    id: 'water',
    name: '一池锦鲤',
    en: 'KOI & MIRROR POND',
    index: '肆',
    coord: '半亩方塘',
    anchor: [0.35, 0.16, 1.45],
    labelSide: 'left',
    desc: '池水不深，恰好盛下一方天光。锦鲤从云影里游过，红白一晃，满池的屋瓦与竹子也跟着轻轻摇动。',
    quote: '池清疑水浅，莲动知鱼散。',
  },
  {
    id: 'bamboo',
    name: '粉墙竹影',
    en: 'BAMBOO SHADOWS',
    index: '伍',
    coord: '墙阴 · 西廊',
    anchor: [-7.1, 2.95, -4.4],
    labelSide: 'left',
    desc: '借粉墙作纸，以竹影为墨。日头挪一寸，墙上便换一幅画；风来叶动，墨色也跟着活了过来。',
    quote: '宁可食无肉，不可居无竹。',
  },
  {
    id: 'bambooHall',
    name: '竹里馆',
    en: 'BAMBOO RETREAT',
    index: '陆',
    coord: '内园 · 北墙',
    anchor: [5.9, 2.45, -9.4],
    labelSide: 'left',
    scope: 'court',
    desc: '穿月洞门而入，另有一进小院。竹里馆半敞向庭，馆中设琴、悬画、置灯；风过竹梢，满室都是叶影与清响。',
    quote: '独坐幽篁里，弹琴复长啸。',
  },
];

export function pondShapePoints(THREE, samples = 150) {
  const points = POND_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.36);
  return curve.getPoints(samples).slice(0, -1);
}

export function isInPond(x, z, padding = 0) {
  let inside = false;
  const pts = POND_POINTS;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const hit = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (hit) inside = !inside;
  }
  if (!inside || padding === 0) return inside;
  for (const [px, pz] of pts) {
    if ((px - x) ** 2 + (pz - z) ** 2 < padding * padding) return false;
  }
  return true;
}
