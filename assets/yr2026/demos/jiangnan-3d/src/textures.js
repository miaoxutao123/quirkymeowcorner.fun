// 程序化纹理：粉墙、黛瓦、青石板、木纹、窗棂、招牌……全部由 Canvas 绘制
import * as THREE from 'three';
import { RNG, fbm } from './util.js';

const FONT = '"KaiTi","STKaiti","楷体","Kaiti SC","SimSun","Songti SC",serif';
const rng = new RNG(20260924);

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

function toTex(c, { srgb = true, repeat = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (!mip) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  t.needsUpdate = true;
  return t;
}

// 像素级处理
function perPixel(ctx, w, h, fn) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      fn(d, i, x, y);
    }
  ctx.putImageData(img, 0, 0);
}

// 灰度高度图 -> 法线贴图（可平铺）
function heightToNormal(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, ctx] = mk(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      let nx = -dx, ny = dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * w + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return toTex(c, { srgb: false });
}

function rgb(r, g, b, a = 1) {
  return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}

// ---------------- 粉墙 ----------------
function plaster() {
  const S = 512;
  const [c, ctx] = mk(S, S);
  const [hc, hctx] = mk(S, S);
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 60, y / 60, 4);
    const n2 = fbm(x / 9 + 50, y / 9, 2);
    const v = 236 - (n - 0.5) * 26 - (n2 - 0.5) * 8;
    d[i] = v;
    d[i + 1] = v - 3;
    d[i + 2] = v - 10;
    d[i + 3] = 255;
  });
  // 雨水痕迹
  for (let k = 0; k < 70; k++) {
    const x = rng.range(0, S), len = rng.range(30, 260), w = rng.range(2, 12);
    const y0 = rng.range(-60, S);
    const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
    const a = rng.range(0.04, 0.14);
    g.addColorStop(0, rgb(90, 90, 85, a));
    g.addColorStop(1, rgb(90, 90, 85, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, len);
  }
  // 斑驳
  for (let k = 0; k < 40; k++) {
    ctx.fillStyle = rgb(160, 158, 150, rng.range(0.03, 0.1));
    ctx.beginPath();
    ctx.ellipse(rng.range(0, S), rng.range(0, S), rng.range(8, 50), rng.range(5, 30), rng.range(0, 3), 0, 7);
    ctx.fill();
  }
  perPixel(hctx, S, S, (d, i, x, y) => {
    const v = fbm(x / 6, y / 6, 3) * 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  });
  return { map: toTex(c), normal: heightToNormal(hc, 1.2) };
}

