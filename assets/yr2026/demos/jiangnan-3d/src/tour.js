// 自动探索：画卷巡游（电影式镜头路径 + 诗句字幕）、乘舟游河、随人漫步
import * as THREE from 'three';
import { rz, rzd, groundHeight, BANK } from './world.js';
import { clamp, lerp } from './util.js';

// 规范坐标关键帧：[x, y, z] 机位, [x, y, z] 注视点, 速度(米/秒), 字幕
const KEYS = [
  { p: [340, 95, 150], t: [150, 0, 0], v: 16, cap: ['江南春', '千里莺啼绿映红，水村山郭酒旗风。', '杜牧《江南春》'] },
  { p: [290, 30, 80], t: [240, 2, 20], v: 12 },
  { p: [262, 10, 36], t: [262, 3, 10], v: 6, cap: ['村居', '儿童散学归来早，忙趁东风放纸鸢。', '高鼎《村居》'] },
  { p: [232, 6, 16], t: [200, 3, -24], v: 6 },
  { p: [205, 3.2, 2], t: [160, 3, 0], v: 5, cap: ['泊船', '春风又绿江南岸，明月何时照我还。', '王安石《泊船瓜洲》'] },
  { p: [160, 3.6, -2], t: [120, 3.5, -6], v: 5, cap: ['漕运码头', '舳舻相衔，千帆竞渡，四方货殖辐辏于此。', ''] },
  { p: [126, 2.4, 0.5], t: [95, 5, 0], v: 4 },
  { p: [104, 2.3, 0], t: [80, 3.5, 0], v: 3.2, cap: ['虹桥', '其桥无柱，皆以巨木虚架，饰以丹雘，宛如飞虹。', '孟元老《东京梦华录》'] },
  { p: [86, 2.6, 0], t: [70, 3, 3], v: 3.2 },
  { p: [86.5, 4.2, 4], t: [95, 6.5, 12], v: 3 },
  { p: [89.5, 5.2, 16], t: [95, 7, 6], v: 2.2 },
  { p: [95, 7.9, 7], t: [95, 7.6, -6], v: 2, cap: ['桥上', '车马喧阗，行人如织；摊贩倚栏，叫卖不绝。', ''] },
  { p: [95, 7.3, -9], t: [95, 5, -20], v: 2 },
  { p: [95, 5.0, -16.5], t: [85, 3.4, -13], v: 2.2 },
  { p: [82, 3.25, -12.8], t: [55, 3.2, -13], v: 2.6, cap: ['临河街', '君到姑苏见，人家尽枕河。古宫闲地少，水港小桥多。', '杜荀鹤《送人游吴》'] },
  { p: [40, 3.25, -12.7], t: [20, 3.5, -17], v: 2.6 },
  { p: [16, 3.3, -12.7], t: [-10, 3.2, -13], v: 2.6 },
  { p: [-12, 3.3, -12.8], t: [-30, 5, -18], v: 2.4 },
  { p: [-25, 3.3, -13.2], t: [-30, 6, -16], v: 2 },
  { p: [-29, 3.7, -20], t: [-30, 8.5, -6], v: 2 },
  { p: [-30, 9.2, -3], t: [-30, 8.5, 12], v: 2, cap: ['石拱桥', '小桥流水人家，古道西风瘦马。', '马致远《天净沙·秋思》'] },
  { p: [-30, 6, 15], t: [-38, 3.5, 24], v: 2 },
  { p: [-36, 3.3, 23.5], t: [-60, 3.5, 24], v: 2.5, cap: ['长街', '夜市卖菱藕，春船载绮罗。', '杜荀鹤《送人游吴》'] },
  { p: [-60, 4.9, 24], t: [-80, 3.3, 24], v: 2.4 },
  { p: [-95, 3.3, 24.5], t: [-125, 3.3, 24], v: 2.8 },
  { p: [-106, 7, 24], t: [-125, 8, 18], v: 3 },
  { p: [-112, 16, 20], t: [-135, 5, 0], v: 4 },
  { p: [-116, 20, 3], t: [-135, 5, 0], v: 5, cap: ['廊桥', '水光潋滟晴方好，山色空蒙雨亦奇。', '苏轼《饮湖上初晴后雨》'] },
  { p: [-150, 16, 15], t: [-190, 11, 24], v: 5 },
  { p: [-162, 11, 24], t: [-190, 9, 24], v: 4 },
  { p: [-171, 4.5, 24.2], t: [-190, 5, 24], v: 3 },
  { p: [-178, 3.4, 24.3], t: [-200, 3.5, 24], v: 3, cap: ['城门', '城楼巍峨，商旅辐辏，驼铃声声入东门。', ''] },
  { p: [-205, 3.4, 24], t: [-240, 4, 24], v: 3 },
  { p: [-230, 3.5, 24.3], t: [-275, 7, 24], v: 3 },
  { p: [-250, 4.2, 24.4], t: [-275, 9, 24], v: 3, cap: ['鼓楼', '晨钟暮鼓，十里长街市井连。', ''] },
  { p: [-257, 12, 24.4], t: [-275, 14, 24], v: 3 },
  { p: [-252, 30, 40], t: [-180, 4, 10], v: 8 },
  { p: [-240, 45, 72], t: [-150, 0, 0], v: 12 },
  { p: [-110, 130, 190], t: [0, 0, 0], v: 18, cap: ['忆江南', '江南好，风景旧曾谙。日出江花红胜火，春来江水绿如蓝。', '白居易《忆江南》'] },
  { p: [10, 80, -130], t: [-40, 55, -300], v: 16, cap: ['远山塔影', '南朝四百八十寺，多少楼台烟雨中。', '杜牧《江南春》'] },
  { p: [200, 110, -60], t: [100, 0, 0], v: 18 },
];

