import * as THREE from 'three';

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function canvasTexture(canvas, { srgb = true, repeat = [1, 1], anisotropy = 8, wrap = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  if (wrap) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  } else {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function grain(ctx, w, h, amount = 9, rnd = Math.random) {
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.9));
  }
  ctx.putImageData(data, 0, 0);
}

function plasterTexture(rnd) {
  const [canvas, ctx] = makeCanvas(768, 768);
  ctx.fillStyle = '#e9e4d6';
  ctx.fillRect(0, 0, 768, 768);

  for (let i = 0; i < 44; i++) {
    const x = rnd() * 768;
    const y = rnd() * 768;
    const r = 55 + rnd() * 180;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rnd() > 0.48;
    g.addColorStop(0, warm ? 'rgba(198,186,162,0.1)' : 'rgba(132,139,118,0.09)');
    g.addColorStop(0.65, warm ? 'rgba(210,198,173,0.04)' : 'rgba(138,145,121,0.035)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 14; i++) {
    const x = rnd() * 768;
    const w = 18 + rnd() * 74;
    const g = ctx.createLinearGradient(0, 0, 0, 768);
    g.addColorStop(0, 'rgba(125,128,110,0)');
    g.addColorStop(0.45 + rnd() * 0.3, `rgba(122,126,108,${0.015 + rnd() * 0.028})`);
    g.addColorStop(1, 'rgba(110,118,102,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, 768);
  }

  const damp = ctx.createLinearGradient(0, 480, 0, 768);
  damp.addColorStop(0, 'rgba(93,102,82,0)');
  damp.addColorStop(1, 'rgba(82,94,78,0.12)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, 480, 768, 288);

  for (let i = 0; i < 10; i++) {
    let x = rnd() * 768;
    let y = rnd() * 600 + 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segments = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < segments; k++) {
      x += (rnd() - 0.5) * 36;
      y += rnd() * 34;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(87,89,77,${0.05 + rnd() * 0.07})`;
    ctx.lineWidth = 0.5 + rnd() * 0.7;
    ctx.stroke();
  }

  for (let i = 0; i < 2300; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(100,103,89,0.06)' : 'rgba(255,252,240,0.09)';
    const size = 0.4 + rnd() * 1.5;
    ctx.fillRect(rnd() * 768, rnd() * 768, size, size);
  }

  grain(ctx, 768, 768, 5, rnd);
  return canvas;
}

function roofTileTexture(rnd) {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#373c3e';
  ctx.fillRect(0, 0, 512, 512);

  const col = 32;
  for (let x = 0; x < 512; x += col) {
    const g = ctx.createLinearGradient(x, 0, x + col, 0);
    g.addColorStop(0, 'rgba(19,23,25,0.45)');
    g.addColorStop(0.22, 'rgba(95,102,104,0.16)');
    g.addColorStop(0.4, 'rgba(154,158,157,0.14)');
    g.addColorStop(0.58, 'rgba(77,84,86,0.1)');
    g.addColorStop(1, 'rgba(13,17,18,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, col, 512);
    ctx.fillStyle = 'rgba(182,184,178,0.09)';
    ctx.fillRect(x + 5, 0, 1.5, 512);
  }

  for (let y = 0; y < 512; y += 48) {
    ctx.fillStyle = 'rgba(9,13,14,0.32)';
    ctx.fillRect(0, y, 512, 6);
    ctx.fillStyle = 'rgba(174,177,170,0.1)';
    ctx.fillRect(0, y + 6, 512, 1);
    for (let x = 0; x < 512; x += col) {
      ctx.beginPath();
      ctx.ellipse(x + col * 0.5, y + 11, col * 0.42, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9,13,14,0.14)';
      ctx.fill();
    }
  }

  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(175,179,172,0.055)' : 'rgba(7,12,12,0.09)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 4, 1 + rnd() * 2);
  }

  grain(ctx, 512, 512, 7, rnd);
  return canvas;
}

function stoneTexture(rnd, base = [143, 144, 133]) {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [r, g, b] = base;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 55; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const radius = 18 + rnd() * 95;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    const dark = rnd() > 0.38;
    grad.addColorStop(0, dark ? 'rgba(49,55,50,0.13)' : 'rgba(225,224,210,0.11)');
    grad.addColorStop(1, 'rgba(140,140,130,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (let i = 0; i < 7; i++) {
    const y = rnd() * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.025 + i) * 5 + (rnd() - 0.5) * 4);
    }
    ctx.strokeStyle = 'rgba(53,59,53,0.12)';
    ctx.lineWidth = 1 + rnd() * 1.2;
    ctx.stroke();
  }

  for (let i = 0; i < 3600; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.62 ? 'rgba(228,225,211,0.12)' : 'rgba(48,54,48,0.1)';
    const s = 0.5 + rnd() * 2;
    ctx.fillRect(rnd() * 512, rnd() * 512, s, s);
  }

  for (let i = 0; i < 22; i++) {
    ctx.beginPath();
    const x = rnd() * 512;
    const y = rnd() * 512;
    ctx.ellipse(x, y, 4 + rnd() * 22, 2 + rnd() * 8, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(87,103,74,${0.025 + rnd() * 0.045})`;
    ctx.fill();
  }

  grain(ctx, 512, 512, 9, rnd);
  return canvas;
}

function mossGroundTexture(rnd) {
  const [canvas, ctx] = makeCanvas(768, 768);
  ctx.fillStyle = '#8e8c76';
  ctx.fillRect(0, 0, 768, 768);

  for (let i = 0; i < 64; i++) {
    const x = rnd() * 768;
    const y = rnd() * 768;
    const radius = 20 + rnd() * 110;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, rnd() > 0.35 ? 'rgba(94,112,72,0.22)' : 'rgba(112,104,84,0.1)');
    grad.addColorStop(1, 'rgba(94,112,72,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (let i = 0; i < 850; i++) {
    const x = rnd() * 768;
    const y = rnd() * 768;
    const s = 1 + rnd() * 6;
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * (0.45 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(206,201,184,0.18)' : 'rgba(87,84,71,0.16)';
    ctx.fill();
  }

  for (let i = 0; i < 500; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(79,97,58,0.25)' : 'rgba(110,124,80,0.18)';
    ctx.lineWidth = 0.5 + rnd();
    const x = rnd() * 768;
    const y = rnd() * 768;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 5, y - 2 - rnd() * 6);
    ctx.stroke();
  }

  grain(ctx, 768, 768, 10, rnd);
  return canvas;
}

function woodTexture(rnd, dark = true) {
  const [canvas, ctx] = makeCanvas(128, 512);
  ctx.fillStyle = dark ? '#49352a' : '#6f5541';
  ctx.fillRect(0, 0, 128, 512);

  for (let i = 0; i < 38; i++) {
    const x = rnd() * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) {
      ctx.lineTo(x + Math.sin(y * 0.027 + i) * (1.5 + rnd() * 3), y);
    }
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(24,16,13,0.18)' : 'rgba(192,154,113,0.09)';
    ctx.lineWidth = 0.6 + rnd() * 1.6;
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const x = rnd() * 128;
    const y = rnd() * 512;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + rnd() * 3, 8 + rnd() * 12, 0.1, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(25,16,12,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  grain(ctx, 128, 512, 7, rnd);
  return canvas;
}

function floorWoodTexture(rnd) {
  const [canvas, ctx] = makeCanvas(768, 768);
  ctx.fillStyle = '#76604a';
  ctx.fillRect(0, 0, 768, 768);
  const plank = 96;
  for (let y = 0; y < 768; y += plank) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 20},${rnd() > 0.5 ? 235 : 24},${rnd() > 0.5 ? 205 : 18},0.025)`;
    ctx.fillRect(0, y, 768, plank);
    ctx.strokeStyle = 'rgba(35,24,17,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(768, y + (rnd() - 0.5) * 2);
    ctx.stroke();
    const offset = rnd() * 260;
    for (let x = -offset; x < 768; x += 180 + rnd() * 160) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 2, y + plank);
      ctx.strokeStyle = 'rgba(32,22,16,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const yy = y + 4 + rnd() * (plank - 8);
      ctx.strokeStyle = rnd() > 0.55 ? 'rgba(34,23,17,0.12)' : 'rgba(219,191,155,0.08)';
      ctx.lineWidth = 0.6 + rnd();
      ctx.beginPath();
      ctx.moveTo(0, yy);
      for (let x = 0; x <= 768; x += 48) ctx.lineTo(x, yy + Math.sin(x * 0.035 + i) * 1.8);
      ctx.stroke();
    }
  }
  grain(ctx, 768, 768, 7, rnd);
  return canvas;
}

function bambooStalkTexture(rnd) {
  const [canvas, ctx] = makeCanvas(128, 512);
  const gradient = ctx.createLinearGradient(0, 0, 128, 0);
  gradient.addColorStop(0, '#536347');
  gradient.addColorStop(0.25, '#7b8a5d');
  gradient.addColorStop(0.48, '#94a274');
  gradient.addColorStop(0.7, '#6c7d53');
  gradient.addColorStop(1, '#435441');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 512);

  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(46,58,38,0.15)' : 'rgba(212,216,174,0.1)';
    ctx.fillRect(rnd() * 128, rnd() * 512, 1 + rnd() * 4, 3 + rnd() * 22);
  }

  for (let y = 34; y < 512; y += 96) {
    ctx.fillStyle = 'rgba(38,47,31,0.55)';
    ctx.fillRect(0, y, 128, 3);
    ctx.fillStyle = 'rgba(219,222,183,0.22)';
    ctx.fillRect(0, y + 3, 128, 1.5);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(52,56,41,0.17)';
      ctx.fillRect(rnd() * 128, y - 5, 1 + rnd() * 7, 3);
    }
  }

  grain(ctx, 128, 512, 8, rnd);
  return canvas;
}

function bambooLeafTexture(rnd, palette) {
  const [canvas, ctx] = makeCanvas(192, 96);
  ctx.clearRect(0, 0, 192, 96);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6, 80);
  ctx.bezierCurveTo(42, 31, 119, 8, 185, 26);
  ctx.bezierCurveTo(157, 60, 92, 84, 6, 80);
  ctx.closePath();
  const grad = ctx.createLinearGradient(20, 70, 170, 20);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(0.55, palette[1]);
  grad.addColorStop(1, palette[2]);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  ctx.strokeStyle = 'rgba(218,225,176,0.26)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(10, 76);
  ctx.quadraticCurveTo(100, 50, 183, 28);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const t = 0.12 + i * 0.05;
    const x = 10 + t * 170;
    const y = 76 - t * 48;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 9 + rnd() * 15, y - 13 - rnd() * 12);
    ctx.strokeStyle = 'rgba(31,54,28,0.16)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

function pineNeedleTexture(rnd) {
  const [canvas, ctx] = makeCanvas(192, 192);
  ctx.clearRect(0, 0, 192, 192);
  const cx = 96;
  const cy = 130;
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI * (0.12 + rnd() * 0.76);
    const length = 45 + rnd() * 74;
    const bend = (rnd() - 0.5) * 18;
    ctx.beginPath();
    ctx.moveTo(cx + (rnd() - 0.5) * 20, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(a) * length * 0.5 + bend,
      cy + Math.sin(a) * length * 0.5,
      cx + Math.cos(a) * length,
      cy + Math.sin(a) * length
    );
    ctx.strokeStyle = rnd() > 0.4 ? 'rgba(63,84,60,0.8)' : 'rgba(92,111,78,0.72)';
    ctx.lineWidth = 0.7 + rnd() * 1.2;
    ctx.stroke();
  }
  return canvas;
}

function grassTexture(rnd) {
  const [canvas, ctx] = makeCanvas(96, 128);
  ctx.clearRect(0, 0, 96, 128);
  for (let i = 0; i < 26; i++) {
    const x = 48 + (rnd() - 0.5) * 30;
    const h = 35 + rnd() * 78;
    const lean = (rnd() - 0.5) * 38;
    ctx.beginPath();
    ctx.moveTo(x, 124);
    ctx.quadraticCurveTo(x + lean * 0.15, 124 - h * 0.55, x + lean, 124 - h);
    ctx.strokeStyle = rnd() > 0.45 ? 'rgba(90,112,67,0.82)' : 'rgba(113,132,81,0.7)';
    ctx.lineWidth = 0.8 + rnd() * 1.4;
    ctx.stroke();
  }
  return canvas;
}

function petalTexture() {
  const [canvas, ctx] = makeCanvas(96, 96);
  ctx.clearRect(0, 0, 96, 96);
  ctx.save();
  ctx.translate(48, 48);
  ctx.beginPath();
  ctx.moveTo(0, 35);
  ctx.bezierCurveTo(-38, 18, -34, -26, 0, -38);
  ctx.bezierCurveTo(34, -26, 38, 18, 0, 35);
  const grad = ctx.createLinearGradient(0, -36, 0, 34);
  grad.addColorStop(0, 'rgba(249,243,232,0.98)');
  grad.addColorStop(0.5, 'rgba(242,224,218,0.98)');
  grad.addColorStop(1, 'rgba(221,173,164,0.94)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(176,124,111,0.18)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.quadraticCurveTo(2, -5, 0, -32);
  ctx.stroke();
  ctx.restore();
  return canvas;
}

function koiTexture(rnd) {
  const [canvas, ctx] = makeCanvas(384, 256);
  ctx.fillStyle = '#efe7d9';
  ctx.fillRect(0, 0, 384, 256);
  const patches = [
    [50, 70, 64, 35, '#c95e37'],
    [164, 150, 82, 48, '#cf6a3e'],
    [290, 84, 58, 46, '#bd512f'],
    [230, 204, 38, 22, '#d77c51'],
    [104, 214, 26, 17, '#d8b08e'],
  ];
  for (const [x, y, rx, ry, color] of patches) {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    grad.addColorStop(0, color);
    grad.addColorStop(0.8, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(126,66,45,0.055)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(rnd() * 384, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  return canvas;
}

function lotusPadTexture(rnd) {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5e774e';
  ctx.fillRect(0, 0, 512, 512);
  const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 260);
  grad.addColorStop(0, 'rgba(144,162,110,0.9)');
  grad.addColorStop(0.7, 'rgba(98,121,80,0.25)');
  grad.addColorStop(1, 'rgba(57,80,50,0.7)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(181,195,139,0.32)';
  for (let i = 0; i < 50; i++) {
    const a = (i / 50) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.quadraticCurveTo(
      256 + Math.cos(a + 0.12) * 154,
      256 + Math.sin(a + 0.12) * 154,
      256 + Math.cos(a) * 252,
      256 + Math.sin(a) * 252
    );
    ctx.lineWidth = 0.8 + rnd() * 0.7;
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 190;
    ctx.beginPath();
    ctx.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 8 + rnd() * 30, 4 + rnd() * 16, a, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(70,95,52,0.16)';
    ctx.fill();
  }
  grain(ctx, 512, 512, 8, rnd);
  return canvas;
}

function plaqueTexture(rnd, text, vertical = false) {
  const width = vertical ? 256 : 640;
  const height = vertical ? 640 : 224;
  const [canvas, ctx] = makeCanvas(width, height);
  ctx.fillStyle = vertical ? '#2f2b24' : '#302d25';
  ctx.fillRect(0, 0, width, height);

  const sheen = ctx.createLinearGradient(0, 0, width, height);
  sheen.addColorStop(0, 'rgba(123,101,66,0.24)');
  sheen.addColorStop(0.5, 'rgba(33,29,23,0.05)');
  sheen.addColorStop(1, 'rgba(172,146,99,0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(216,191,144,0.035)' : 'rgba(9,8,6,0.08)';
    ctx.fillRect(rnd() * width, 0, 1 + rnd() * 4, height);
  }

  const m = vertical ? 22 : 18;
  ctx.strokeStyle = 'rgba(195,162,104,0.58)';
  ctx.lineWidth = 3;
  ctx.strokeRect(m, m, width - m * 2, height - m * 2);
  ctx.strokeStyle = 'rgba(195,162,104,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(m + 10, m + 10, width - (m + 10) * 2, height - (m + 10) * 2);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#e2c78f');
  grad.addColorStop(0.48, '#caa96c');
  grad.addColorStop(1, '#a8864f');
  ctx.fillStyle = grad;
  ctx.font = vertical ? '108px "KaiTi", "STKaiti", serif' : '112px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = [...text];
    const pad = height / (chars.length + 1);
    chars.forEach((char, i) => ctx.fillText(char, width / 2, pad * (i + 1) + 4));
  } else {
    const chars = [...text];
    const step = Math.min(140, (width - 160) / chars.length);
    const start = width / 2 - (step * (chars.length - 1)) / 2;
    chars.forEach((char, i) => ctx.fillText(char, start + step * i, height / 2 + 4));
  }

  ctx.fillStyle = 'rgba(242,225,182,0.08)';
  ctx.fillRect(m, m, width - m * 2, 2);
  return canvas;
}

function scrollTexture(rnd) {
  const width = 320;
  const height = 820;
  const [canvas, ctx] = makeCanvas(width, height);
  ctx.fillStyle = '#e8ddc5';
  ctx.fillRect(0, 0, width, height);

  const wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, 'rgba(255,249,232,0.32)');
  wash.addColorStop(0.46, 'rgba(214,200,170,0.06)');
  wash.addColorStop(1, 'rgba(159,145,112,0.16)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(116,102,74,0.045)' : 'rgba(255,251,238,0.05)';
    ctx.fillRect(rnd() * width, 0, 0.6 + rnd() * 1.6, height);
  }

  // Ink bamboo, three stems with sparse leaves.
  const stems = [
    { x: 88, drift: -26, top: 120, bottom: 742, width: 4.4 },
    { x: 158, drift: 18, top: 96, bottom: 752, width: 5.6 },
    { x: 228, drift: -12, top: 158, bottom: 726, width: 3.6 },
  ];
  ctx.lineCap = 'round';
  for (const stem of stems) {
    ctx.strokeStyle = 'rgba(44,55,41,0.74)';
    ctx.lineWidth = stem.width;
    ctx.beginPath();
    ctx.moveTo(stem.x, stem.bottom);
    ctx.bezierCurveTo(stem.x + stem.drift * 0.2, 560, stem.x + stem.drift * 0.72, 320, stem.x + stem.drift, stem.top);
    ctx.stroke();
    for (let y = stem.bottom - 46; y > stem.top + 20; y -= 58 + rnd() * 22) {
      const t = (stem.bottom - y) / (stem.bottom - stem.top);
      const x = stem.x + stem.drift * Math.pow(t, 1.4);
      ctx.strokeStyle = 'rgba(37,47,35,0.62)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - stem.width * 1.3, y);
      ctx.lineTo(x + stem.width * 1.3, y - 2);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(44,55,41,0.66)';
  for (let i = 0; i < 42; i++) {
    const stem = stems[i % stems.length];
    const t = 0.15 + rnd() * 0.72;
    const y = stem.bottom - (stem.bottom - stem.top) * t;
    const x = stem.x + stem.drift * Math.pow(t, 1.4);
    const dir = rnd() > 0.5 ? 1 : -1;
    const reach = 26 + rnd() * 46;
    const rise = 16 + rnd() * 34;
    ctx.lineWidth = 1.8 + rnd() * 1.5;
    ctx.globalAlpha = 0.34 + rnd() * 0.42;
    ctx.beginPath();
    ctx.moveTo(x + dir * 2, y);
    ctx.quadraticCurveTo(x + dir * reach * 0.5, y - rise * 0.7, x + dir * reach, y - rise);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + dir * reach * 0.45, y - rise * 0.35);
    ctx.quadraticCurveTo(x + dir * reach * 0.8, y - rise * 1.4, x + dir * reach * 1.2, y - rise * 1.3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(250, 694);
  ctx.rotate(-0.045);
  ctx.fillStyle = 'rgba(152,54,42,0.82)';
  ctx.fillRect(-21, -21, 42, 42);
  ctx.fillStyle = '#eadfc7';
  ctx.font = '30px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('竹', 0, 2);
  ctx.restore();

  const edge = ctx.createLinearGradient(0, 0, width, 0);
  edge.addColorStop(0, 'rgba(72,63,44,0.2)');
  edge.addColorStop(0.08, 'rgba(72,63,44,0)');
  edge.addColorStop(0.92, 'rgba(72,63,44,0)');
  edge.addColorStop(1, 'rgba(72,63,44,0.2)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);

  grain(ctx, width, height, 7, rnd);
  return canvas;
}

function bananaLeafTexture(rnd) {
  const width = 384;
  const height = 1024;
  const [canvas, ctx] = makeCanvas(width, height);
  const base = ctx.createLinearGradient(0, 0, width, 0);
  base.addColorStop(0, '#5d7548');
  base.addColorStop(0.5, '#7c9159');
  base.addColorStop(1, '#556d42');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(201,211,157,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(width / 2, height);
  ctx.bezierCurveTo(width / 2 - 8, height * 0.66, width / 2 + 10, height * 0.32, width / 2 + 4, 0);
  ctx.stroke();

  for (let i = 0; i < 54; i++) {
    const y = height * (0.03 + (i / 54) * 0.94);
    const side = i % 2 === 0 ? 1 : -1;
    const sway = Math.sin(i * 0.7) * 22;
    ctx.strokeStyle = `rgba(205,214,162,${0.11 + rnd() * 0.13})`;
    ctx.lineWidth = 1 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(width / 2 + sway * 0.1, y);
    ctx.quadraticCurveTo(width / 2 + side * width * 0.25, y + 26, width / 2 + side * width * 0.49, y + 54 + rnd() * 22);
    ctx.stroke();
  }

  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(38,52,31,0.09)' : 'rgba(198,203,142,0.08)';
    ctx.beginPath();
    ctx.ellipse(rnd() * width, rnd() * height, 2 + rnd() * 9, 4 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  grain(ctx, width, height, 10, rnd);
  return canvas;
}

function latticeTexture(kind, rnd) {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const strokePass = (draw, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    draw();
    ctx.stroke();
  };

  if (kind === 'ice') {
    const points = [];
    const border = 26;
    for (let i = 0; i < 5; i++) {
      points.push([border + (i * (512 - border * 2)) / 4, border]);
      points.push([border + (i * (512 - border * 2)) / 4, 512 - border]);
      if (i > 0) {
        points.push([border, border + (i * (512 - border * 2)) / 4]);
        points.push([512 - border, border + (i * (512 - border * 2)) / 4]);
      }
    }
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        points.push([
          55 + x * 130 + (rnd() - 0.5) * 56,
          55 + y * 130 + (rnd() - 0.5) * 56,
        ]);
      }
    }

    const edges = new Map();
    for (let i = 0; i < 16; i++) {
      const p = points[i];
      const nearest = points
        .map((q, j) => ({ j, d: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 }))
        .filter((v) => v.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);
      for (const { j } of nearest) {
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        edges.set(key, [i, j]);
      }
    }
    for (let i = 16; i < points.length; i++) {
      const p = points[i];
      const nearest = points
        .map((q, j) => ({ j, d: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 }))
        .filter((v) => v.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);
      for (const { j } of nearest) {
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        edges.set(key, [i, j]);
      }
    }

    const draw = () => {
      for (const [a, b] of edges.values()) {
        const p = points[a];
        const q = points[b];
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
    };
    strokePass(draw, 13, '#3d423b');
    strokePass(draw, 5, '#727567');
    strokePass(draw, 1, 'rgba(218,208,182,0.3)');
  } else {
    const r = 64;
    const w = Math.sqrt(3) * r;
    const draw = () => {
      for (let row = -1; row < 6; row++) {
        for (let col = -1; col < 6; col++) {
          const cx = col * w + (row % 2 ? w / 2 : 0);
          const cy = row * r * 1.5;
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
      }
    };
    ctx.beginPath();
    draw();
    ctx.strokeStyle = '#41453c';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = '#797a69';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,211,184,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 256, 82, 0, Math.PI * 2);
    ctx.strokeStyle = '#3b4037';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = '#787b68';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  return canvas;
}

function canopyTexture(rnd, tint = '82,100,78') {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.filter = 'blur(5px)';
  for (let i = 0; i < 110; i++) {
    const angle = rnd() * Math.PI * 2;
    const dist = Math.pow(rnd(), 0.6) * 185;
    const x = 256 + Math.cos(angle) * dist * 1.12;
    const y = 258 + Math.sin(angle) * dist * 0.72;
    const radius = 18 + rnd() * 58;
    const alpha = 0.05 + rnd() * 0.13;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(${tint},${alpha})`);
    g.addColorStop(0.58, `rgba(${tint},${alpha * 0.76})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(256, 256, 120, 256, 256, 256);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.62, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

function dappleTexture() {
  const rnd = seededRandom(3319);
  const [canvas, ctx] = makeCanvas(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);
  ctx.filter = 'blur(3.5px)';

  ctx.strokeStyle = 'rgba(16,27,20,0.22)';
  for (let i = 0; i < 7; i++) {
    ctx.lineWidth = 1.2 + rnd() * 3;
    ctx.beginPath();
    let x = 20 + rnd() * 180;
    let y = 30 + rnd() * 470;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += 110 + rnd() * 100;
      y += (rnd() - 0.5) * 130;
      ctx.quadraticCurveTo(x - 40, y - 50 + rnd() * 60, x, y);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 500; i++) {
    const x = 30 + rnd() * 970;
    const y = 20 + rnd() * 480;
    const rx = 8 + rnd() * 37;
    const ry = 2.5 + rnd() * 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(17,28,20,${0.055 + rnd() * 0.11})`;
    ctx.fill();
    ctx.restore();
  }
  ctx.filter = 'none';
  return canvas;
}

function smokeTexture(rnd) {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.filter = 'blur(9px)';
  for (let i = 0; i < 34; i++) {
    const angle = rnd() * Math.PI * 2;
    const r = Math.pow(rnd(), 0.7) * 82;
    const x = 128 + Math.cos(angle) * r;
    const y = 128 + Math.sin(angle) * r * 0.54;
    const radius = 24 + rnd() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(255,255,255,${0.035 + rnd() * 0.075})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(128, 128, 46, 128, 128, 128);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.6, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

function glowTexture() {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,247,217,1)');
  g.addColorStop(0.18, 'rgba(255,225,166,0.7)');
  g.addColorStop(0.5, 'rgba(255,195,118,0.18)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

function contactShadowTexture() {
  const [canvas, ctx] = makeCanvas(256, 128);
  const g = ctx.createRadialGradient(128, 64, 0, 128, 64, 128);
  g.addColorStop(0, 'rgba(12,18,14,0.64)');
  g.addColorStop(0.4, 'rgba(12,18,14,0.39)');
  g.addColorStop(1, 'rgba(12,18,14,0)');
  ctx.fillStyle = g;
  ctx.save();
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return canvas;
}

function bambooShadowTexture() {
  const rnd = seededRandom(9081);
  const [canvas, ctx] = makeCanvas(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);
  ctx.filter = 'blur(6px)';
  for (let i = 0; i < 6; i++) {
    const x = 130 + i * 145 + rnd() * 30;
    ctx.strokeStyle = 'rgba(8,17,12,0.15)';
    ctx.lineWidth = 2 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.bezierCurveTo(x - 40, 350, x + 62, 230, x + 22, 80);
    ctx.stroke();
    for (let j = 0; j < 46; j++) {
      const t = rnd();
      const y = 512 - t * 430;
      const bx = x + Math.sin(t * 9 + i) * 24;
      ctx.save();
      ctx.translate(bx, y);
      ctx.rotate((rnd() - 0.5) * 1.8);
      ctx.beginPath();
      ctx.ellipse(20 + rnd() * 18, 0, 26 + rnd() * 22, 4 + rnd() * 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(9,18,12,${0.08 + rnd() * 0.14})`;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.filter = 'none';
  return canvas;
}

export function createTextures(anisotropy = 8) {
  const rnd = seededRandom(20261022);
  const stone = stoneTexture(rnd);
  const roof = roofTileTexture(rnd);

  const textures = {
    plaster: canvasTexture(plasterTexture(rnd), { repeat: [1, 1], anisotropy }),
    plasterWall: canvasTexture(plasterTexture(rnd), { repeat: [1.4, 0.85], anisotropy }),
    roof: canvasTexture(roof, { repeat: [1, 1], anisotropy }),
    roofBump: canvasTexture(roof, { srgb: false, repeat: [1, 1], anisotropy }),
    stone: canvasTexture(stone, { repeat: [1, 1], anisotropy }),
    stoneBump: canvasTexture(stone, { srgb: false, repeat: [1, 1], anisotropy }),
    darkStone: canvasTexture(stoneTexture(rnd, [98, 102, 96]), { repeat: [1.5, 1], anisotropy }),
    ground: canvasTexture(mossGroundTexture(rnd), { repeat: [4, 4], anisotropy }),
    wood: canvasTexture(woodTexture(rnd), { repeat: [1, 2], anisotropy }),
    floorWood: canvasTexture(floorWoodTexture(rnd), { repeat: [2, 2], anisotropy }),
    bambooStalk: canvasTexture(bambooStalkTexture(rnd), { repeat: [1.5, 2.4], anisotropy }),
    bambooLeaf: canvasTexture(bambooLeafTexture(rnd, ['#3f5938', '#6f8853', '#9aab70']), { repeat: [1, 1], wrap: false, anisotropy }),
    bambooLeafYoung: canvasTexture(bambooLeafTexture(rnd, ['#5a6c3e', '#8b9c58', '#b4bd7f']), { repeat: [1, 1], wrap: false, anisotropy }),
    pineNeedles: canvasTexture(pineNeedleTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    grass: canvasTexture(grassTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    petal: canvasTexture(petalTexture(), { repeat: [1, 1], wrap: false, anisotropy }),
    koi: canvasTexture(koiTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    lotusPad: canvasTexture(lotusPadTexture(rnd), { repeat: [1, 1], anisotropy }),
    canopy: canvasTexture(canopyTexture(rnd, '76,94,72'), { repeat: [1, 1], wrap: false, anisotropy }),
    canopyLight: canvasTexture(canopyTexture(rnd, '112,125,99'), { repeat: [1, 1], wrap: false, anisotropy }),
    dapple: canvasTexture(dappleTexture(), { repeat: [1, 1], wrap: false, anisotropy }),
    bambooShadow: canvasTexture(bambooShadowTexture(), { repeat: [1, 1], wrap: false, anisotropy }),
    smoke: canvasTexture(smokeTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    glow: canvasTexture(glowTexture(), { repeat: [1, 1], wrap: false, anisotropy }),
    contactShadow: canvasTexture(contactShadowTexture(), { repeat: [1, 1], wrap: false, anisotropy }),
    scroll: canvasTexture(scrollTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    bananaLeaf: canvasTexture(bananaLeafTexture(rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    iceLattice: canvasTexture(latticeTexture('ice', rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    hexLattice: canvasTexture(latticeTexture('hex', rnd), { repeat: [1, 1], wrap: false, anisotropy }),
    plaquePavilion: canvasTexture(plaqueTexture(rnd, '听雨轩'), { repeat: [1, 1], wrap: false, anisotropy }),
    plaqueGate: canvasTexture(plaqueTexture(rnd, '别有洞天'), { repeat: [1, 1], wrap: false, anisotropy }),
    plaqueInner: canvasTexture(plaqueTexture(rnd, '竹里馆'), { repeat: [1, 1], wrap: false, anisotropy }),
    plaqueStone: canvasTexture(plaqueTexture(rnd, '听雨', true), { repeat: [1, 1], wrap: false, anisotropy }),
  };

  return textures;
}