// ---------------- 黛瓦 ----------------
function roofTile() {
  const S = 512, cols = 8, rows = 8;
  const cw = S / cols, rh = S / rows;
  const [c, ctx] = mk(S, S);
  const [hc, hctx] = mk(S, S);
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#34383d';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < cols; i++) {
    const x0 = i * cw;
    // 板瓦沟
    for (let j = 0; j < rows; j++) {
      const y0 = j * rh;
      const tone = rng.range(-10, 10);
      const g = ctx.createLinearGradient(x0 + cw * 0.3, 0, x0 + cw, 0);
      g.addColorStop(0, rgb(40 + tone, 44 + tone, 49 + tone));
      g.addColorStop(0.5, rgb(62 + tone, 66 + tone, 71 + tone));
      g.addColorStop(1, rgb(40 + tone, 44 + tone, 49 + tone));
      ctx.fillStyle = g;
      ctx.fillRect(x0 + cw * 0.3, y0, cw * 0.7, rh);
      // 瓦片搭接阴影
      ctx.fillStyle = 'rgba(10,12,15,0.55)';
      ctx.fillRect(x0 + cw * 0.3, y0, cw * 0.7, 6);
      ctx.fillStyle = 'rgba(120,125,130,0.25)';
      ctx.fillRect(x0 + cw * 0.3, y0 + rh - 3, cw * 0.7, 3);
      const hg = hctx.createLinearGradient(x0 + cw * 0.3, 0, x0 + cw, 0);
      hg.addColorStop(0, '#555');
      hg.addColorStop(0.5, '#333');
      hg.addColorStop(1, '#555');
      hctx.fillStyle = hg;
      hctx.fillRect(x0 + cw * 0.3, y0 + 6, cw * 0.7, rh - 6);
      hctx.fillStyle = '#222';
      hctx.fillRect(x0 + cw * 0.3, y0, cw * 0.7, 6);
    }
    // 筒瓦垄
    const g = ctx.createLinearGradient(x0, 0, x0 + cw * 0.3, 0);
    g.addColorStop(0, '#1d2024');
    g.addColorStop(0.35, '#4f555b');
    g.addColorStop(0.6, '#5d636a');
    g.addColorStop(1, '#1d2024');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, cw * 0.3, S);
    const hg = hctx.createLinearGradient(x0, 0, x0 + cw * 0.3, 0);
    hg.addColorStop(0, '#666');
    hg.addColorStop(0.5, '#fff');
    hg.addColorStop(1, '#666');
    hctx.fillStyle = hg;
    hctx.fillRect(x0, 0, cw * 0.3, S);
    for (let j = 0; j < rows; j++) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x0, j * rh + rh * 0.5, cw * 0.3, 3);
      hctx.fillStyle = '#999';
      hctx.fillRect(x0, j * rh + rh * 0.5, cw * 0.3, 3);
    }
  }
  // 青苔与风化
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 40, y / 40, 3);
    const m = Math.max(0, n - 0.62) * 2.2;
    d[i] = d[i] * (1 - m * 0.3) + 60 * m * 0.3;
    d[i + 1] = d[i + 1] * (1 - m * 0.3) + 80 * m * 0.3;
    d[i + 2] = d[i + 2] * (1 - m * 0.3) + 50 * m * 0.3;
    const k = 0.9 + fbm(x / 7, y / 7, 2) * 0.2;
    d[i] *= k;
    d[i + 1] *= k;
    d[i + 2] *= k;
  });
  return { map: toTex(c), normal: heightToNormal(hc, 3.5) };
}

// ---------------- 木纹 ----------------
function wood(base, S = 256, grain = 1) {
  const [c, ctx] = mk(S, S);
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 3 + fbm(x / 30, y / 90) * 4, y / 70, 3);
    const n2 = fbm(x / 1.2, y / 25, 2);
    const k = 0.78 + n * 0.35 * grain + (n2 - 0.5) * 0.12;
    d[i] = base[0] * k;
    d[i + 1] = base[1] * k;
    d[i + 2] = base[2] * k;
    d[i + 3] = 255;
  });
  return toTex(c);
}

// ---------------- 石块（驳岸/桥） ----------------
function stoneBlocks() {
  const S = 512;
  const [c, ctx] = mk(S, S);
  const [hc, hctx] = mk(S, S);
  ctx.fillStyle = '#4a4a46';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, S, S);
  const rowH = 64;
  for (let y = 0; y < S; y += rowH) {
    let x = -rng.range(0, 60);
    while (x < S) {
      const w = rng.range(70, 170);
      const t = rng.range(-18, 18);
      const base = [150 + t, 148 + t, 140 + t];
      for (const ox of [0, S, -S]) {
        ctx.fillStyle = rgb(...base);
        ctx.fillRect(x + 2 + ox, y + 2, w - 4, rowH - 4);
        hctx.fillStyle = '#ccc';
        hctx.fillRect(x + 3 + ox, y + 3, w - 6, rowH - 6);
      }
      x += w;
    }
  }
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 14, y / 14, 3);
    const k = 0.82 + n * 0.35;
    const moss = Math.max(0, fbm(x / 50 + 9, y / 50, 3) - 0.6) * 1.5;
    d[i] = d[i] * k * (1 - moss * 0.3);
    d[i + 1] = d[i + 1] * k * (1 - moss * 0.15);
    d[i + 2] = d[i + 2] * k * (1 - moss * 0.4);
  });
  perPixel(hctx, S, S, (d, i, x, y) => {
    const v = d[i] * (0.85 + fbm(x / 5, y / 5, 2) * 0.3);
    d[i] = d[i + 1] = d[i + 2] = v;
  });
  return { map: toTex(c), normal: heightToNormal(hc, 3) };
}

