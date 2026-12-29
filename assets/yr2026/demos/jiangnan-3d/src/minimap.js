// 小地图：河道、街巷、屋舍、桥梁与地标；显示当前位置与朝向，点击可传送
import { rz, colliders, bridges, landmarks, HW, CANAL, BOUNDS } from './world.js';

export class Minimap {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.x0 = BOUNDS.x0 - 10;
    this.x1 = BOUNDS.x1 + 10;
    this.sx = this.W / (this.x1 - this.x0);
    this.zc = 0;
    this.bg = document.createElement('canvas');
    this.bg.width = this.W;
    this.bg.height = this.H;
    this.path = null;
    this.onClick = null;
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * this.W;
      const py = ((e.clientY - r.top) / r.height) * this.H;
      const X = px / this.sx + this.x0;
      const Zw = (py - this.H / 2) / this.sx;
      this.onClick && this.onClick(X, Zw - rz(X));
    });
  }
  P(x, zw) {
    return [(x - this.x0) * this.sx, this.H / 2 + zw * this.sx];
  }
  drawBase() {
    const g = this.bg.getContext('2d');
    g.fillStyle = '#e9e1cc';
    g.fillRect(0, 0, this.W, this.H);
    // 河道
    g.fillStyle = '#8fb0ad';
    g.beginPath();
    for (let x = this.x0; x <= this.x1; x += 4) g.lineTo(...this.P(x, rz(x) - HW));
    for (let x = this.x1; x >= this.x0; x -= 4) g.lineTo(...this.P(x, rz(x) + HW));
    g.fill();
    g.beginPath();
    const cx0 = CANAL.x - CANAL.hw, cx1 = CANAL.x + CANAL.hw;
    g.moveTo(...this.P(cx0, rz(cx0) + HW));
    g.lineTo(...this.P(cx0, rz(cx0) + CANAL.z1));
    g.lineTo(...this.P(cx1, rz(cx1) + CANAL.z1));
    g.lineTo(...this.P(cx1, rz(cx1) + HW));
    g.fill();
    // 屋舍
    g.fillStyle = 'rgba(70,60,50,0.75)';
    for (const c of colliders) {
      const a = this.P(c.x0, c.z0 + rz(c.x0)), b = this.P(c.x1, c.z1 + rz(c.x1));
      g.fillRect(a[0], a[1], Math.max(1, b[0] - a[0]), Math.max(1, b[1] - a[1]));
    }
    // 桥
    g.fillStyle = '#a0402e';
    for (const b of bridges) {
      const a = this.P(b.x0, b.z0 + rz(b.x0)), c = this.P(b.x1, b.z1 + rz(b.x1));
      g.fillRect(a[0] - 1, a[1], c[0] - a[0] + 2, c[1] - a[1]);
    }
    g.font = '11px "KaiTi","STKaiti",serif';
    g.textAlign = 'center';
    for (const l of landmarks) {
      const [x, y] = this.P(l.x, l.z + rz(l.x));
      if (y < 4 || y > this.H - 2) continue;
      g.fillStyle = 'rgba(255,250,235,0.8)';
      const w = g.measureText(l.name).width + 6;
      g.fillRect(x - w / 2, y - 16, w, 13);
      g.fillStyle = '#5a2418';
      g.fillText(l.name, x, y - 6);
    }
  }
  draw(cam, yaw, mode) {
    const g = this.ctx;
    g.drawImage(this.bg, 0, 0);
    if (this.path && mode === 'tour') {
      g.strokeStyle = 'rgba(160,50,30,0.45)';
      g.setLineDash([3, 3]);
      g.beginPath();
      for (const p of this.path) g.lineTo(...this.P(p.x, p.z));
      g.stroke();
      g.setLineDash([]);
    }
    const [x, y] = this.P(cam.x, cam.z);
    g.save();
    g.translate(x, y);
    g.rotate(-yaw);
    g.fillStyle = 'rgba(190,40,30,0.25)';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 22, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    g.fill();
    g.fillStyle = '#b8281c';
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(4, 4);
    g.lineTo(-4, 4);
    g.fill();
    g.restore();
  }
}