export class AutoTour {
  constructor(camera) {
    this.camera = camera;
    const toW = (a) => new THREE.Vector3(a[0], a[1], a[2] + rz(a[0]));
    this.posCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => toW(k.p)), true, 'centripetal', 0.5);
    this.tgtCurve = new THREE.CatmullRomCurve3(KEYS.map((k) => toW(k.t)), true, 'centripetal', 0.5);
    this.posCurve.arcLengthDivisions = 4000;
    this.length = this.posCurve.getLength();
    this.s = 0;
    this.speedMul = 1;
    this.paused = false;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.lastCap = -1;
    this.onCaption = null;
    this.n = KEYS.length;
    this.tgt = new THREE.Vector3();
    this.smoothT = null;
  }
  // 当前在第几段
  indexAt(u) {
    const t = this.posCurve.getUtoTmapping(u);
    return { t, i: Math.floor(t * this.n) % this.n, f: (t * this.n) % 1 };
  }
  update(dt) {
    const u = (this.s / this.length) % 1;
    const { t, i, f } = this.indexAt(u);
    const v = lerp(KEYS[i].v, KEYS[(i + 1) % this.n].v, f * f * (3 - 2 * f));
    if (!this.paused) this.s = (this.s + v * this.speedMul * dt) % this.length;
    const p = this.posCurve.getPoint(t);
    const tg = this.tgtCurve.getPoint(t);
    if (!this.smoothT) this.smoothT = tg.clone();
    this.smoothT.lerp(tg, Math.min(1, dt * 2.5));
    this.camera.position.copy(p);
    this.camera.lookAt(this.smoothT);
    // 鼠标拖动的额外视角，逐渐回正
    if (this.lookYaw || this.lookPitch) {
      this.camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), this.lookYaw);
      this.camera.rotateX(this.lookPitch);
      if (!this.dragging) {
        this.lookYaw *= Math.max(0, 1 - dt * 0.6);
        this.lookPitch *= Math.max(0, 1 - dt * 0.6);
      }
    }
    if (KEYS[i].cap && this.lastCap !== i) {
      this.lastCap = i;
      this.onCaption && this.onCaption(KEYS[i].cap);
    } else if (!KEYS[i].cap && this.lastCap !== i && f > 0.6) {
      this.lastCap = i;
    }
    this.progress = u;
  }
  jumpTo(u) {
    this.s = u * this.length;
    this.smoothT = null;
    this.lastCap = -1;
  }
  path() {
    return this.posCurve.getSpacedPoints(300);
  }
}

// 乘舟游河
export class BoatRide {
  constructor(camera, fleet) {
    this.camera = camera;
    this.fleet = fleet;
    this.boat = null;
    this.lookYaw = 0;
    this.lookPitch = -0.05;
    this.yawS = null;
  }
  start() {
    this.boat = this.fleet.pickRideBoat();
    this.yawS = null;
  }
  update(dt, t) {
    const b = this.boat;
    if (!b) return;
    const dir = b.dir;
    const x = b.x + dir * 1.8;
    const wz = b.z + rz(x) - dir * 0.0;
    const bob = Math.sin(t * 1.2 + b.phase) * 0.04;
    this.camera.position.set(x, 1.55 + bob, wz);
    const heading = Math.atan2(-dir, -rzd(b.x) * dir);
    if (this.yawS === null) this.yawS = heading;
    let d = heading - this.yawS;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yawS += d * Math.min(1, dt * 1.5);
    this.camera.rotation.set(this.lookPitch + Math.sin(t * 0.9 + b.phase) * 0.008, this.yawS + this.lookYaw, Math.sin(t * 1.1 + b.phase) * 0.01, 'YXZ');
  }
}

// 随人漫步：跟随一位行人的视角
export class FollowWalker {
  constructor(camera, crowd) {
    this.camera = camera;
    this.crowd = crowd;
    this.p = null;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.yawS = null;
    this.pos = new THREE.Vector3();
  }
  start() {
    const walkers = this.crowd.people.filter((p) => p.kind === 'walk' && !p.load);
    // 优先挑选在主街或临河街的
    const good = walkers.filter((p) => Math.abs(p.z - 24) < 4 || Math.abs(p.z + 13) < 3);
    const list = good.length ? good : walkers;
    this.p = list[Math.floor(Math.random() * list.length)];
    this.p.pause = 0;
    this.yawS = null;
    this.pos.set(this.p.x, this.p.y + 1.62, this.p.z + rz(this.p.x));
  }
  update(dt) {
    const p = this.p;
    if (!p) return;
    p.pause = 0;
    const target = new THREE.Vector3(p.x, p.y + 1.62 * p.scale, p.z + rz(p.x));
    this.pos.lerp(target, Math.min(1, dt * 5));
    this.camera.position.copy(this.pos);
    if (this.yawS === null) this.yawS = p.yaw + Math.PI;
    let d = p.yaw + Math.PI - this.yawS;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yawS += d * Math.min(1, dt * 1.8);
    this.camera.rotation.set(this.lookPitch - 0.04, this.yawS + this.lookYaw, 0, 'YXZ');
  }
}

export { clamp, groundHeight, BANK };