// ---------------- 青石板路 ----------------
function paving() {
  const S = 512;
  const [c, ctx] = mk(S, S);
  const [hc, hctx] = mk(S, S);
  ctx.fillStyle = '#3a3d40';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, S, S);
  const rowH = 64;
  for (let y = 0; y < S; y += rowH) {
    let x = -rng.range(0, 100);
    while (x < S) {
      const w = rng.range(90, 230);
      const t = rng.range(-16, 16);
      const blue = rng.range(0, 10);
      for (const ox of [0, S, -S]) {
        ctx.fillStyle = rgb(118 + t, 123 + t + blue * 0.3, 128 + t + blue);
        ctx.fillRect(x + 2 + ox, y + 2, w - 4, rowH - 4);
        hctx.fillStyle = '#bbb';
        hctx.fillRect(x + 3 + ox, y + 3, w - 6, rowH - 6);
      }
      x += w;
    }
  }
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 20, y / 20, 3);
    const k = 0.85 + n * 0.3;
    const wet = fbm(x / 80 + 3, y / 80, 2);
    d[i] *= k * (0.9 + wet * 0.2);
    d[i + 1] *= k * (0.9 + wet * 0.2);
    d[i + 2] *= k * (0.92 + wet * 0.2);
  });
  perPixel(hctx, S, S, (d, i, x, y) => {
    const v = d[i] * (0.9 + fbm(x / 6, y / 6, 2) * 0.2);
    d[i] = d[i + 1] = d[i + 2] = v;
  });
  return { map: toTex(c), normal: heightToNormal(hc, 2.5) };
}

// ---------------- 城砖 ----------------
function brick() {
  const S = 512;
  const [c, ctx] = mk(S, S);
  const [hc, hctx] = mk(S, S);
  ctx.fillStyle = '#5b5955';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, S, S);
  const bh = 16, bw = 52;
  for (let r = 0; r < S / bh; r++) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < S + bw; x += bw) {
      const t = rng.range(-14, 14);
      ctx.fillStyle = rgb(128 + t, 124 + t, 116 + t);
      ctx.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2);
      hctx.fillStyle = '#bbb';
      hctx.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2);
    }
  }
  perPixel(ctx, S, S, (d, i, x, y) => {
    const k = 0.8 + fbm(x / 25, y / 25, 3) * 0.35;
    d[i] *= k;
    d[i + 1] *= k;
    d[i + 2] *= k;
  });
  return { map: toTex(c), normal: heightToNormal(hc, 2) };
}

// ---------------- 草地/泥土 ----------------
function ground() {
  const S = 512;
  const [c, ctx] = mk(S, S);
  perPixel(ctx, S, S, (d, i, x, y) => {
    const n = fbm(x / 50, y / 50, 4);
    const n2 = fbm(x / 6 + 30, y / 6, 3);
    const k = 0.75 + n * 0.3 + (n2 - 0.5) * 0.25;
    d[i] = 190 * k;
    d[i + 1] = 196 * k;
    d[i + 2] = 170 * k;
    d[i + 3] = 255;
  });
  for (let k = 0; k < 3000; k++) {
    ctx.strokeStyle = rgb(110 + rng.range(-20, 20), 140 + rng.range(-20, 30), 90, 0.35);
    const x = rng.range(0, S), y = rng.range(0, S);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(-2, 2), y - rng.range(3, 7));
    ctx.stroke();
  }
  return toTex(c);
}

