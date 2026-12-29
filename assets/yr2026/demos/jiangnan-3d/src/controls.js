// 自由探索：第一人称步行（碰撞、上桥下桥）/ 飞行模式；鼠标指针锁定 + 键盘；移动端虚拟摇杆
import * as THREE from 'three';
import { groundHeight, isBlocked, rz, rzd, BANK } from './world.js';
import { clamp } from './util.js';

const EYE = 1.65;

export class FreeControls {
  constructor(camera, dom, ui = {}) {
    this.camera = camera;
    this.dom = dom;
    this.ui = ui;
    this.enabled = false;
    this.fly = false;
    this.yaw = 0;
    this.pitch = 0;
    this.pos = new THREE.Vector3(60, BANK + EYE, -13);
    this.vy = 0;
    this.keys = new Set();
    this.locked = false;
    this.dragging = false;
    this.touchMove = { x: 0, y: 0 };
    this.bob = 0;
    this._bind();
  }

  _bind() {
    const d = this.dom;
    document.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyF') this.toggleFly();
      if (e.code === 'Space' && !this.fly && this.onGround) this.vy = 4.2;
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    document.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    d.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      if (!this.locked && !this.lockFailed && d.requestPointerLock) {
        try {
          const r = d.requestPointerLock();
          if (r && r.catch) r.catch(() => (this.lockFailed = true));
        } catch {
          this.lockFailed = true;
        }
      }
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === d;
      this.ui.onLock && this.ui.onLock(this.locked);
    });
    document.addEventListener('pointerlockerror', () => (this.lockFailed = true));
    window.addEventListener('mouseup', () => (this.dragging = false));
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) this._look(e.movementX, e.movementY, 0.0022);
      else if (this.dragging) {
        this._look(e.clientX - this.lastX, e.clientY - this.lastY, 0.0045);
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });
    // 触屏：左侧摇杆，右侧视角
    const joy = this.ui.joystick;
    let joyId = null, lookId = null, jx = 0, jy = 0, lx = 0, ly = 0;
    d.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.clientX < window.innerWidth * 0.4 && joyId === null) {
          joyId = t.identifier;
          jx = t.clientX;
          jy = t.clientY;
          if (joy) {
            joy.style.display = 'block';
            joy.style.left = jx - 50 + 'px';
            joy.style.top = jy - 50 + 'px';
          }
        } else if (lookId === null) {
          lookId = t.identifier;
          lx = t.clientX;
          ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    d.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          const dx = clamp((t.clientX - jx) / 50, -1, 1), dy = clamp((t.clientY - jy) / 50, -1, 1);
          this.touchMove.x = dx;
          this.touchMove.y = -dy;
          if (joy) joy.firstElementChild.style.transform = `translate(${dx * 30}px, ${dy * 30}px)`;
        } else if (t.identifier === lookId) {
          this._look(t.clientX - lx, t.clientY - ly, 0.006);
          lx = t.clientX;
          ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null;
          this.touchMove.x = this.touchMove.y = 0;
          if (joy) joy.style.display = 'none';
        }
        if (t.identifier === lookId) lookId = null;
      }
    };
    d.addEventListener('touchend', end);
    d.addEventListener('touchcancel', end);
  }

  _look(dx, dy, s) {
    this.yaw -= dx * s;
    this.pitch = clamp(this.pitch - dy * s, -1.45, 1.45);
  }

  toggleFly(v) {
    this.fly = v === undefined ? !this.fly : v;
    if (!this.fly) this.vy = 0;
    this.ui.onFly && this.ui.onFly(this.fly);
  }

  enable(fromCam) {
    this.enabled = true;
    if (fromCam) {
      // 从当前相机位置接管
      const dir = new THREE.Vector3();
      fromCam.getWorldDirection(dir);
      this.yaw = Math.atan2(-dir.x, -dir.z);
      this.pitch = Math.asin(clamp(dir.y, -1, 1));
      this.pos.copy(fromCam.position);
      const c = { x: this.pos.x, z: this.pos.z - rz(this.pos.x) };
      const g = groundHeight(c.x, c.z);
      if (!this.fly && (isBlocked(c.x, c.z) || this.pos.y - g > 4)) this.toggleFly(true);
    }
  }
  disable() {
    this.enabled = false;
    this.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  teleport(x, z) {
    // x,z 为规范坐标
    let bx = x, bz = z;
    if (isBlocked(bx, bz)) {
      outer: for (let r = 1; r < 30; r += 1)
        for (let a = 0; a < 16; a++) {
          const tx = x + Math.cos((a / 16) * Math.PI * 2) * r, tz = z + Math.sin((a / 16) * Math.PI * 2) * r;
          if (!isBlocked(tx, tz)) {
            bx = tx;
            bz = tz;
            break outer;
          }
        }
    }
    this.pos.set(bx, groundHeight(bx, bz) + EYE + (this.fly ? 8 : 0), bz + rz(bx));
    this.vy = 0;
  }

  update(dt) {
    if (!this.enabled) return;
    const k = this.keys;
    let f = 0, s = 0, u = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) s += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) s -= 1;
    if (k.has('KeyQ')) this.yaw += dt * 1.6;
    if (k.has('KeyE') && !this.fly) this.yaw -= dt * 1.6;
    f += this.touchMove.y;
    s += this.touchMove.x;
    if (this.ui.touchUp && this.ui.touchUp()) u += 1;
    if (this.ui.touchDown && this.ui.touchDown()) u -= 1;
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const fwd = new THREE.Vector3(-sy, 0, -cy);
    const right = new THREE.Vector3(cy, 0, -sy);
    if (this.fly) {
      if (k.has('Space') || k.has('KeyE')) u += 1;
      if (k.has('KeyC') || k.has('ControlLeft')) u -= 1;
      const sp = run ? 40 : 13;
      const look = new THREE.Vector3(-sy * Math.cos(this.pitch), Math.sin(this.pitch), -cy * Math.cos(this.pitch));
      this.pos.addScaledVector(look, f * sp * dt).addScaledVector(right, s * sp * dt);
      this.pos.y += u * sp * dt;
      const c = { x: this.pos.x, z: this.pos.z - rz(this.pos.x) };
      const g = Math.max(groundHeight(c.x, c.z), 0);
      this.pos.y = clamp(this.pos.y, g + 0.8, 420);
      this.pos.x = clamp(this.pos.x, -900, 900);
      this.pos.z = clamp(this.pos.z, -900, 900);
    } else {
      const len = Math.hypot(f, s);
      if (len > 1) {
        f /= len;
        s /= len;
      }
      const sp = run ? 7.5 : 3.4;
      const mv = new THREE.Vector3().addScaledVector(fwd, f * sp * dt).addScaledVector(right, s * sp * dt);
      const footY = this.pos.y - EYE;
      const tryMove = (dx, dz) => {
        const nx = this.pos.x + dx, nz = this.pos.z + dz;
        const c = { x: nx, z: nz - rz(nx) };
        if (isBlocked(c.x, c.z, 0.3, footY + 0.5)) return false;
        const g = groundHeight(c.x, c.z);
        if (g - footY > 0.75) return false;
        this.pos.x = nx;
        this.pos.z = nz;
        return true;
      };
      if (mv.lengthSq() > 0) {
        if (!tryMove(mv.x, mv.z)) {
          if (!tryMove(mv.x, 0)) tryMove(0, mv.z);
        }
        this.bob += dt * (run ? 13 : 8.5);
      }
      const c = { x: this.pos.x, z: this.pos.z - rz(this.pos.x) };
      const g = groundHeight(c.x, c.z);
      this.vy -= 12 * dt;
      let fy = footY + this.vy * dt;
      if (fy <= g) {
        // 台阶平滑
        fy = footY < g ? Math.min(g, footY + dt * 6) : g;
        if (footY < g - 0.8) fy = g;
        this.vy = 0;
        this.onGround = true;
      } else this.onGround = fy - g < 0.05;
      this.pos.y = fy + EYE;
    }
    const bobY = !this.fly && this.onGround && (f || s) ? Math.sin(this.bob) * 0.035 : 0;
    this.camera.position.set(this.pos.x, this.pos.y + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}

export { rzd };
