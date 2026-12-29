// 星环大厅: 8 座传送门环绕, 中央是回小岛的传送门和徽章展台
import * as THREE from 'three';
import { makeKit, baseLevel, V3 } from './kit.js';

export default function hub(api) {
  const O = new V3(2000, 0, 0);
  const L = baseLevel({
    id: 'hub', title: '星环大厅', short: '星环', color: '#ffd27a', origin: O, killY: -15,
    env: { top: '#0d0b2e', hor: '#4b2f7a', bot: '#120d33', fog: ['#22184a', 40, 120], hemi: ['#b8c2ff', '#3a2a5a', 1.1], sun: ['#ffffff', 1.8], exp: 1.05, stars: 1 },
    start: O.clone().add(new V3(0, 0.05, 3.6)), startFacing: 0, camPitch: 0.38, camDist: 9,
    fallText: '掉出了星环……',
  });
  const portals = [];
  const gems = [];
  let exitDisc;

  L.build = () => {
    const k = makeKit(api, L);
    k.cyl(0, -1.6, 0, 14, 1.6, '#e9e2f7', { seg: 48 });
    k.cyl(0, -0.02, 0, 12.2, 0.04, '#d8cdf0', { seg: 48, col: false });
    k.cyl(0, -0.01, 0, 4.2, 0.04, '#c4b3ec', { seg: 40, col: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(14, 0.12, 8, 96), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
    ring.rotation.x = Math.PI / 2; ring.position.copy(k.V(0, 0, 0)); L.group.add(ring);
    // 底部的悬浮岩块
    k.clone('AstroPlat', 0, -1.6, 0, 6.5);
    // 8 座模型传送门
    api.levelList().forEach((lv, i) => {
      const a = Math.PI / 2 + (i + 0.5) / 8 * Math.PI * 2;
      const px = Math.cos(a) * 10.5, pz = Math.sin(a) * 10.5;
      const ry = Math.atan2(-px, -pz);
      const arch = k.clone('PortalArch', px, 0, pz);
      arch.rotation.y = ry;
      const disc = api.makePortalDisc(lv.color); arch.add(disc);
      const rx = Math.cos(ry), rz = -Math.sin(ry);
      for (const s of [-1, 1]) L.cols.push({ type: 'circle', tag: 'solid', x: O.x + px + rx * 1.55 * s, z: O.z + pz + rz * 1.55 * s, r: 0.3, bottom: -2, top: 3.5 });
      const label = k.sprite(lv.short, px, 4.4, pz, { scale: 0.9, bg: 'rgba(20,16,40,0.85)', fg: lv.color });
      const sub = k.sprite(lv.sub, px, 3.75, pz, { scale: 0.55, bg: 'rgba(250,246,239,0.85)', fg: '#2b2622' });
      const badge = k.sprite('🏅', px, 5.25, pz, { scale: 0.8, bg: 'rgba(0,0,0,0)' }); badge.visible = false;
      const glow = k.light(lv.color, 2.5, 6, px * 0.9, 1.6, pz * 0.9);
      portals.push({ lv, pos: k.V(px, 0, pz), dirIn: new V3(-px, 0, -pz).normalize(), badge, label, sub, glow });
    });
    // 中央: 回小岛的传送门
    const arch = k.clone('PortalArch', 0, 0, 0); arch.rotation.y = Math.PI / 2;
    exitDisc = api.makePortalDisc('#ff9d4d'); arch.add(exitDisc);
    for (const s of [-1, 1]) L.cols.push({ type: 'circle', tag: 'solid', x: O.x, z: O.z + 1.55 * s, r: 0.3, bottom: -2, top: 3.5 });
    k.sprite('回到小岛', 0, 4.3, 0, { scale: 0.75, bg: 'rgba(217,119,87,0.9)' });
    // 徽章展台
    api.levelList().forEach((lv, i) => {
      const a = Math.PI / 2 + (i + 0.5) / 8 * Math.PI * 2;
      const x = Math.cos(a) * 3.2, z = Math.sin(a) * 3.2;
      k.cyl(x, 0, z, 0.22, 0.7, '#b9add6', { seg: 10, colR: 0.2 });
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshStandardMaterial({ color: '#555', roughness: 0.3, flatShading: true }));
      g.position.copy(k.V(x, 1.05, z)); L.group.add(g);
      gems.push({ lv, mesh: g });
    });
    // 远处装饰: 星星、行星、漂浮岩块
    k.starfield(500, 160, '#ffffff', 0.7);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 16), new THREE.MeshStandardMaterial({ color: '#7a5cff', emissive: '#2a1a6a', emissiveIntensity: 0.6, roughness: 0.8, fog: false }));
    planet.position.copy(k.V(-60, 25, -90)); L.group.add(planet);
    const pring = new THREE.Mesh(new THREE.RingGeometry(24, 32, 64), new THREE.MeshBasicMaterial({ color: '#d6c8ff', side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false }));
    pring.position.copy(planet.position); pring.rotation.set(1.2, 0.3, 0); L.group.add(pring);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, r = 22 + (i % 3) * 6;
      const m = k.clone('AstroPlat', Math.cos(a) * r, -4 + (i % 4) * 3, Math.sin(a) * r, 1 + (i % 3) * 0.6);
      m.userData.spin = 0.1 + Math.random() * 0.2; m.userData.bob = Math.random() * 6;
      L.deco = (L.deco || []).concat(m);
    }
    k.sprite('✦ 走进传送门挑战 AI 模型关卡 ✦', 0, 0.9, 6.5, { scale: 0.6, bg: 'rgba(20,16,40,0.7)' });
  };

  L.enter = (opts = {}) => {
    api.S.hubSeen = true;
    portals.forEach((p) => { p.badge.visible = !!api.S.badges[p.lv.id]; });
    gems.forEach((g) => {
      const won = !!api.S.badges[g.lv.id];
      g.mesh.material.color.set(won ? g.lv.color : '#555'); g.mesh.material.emissive = new THREE.Color(won ? g.lv.color : '#000'); g.mesh.material.emissiveIntensity = won ? 1.2 : 0;
    });
    if (opts.returnFrom) {
      const p = portals.find((q) => q.lv.id === opts.returnFrom);
      if (p) {
        api.player.pos.copy(p.pos).addScaledVector(p.dirIn, 2.6).setY(O.y + 0.05);
        api.player.facing = Math.atan2(p.dirIn.x, p.dirIn.z);
        api.camCtl.yaw = api.player.facing + Math.PI;
      }
    }
    api.setHud(hubText());
  };
  const hubText = () => `走进任意传送门开始挑战　已获得徽章 <b>${Object.keys(api.S.badges).length}/8</b>`;
  let near = null;

  L.update = (dt, t) => {
    const p = api.player.pos;
    (L.deco || []).forEach((m) => { m.rotation.y += dt * m.userData.spin; m.position.y += Math.sin(t + m.userData.bob) * 0.004; });
    gems.forEach((g, i) => { g.mesh.rotation.y = t * 1.5 + i; g.mesh.position.y = O.y + 1.05 + Math.sin(t * 2 + i) * 0.06; });
    let nn = null;
    for (const q of portals) {
      const d = Math.hypot(p.x - q.pos.x, p.z - q.pos.z);
      q.glow.intensity = 2.5 + Math.sin(t * 3 + q.pos.x) * 0.8;
      if (d < 4.5) nn = q;
      if (d < 0.9 && !api.S.locked) { api.enterLevel(q.lv.id); return; }
    }
    if (nn !== near) {
      near = nn;
      api.setHud(near ? `<b style="color:${near.lv.hudColor || near.lv.color}">${near.lv.title}</b><br>${near.lv.desc}<br><small>共 ${near.lv.chapters?.length || 1} 章${api.S.badges[near.lv.id] ? '　🏅 已通关' : (api.S.chProg[near.lv.id] ? `　进度：第 ${api.S.chProg[near.lv.id] + 1} 章` : '')}</small>` : hubText());
    }
    if (Math.hypot(p.x - O.x, p.z - O.z) < 0.8 && !api.S.locked) api.goIsland();
  };
  L.exit = () => { near = null; };
  L.radar = () => portals.map((q) => ({ x: q.pos.x, z: q.pos.z, c: q.lv.color, shape: 'ring', r: 4.5 })).concat([{ x: O.x, z: O.z, c: '#ff9d4d', shape: 'ring', r: 4.5 }]);
  L.radarRange = 16;
  L.hudSet = true;
  return L;
}