// ---------------- 窗棂图集（2x2） ----------------
function windows() {
  const S = 512, C = 256;
  const [c, ctx] = mk(S, S);
  const [e, ectx] = mk(S, S);
  const bar = '#3b2418';
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * C, oy = Math.floor(k / 2) * C;
    ctx.save();
    ctx.translate(ox, oy);
    ectx.save();
    ectx.translate(ox, oy);
    // 窗纸
    const pg = ctx.createLinearGradient(0, 0, 0, C);
    pg.addColorStop(0, '#efe4c9');
    pg.addColorStop(1, '#e2d3b0');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, C, C);
    const eg = ectx.createRadialGradient(C / 2, C / 2, 10, C / 2, C / 2, C * 0.7);
    eg.addColorStop(0, '#ffd08a');
    eg.addColorStop(1, '#d68a3a');
    ectx.fillStyle = eg;
    ectx.fillRect(0, 0, C, C);
    ctx.strokeStyle = bar;
    ectx.strokeStyle = '#000';
    ctx.lineWidth = ectx.lineWidth = 7;
    const both = (fn) => {
      fn(ctx);
      fn(ectx);
    };
    both((g) => {
      g.beginPath();
      if (k === 0) {
        // 方格
        for (let t = 32; t < C; t += 32) {
          g.moveTo(t, 0);
          g.lineTo(t, C);
          g.moveTo(0, t);
          g.lineTo(C, t);
        }
      } else if (k === 1) {
        // 菱花
        for (let t = -C; t < 2 * C; t += 36) {
          g.moveTo(t, 0);
          g.lineTo(t + C, C);
          g.moveTo(t, C);
          g.lineTo(t + C, 0);
        }
      } else if (k === 2) {
        // 步步锦
        for (let r = 0; r < 4; r++) {
          const m = 20 + r * 28;
          g.rect(m, m, C - 2 * m, C - 2 * m);
        }
        g.moveTo(C / 2, 0);
        g.lineTo(C / 2, 20);
        g.moveTo(C / 2, C);
        g.lineTo(C / 2, C - 20);
        g.moveTo(0, C / 2);
        g.lineTo(20, C / 2);
        g.moveTo(C, C / 2);
        g.lineTo(C - 20, C / 2);
      } else {
        // 冰裂纹
        const r2 = new RNG(77);
        for (let i = 0; i < 26; i++) {
          const x = r2.range(0, C), y = r2.range(0, C);
          const a = r2.range(0, Math.PI * 2), l = r2.range(40, 110);
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        }
      }
      g.stroke();
      // 边框
      g.lineWidth = 18;
      g.strokeRect(9, 9, C - 18, C - 18);
      g.lineWidth = 7;
    });
    ctx.restore();
    ectx.restore();
  }
  return { map: toTex(c, { repeat: false }), emissive: toTex(e, { repeat: false }) };
}

