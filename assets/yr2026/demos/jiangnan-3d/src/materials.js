// 材质注册表：键名 -> { material, world(是否使用世界坐标投影 UV), scale(每次重复的米数) }
import * as THREE from 'three';

export function createMaterials(tex) {
  const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors: true, ...o });
  const n = (s) => new THREE.Vector2(s, s);
  const R = {
    plaster: { material: std({ map: tex.plaster.map, normalMap: tex.plaster.normal, normalScale: n(0.35), roughness: 0.95 }), world: true, scale: 4 },
    tile: { material: std({ map: tex.tile.map, normalMap: tex.tile.normal, normalScale: n(0.9), roughness: 0.72, side: THREE.DoubleSide }), world: false },
    ridge: { material: std({ roughness: 0.8, map: tex.tile.map, color: 0xb0b0b0 }), world: true, scale: 3 },
    wood: { material: std({ map: tex.wood, roughness: 0.8 }), world: true, scale: 1.6 },
    woodLight: { material: std({ map: tex.woodLight, roughness: 0.85 }), world: true, scale: 2 },
    woodRed: { material: std({ map: tex.woodRed, roughness: 0.5 }), world: true, scale: 2 },
    woodDark: { material: std({ map: tex.wood, color: 0x7a6a60, roughness: 0.85 }), world: true, scale: 1.6 },
    stone: { material: std({ map: tex.stone.map, normalMap: tex.stone.normal, normalScale: n(0.8), roughness: 0.85 }), world: true, scale: 4 },
    paving: { material: std({ map: tex.paving.map, normalMap: tex.paving.normal, normalScale: n(0.8), roughness: 0.72 }), world: true, scale: 4 },
    brick: { material: std({ map: tex.brick.map, normalMap: tex.brick.normal, normalScale: n(0.7), roughness: 0.9 }), world: true, scale: 4 },
    dirt: { material: std({ map: tex.ground, color: 0xb8a080, roughness: 1 }), world: true, scale: 6, shadow: false },
    window: { material: std({ map: tex.windows.map, emissiveMap: tex.windows.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.8 }), world: false, shadow: false },
    windowLit: { material: std({ map: tex.windows.map, emissiveMap: tex.windows.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.8 }), world: false, shadow: false },
    door: { material: std({ map: tex.doors.map, roughness: 0.8 }), world: false, shadow: false },
    doorLit: { material: std({ map: tex.doors.map, emissiveMap: tex.doors.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.8 }), world: false, shadow: false },
    interior: { material: new THREE.MeshStandardMaterial({ color: 0x3a2a20, emissive: 0xff9a50, emissiveIntensity: 0.05, roughness: 1 }), world: false, shadow: false },
    vsign: { material: std({ map: tex.vSigns, roughness: 0.45 }), world: false, shadow: false },
    hsign: { material: std({ map: tex.hSigns, roughness: 0.45 }), world: false, shadow: false },
    banner: { material: std({ map: tex.banners, side: THREE.DoubleSide, alphaTest: 0.5 }), world: false },
    rail: { material: std({ map: tex.rail, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.8 }), world: false, shadow: false },
    thatch: { material: std({ map: tex.thatch, side: THREE.DoubleSide, roughness: 1 }), world: true, scale: 3 },
    mat: { material: std({ map: tex.mat, side: THREE.DoubleSide, roughness: 0.95 }), world: true, scale: 1.5 },
    sail: { material: std({ map: tex.mat, side: THREE.DoubleSide, roughness: 0.95 }), world: false },
    straw: { material: std({ map: tex.thatch, side: THREE.DoubleSide }), world: true, scale: 1 },
    hull: { material: std({ map: tex.woodLight, side: THREE.DoubleSide, roughness: 0.8 }), world: false },
    cloth: { material: std({ side: THREE.DoubleSide, shadowSide: THREE.FrontSide, roughness: 0.95 }), world: true, scale: 1 },
    paint: { material: std({ roughness: 0.7 }), world: true, scale: 1 },
    gold: { material: std({ color: 0xd8b060, metalness: 0.65, roughness: 0.35 }), world: true, scale: 1 },
    rape: { material: std({ map: tex.rape }), world: true, scale: 5, shadow: false },
    wheat: { material: std({ map: tex.wheat }), world: true, scale: 5, shadow: false },
    paddy: { material: std({ map: tex.paddy, roughness: 0.25 }), world: true, scale: 4, shadow: false },
  };
  for (const [k, v] of Object.entries(R)) v.material.name = k;
  const ground = new THREE.MeshStandardMaterial({ map: tex.ground, vertexColors: true, roughness: 1 });
  return { R, ground };
}

// 夜间自发光与雨天湿润
export function updateMaterials(R, night, rain) {
  R.windowLit.material.emissiveIntensity = night * 1.1;
  R.doorLit.material.emissiveIntensity = night * 1.2;
  R.window.material.emissiveIntensity = night * 0.08;
  R.interior.material.emissiveIntensity = 0.04 + night * 0.6;
  R.paving.material.roughness = 0.72 - rain * 0.42;
  R.stone.material.roughness = 0.85 - rain * 0.35;
  R.tile.material.roughness = 0.72 - rain * 0.35;
  const wet = 1 - rain * 0.25;
  R.paving.material.color.setScalar(wet);
  R.stone.material.color.setScalar(wet);
}