// ---------------- 门图集（2x2） ----------------
function doors() {
  const S = 512, C = 256;
  const [c, ctx] = mk(S, S);
  const [e, ectx] = mk(S, S);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, S, S);
  // 0: 排门板
  {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const t = rng.range(-12, 12);
      ctx.fillStyle = rgb(112 + t, 74 + t, 48 + t);
      ctx.fillRect(i * (C / 6), 0, C / 6 - 3, C);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(i * (C / 6) + C / 6 - 5, 0, 5, C);
      ctx.fillStyle = 'rgba(30,20,10,0.6)';
      ctx.fillRect(i * (C / 6) + 6, 30, C / 6 - 16, 4);
      ctx.fillRect(i * (C / 6) + 6, C - 34, C / 6 - 16, 4);
    }
    ctx.restore();
  }
  // 1: 民居黑漆双扇门 + 春联
  {
    ctx.save();
    ctx.translate(C, 0);
    ctx.fillStyle = '#2a211c';
    ctx.fillRect(0, 0, C, C);
    ctx.fillStyle = '#1b1512';
    ctx.fillRect(C / 2 - 2, 0, 4, C);
    for (const x of [60, C - 60]) {
      ctx.strokeStyle = '#8a6a35';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + (x < C / 2 ? 50 : -50), 128, 9, 0, 7);
      ctx.stroke();
    }
    // 春联
    ctx.fillStyle = '#b3261e';
    ctx.fillRect(10, 20, 34, 216);
    ctx.fillRect(C - 44, 20, 34, 216);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = `bold 27px ${FONT}`;
    ctx.textAlign = 'center';
    const L = '春风桃李花', R = '夜雨江湖灯';
    for (let i = 0; i < 5; i++) {
      ctx.fillText(L[i], 27, 55 + i * 40);
      ctx.fillText(R[i], C - 27, 55 + i * 40);
    }
    // 福
    ctx.save();
    ctx.translate(C / 2, 70);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#c0302a';
    ctx.fillRect(-26, -26, 52, 52);
    ctx.restore();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText('福', C / 2, 84);
    ctx.restore();
  }
  // 2: 朱漆大门 + 门钉
  {
    ctx.save();
    ctx.translate(0, C);
    ctx.fillStyle = '#8e2219';
    ctx.fillRect(0, 0, C, C);
    ctx.fillStyle = '#5a140e';
    ctx.fillRect(C / 2 - 2, 0, 4, C);
    ctx.fillStyle = '#d4a848';
    for (let r = 0; r < 7; r++)
      for (let k = 0; k < 7; k++) {
        const x = 18 + k * 15 + (k > 3 ? 32 : 0) + (k > 3 ? 0 : 0);
        ctx.beginPath();
        ctx.arc(k < 4 ? 20 + k * 26 : C - 20 - (k - 4) * 26 - 26, 24 + r * 34, 5, 0, 7);
        ctx.fill();
      }
    ctx.restore();
  }
  // 3: 格扇门（上部窗棂可透光）
  {
    ctx.save();
    ctx.translate(C, C);
    ectx.save();
    ectx.translate(C, C);
    ctx.fillStyle = '#6b3a24';
    ctx.fillRect(0, 0, C, C);
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + 6, w = 52;
      ctx.fillStyle = '#e8dcbc';
      ctx.fillRect(x, 10, w, 140);
      ectx.fillStyle = '#ffc070';
      ectx.fillRect(x, 10, w, 140);
      ctx.strokeStyle = '#4a2616';
      ectx.strokeStyle = '#000';
      ctx.lineWidth = ectx.lineWidth = 4;
      for (const g of [ctx, ectx]) {
        g.beginPath();
        for (let t = 10; t < 150; t += 18) {
          g.moveTo(x, t);
          g.lineTo(x + w, t);
        }
        for (let t = x; t < x + w; t += 13) {
          g.moveTo(t, 10);
          g.lineTo(t, 150);
        }
        g.stroke();
      }
      ctx.fillStyle = '#58301d';
      ctx.fillRect(x + 4, 165, w - 8, 36);
      ctx.fillRect(x + 4, 210, w - 8, 36);
    }
    ctx.restore();
    ectx.restore();
  }
  return { map: toTex(c, { repeat: false }), emissive: toTex(e, { repeat: false }) };
}

// ---------------- 招牌 ----------------
export const V_SIGNS = ['茶坊', '酒肆', '药铺', '当', '客栈', '米行', '绸缎庄', '香铺', '面馆', '书坊', '饮子', '布庄', '银楼', '油坊', '鱼行', '杂货'];
export const H_SIGNS = [
  '孙羊正店', '十千脚店', '久住王员外家', '赵太丞家', '刘家上色沉檀拣香', '王家罗锦疋帛铺', '杨家应症', '神课看命决疑',
  '李家香饮子', '张家油饼', '枕河茶楼', '临水客栈', '周记绸庄', '春风酒楼', '百草堂', '清明书局',
  '大相国寺', '清明上河', '鼓楼', '汴梁东门',
];
function vSigns() {
  const W = 1024, H = 1024, cw = 128, ch = 512;
  const [c, ctx] = mk(W, H);
  V_SIGNS.forEach((txt, k) => {
    const ox = (k % 8) * cw, oy = Math.floor(k / 8) * ch;
    const style = k % 3;
    ctx.fillStyle = style === 0 ? '#1d1a17' : style === 1 ? '#6d2a1a' : '#23352f';
    ctx.fillRect(ox, oy, cw, ch);
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox + 8, oy + 8, cw - 16, ch - 16);
    ctx.fillStyle = style === 1 ? '#f1e3b2' : '#e3c068';
    const n = txt.length;
    const fs = Math.min(96, 420 / n);
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) ctx.fillText(txt[i], ox + cw / 2, oy + ch / 2 + (i - (n - 1) / 2) * fs * 1.08);
  });
  return toTex(c, { repeat: false });
}
function hSigns() {
  const W = 1024, H = 1280, cw = 512, ch = 128;
  const [c, ctx] = mk(W, H);
  H_SIGNS.forEach((txt, k) => {
    const ox = (k % 2) * cw, oy = Math.floor(k / 2) * ch;
    const style = k % 3;
    ctx.fillStyle = style === 0 ? '#1f1b18' : style === 1 ? '#264137' : '#4a2517';
    ctx.fillRect(ox, oy, cw, ch);
    ctx.strokeStyle = '#c9a24a';
    ctx.lineWidth = 7;
    ctx.strokeRect(ox + 8, oy + 8, cw - 16, ch - 16);
    ctx.fillStyle = '#e8c56a';
    const n = txt.length;
    const fs = Math.min(84, 440 / n);
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, ox + cw / 2, oy + ch / 2 + 3);
  });
  return toTex(c, { repeat: false });
}
export const BANNERS = ['酒', '茶', '新酒', '药', '面', '饭', '客', '当'];
function banners() {
  const W = 512, H = 512, cw = 128, ch = 256;
  const [c, ctx] = mk(W, H);
  BANNERS.forEach((txt, k) => {
    const ox = (k % 4) * cw, oy = Math.floor(k / 4) * ch;
    ctx.fillStyle = '#f0ebe0';
    ctx.fillRect(ox, oy, cw, ch);
    ctx.fillStyle = k % 2 ? '#2f4f7a' : '#8a2a22';
    ctx.fillRect(ox, oy, cw, 22);
    ctx.fillRect(ox, oy, 12, ch);
    ctx.fillRect(ox + cw - 12, oy, 12, ch);
    // 旗尾锯齿
    ctx.fillStyle = '#000';
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(ox + i * 32, oy + ch);
      ctx.lineTo(ox + i * 32 + 16, oy + ch - 22);
      ctx.lineTo(ox + i * 32 + 32, oy + ch);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#1b1b1b';
    const n = txt.length;
    const fs = n > 1 ? 74 : 96;
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) ctx.fillText(txt[i], ox + cw / 2, oy + ch / 2 + (i - (n - 1) / 2) * fs);
  });
  return toTex(c, { repeat: false });
}

// ---------------- 灯笼 ----------------
function lantern() {
  const S = 256;
  const [c, ctx] = mk(S, S);
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#7a1510');
  g.addColorStop(0.5, '#e0402a');
  g.addColorStop(1, '#7a1510');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(80,10,5,0.5)';
  ctx.lineWidth = 3;
  for (let x = 0; x < S; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9a640';
  ctx.fillRect(0, 0, S, 22);
  ctx.fillRect(0, S - 22, S, 22);
  ctx.fillStyle = '#2b0d08';
  ctx.font = `bold 70px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', S * 0.25, S / 2);
  ctx.fillText('安', S * 0.75, S / 2);
  return toTex(c);
}

// ---------------- 植物卡片 ----------------
function willowStrand() {
  const W = 64, H = 512;
  const [c, ctx] = mk(W, H);
  ctx.strokeStyle = '#4d5a2a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, 0);
  ctx.lineTo(W / 2, H);
  ctx.stroke();
  for (let y = 4; y < H - 6; y += 5) {
    const t = y / H;
    for (const s of [-1, 1]) {
      if (rng.chance(0.2)) continue;
      const len = 13 * (1 - t * 0.35) + rng.range(-3, 3);
      const gg = 140 + rng.range(-25, 35);
      ctx.fillStyle = rgb(95 + rng.range(-20, 30), gg, 45 + rng.range(-10, 20));
      ctx.save();
      ctx.translate(W / 2, y);
      ctx.rotate(s * (0.55 + rng.range(-0.2, 0.2)));
      ctx.beginPath();
      ctx.ellipse(0, len * 0.55, 2.4, len * 0.6, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }
  return toTex(c, { repeat: false });
}

function foliageCard(kind) {
  const S = 256;
  const [c, ctx] = mk(S, S);
  const cx = S / 2, cy = S / 2;
  const n = kind === 'blossom' ? 380 : 700;
  if (kind === 'blossom') {
    ctx.strokeStyle = '#4a3024';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const a = rng.range(0, 7);
      ctx.quadraticCurveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 40, cx + Math.cos(a) * 110, cy + Math.sin(a) * 100);
      ctx.stroke();
    }
  }
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * S * 0.46;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (kind === 'blossom') {
      const pink = rng.chance(0.75);
      const cr = pink ? [240, 150 + rng.range(-20, 30), 175 + rng.range(-20, 20)] : [250, 235, 235];
      if (rng.chance(0.15)) {
        ctx.fillStyle = rgb(110, 150, 70);
        ctx.beginPath();
        ctx.ellipse(x, y, 3, 7, rng.range(0, 3), 0, 7);
        ctx.fill();
        continue;
      }
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + a;
        ctx.fillStyle = rgb(cr[0], cr[1], cr[2]);
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(pa) * 4, y + Math.sin(pa) * 4, 3.4, 4.6, pa, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#c8603a';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else {
      const shade = rng.range(0.6, 1.1) * (kind === 'dark' ? 0.75 : 1);
      ctx.fillStyle = rgb(70 * shade, 118 * shade, 48 * shade);
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 9, rng.range(0, Math.PI), 0, 7);
      ctx.fill();
    }
  }
  return toTex(c, { repeat: false });
}

function crops(kind) {
  const S = 256;
  const [c, ctx] = mk(S, S);
  if (kind === 'rape') {
    ctx.fillStyle = '#6e8a36';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const row = Math.floor(rng.range(0, 8));
      const x = rng.range(0, S), y = row * 32 + 16 + rng.range(-13, 13);
      ctx.fillStyle = rgb(235 + rng.range(-10, 20), 200 + rng.range(-25, 25), 40 + rng.range(0, 30));
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (kind === 'wheat') {
    ctx.fillStyle = '#5c7a33';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1800; i++) {
      const row = Math.floor(rng.range(0, 10));
      const x = rng.range(0, S), y = row * 25.6 + 12 + rng.range(-9, 9);
      ctx.fillStyle = rgb(90 + rng.range(-20, 30), 140 + rng.range(-20, 30), 60);
      ctx.fillRect(x, y, 2, 6);
    }
  } else {
    // 水田
    ctx.fillStyle = '#6f8a8a';
    ctx.fillRect(0, 0, S, S);
    for (let r = 0; r < 12; r++)
      for (let k = 0; k < 12; k++) {
        ctx.fillStyle = rgb(100, 160 + rng.range(-20, 20), 70);
        ctx.fillRect(k * 21 + 8, r * 21 + 8, 4, 7);
      }
  }
  return toTex(c);
}

function thatch() {
  const S = 256;
  const [c, ctx] = mk(S, S);
  ctx.fillStyle = '#8a7650';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(0, S), y = rng.range(0, S);
    ctx.strokeStyle = rgb(150 + rng.range(-40, 40), 125 + rng.range(-35, 35), 80 + rng.range(-20, 20), 0.8);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(-3, 3), y + rng.range(14, 30));
    ctx.stroke();
  }
  for (let y = 0; y < S; y += 32) {
    ctx.fillStyle = 'rgba(40,30,15,0.35)';
    ctx.fillRect(0, y, S, 4);
  }
  return toTex(c);
}

function mat() {
  const S = 256;
  const [c, ctx] = mk(S, S);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8)
    for (let x = 0; x < S; x += 8) {
      const alt = ((x + y) / 8) % 2;
      ctx.fillStyle = alt ? '#b0b0b0' : '#6a6a6a';
      ctx.fillRect(x, y, alt ? 8 : 4, alt ? 4 : 8);
    }
  for (let y = 0; y < S; y += 64) {
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, y, S, 5);
  }
  return toTex(c);
}

function glowSprite() {
  const S = 128;
  const [c, ctx] = mk(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.15, 'rgba(255,230,190,0.75)');
  g.addColorStop(0.45, 'rgba(255,170,90,0.22)');
  g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTex(c, { repeat: false, srgb: true });
}
function smokeSprite() {
  const S = 128;
  const [c, ctx] = mk(S, S);
  perPixel(ctx, S, S, (d, i, x, y) => {
    const dx = x / S - 0.5, dy = y / S - 0.5;
    const r = Math.sqrt(dx * dx + dy * dy) * 2;
    const n = fbm(x / 18, y / 18, 3);
    const a = Math.max(0, 1 - r) ** 1.5 * (0.5 + n * 0.8);
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = Math.min(255, a * 255);
  });
  return toTex(c, { repeat: false });
}
function petalSprite() {
  const S = 64;
  const [c, ctx] = mk(S, S);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(S / 2, S / 2, S * 0.22, S * 0.38, 0.5, 0, 7);
  ctx.fill();
  return toTex(c, { repeat: false });
}


// ---------------- 栏杆花格（透明） ----------------
function railTex() {
  const W = 256, H = 64;
  const [c, ctx] = mk(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = '#5a3322';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 0; x < W; x += 32) {
    ctx.moveTo(x + 16, 6);
    ctx.lineTo(x + 16, H - 6);
    ctx.moveTo(x, H / 2);
    ctx.lineTo(x + 16, 8);
    ctx.lineTo(x + 32, H / 2);
    ctx.lineTo(x + 16, H - 8);
    ctx.closePath();
  }
  ctx.stroke();
  return toTex(c, { repeat: true });
}

export function createTextures() {
  const t = {};
  Object.assign(t, {
    plaster: plaster(),
    tile: roofTile(),
    wood: wood([96, 56, 38]),
    woodLight: wood([150, 116, 80], 256, 1.3),
    woodRed: wood([150, 48, 34], 256, 0.5),
    stone: stoneBlocks(),
    paving: paving(),
    brick: brick(),
    ground: ground(),
    windows: windows(),
    doors: doors(),
    vSigns: vSigns(),
    hSigns: hSigns(),
    banners: banners(),
    lantern: lantern(),
    willow: willowStrand(),
    leaf: foliageCard('leaf'),
    leafDark: foliageCard('dark'),
    blossom: foliageCard('blossom'),
    rape: crops('rape'),
    wheat: crops('wheat'),
    paddy: crops('paddy'),
    thatch: thatch(),
    mat: mat(),
    glow: glowSprite(),
    smoke: smokeSprite(),
    petal: petalSprite(),
    rail: railTex(),
  });
  return t;
}
