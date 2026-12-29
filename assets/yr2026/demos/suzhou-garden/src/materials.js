import * as THREE from 'three';

function repeatOf(texture, x, y) {
  const t = texture.clone();
  t.needsUpdate = true;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

export function createMaterials(tex) {
  const wallMap = repeatOf(tex.plasterWall, 0.1, 0.1);
  const groundMap = repeatOf(tex.ground, 0.16, 0.16);
  const roofMap = repeatOf(tex.roof, 3.2, 2.1);
  const roofBump = repeatOf(tex.roofBump, 3.2, 2.1);
  const paverMap = repeatOf(tex.stone, 1, 1);

  const M = {};

  M.wall = new THREE.MeshStandardMaterial({
    color: 0xf1ede3,
    map: wallMap,
    bumpMap: wallMap,
    bumpScale: 0.012,
    roughness: 0.97,
    metalness: 0,
  });

  M.wallInner = new THREE.MeshStandardMaterial({
    color: 0xd9d5c8,
    map: repeatOf(tex.plaster, 0.12, 0.12),
    roughness: 1,
  });

  M.plinth = new THREE.MeshStandardMaterial({
    color: 0x777a70,
    map: repeatOf(tex.stone, 2, 0.5),
    bumpMap: repeatOf(tex.stoneBump, 2, 0.5),
    bumpScale: 0.035,
    roughness: 0.94,
  });

  M.roof = new THREE.MeshStandardMaterial({
    color: 0xa7aaab,
    map: roofMap,
    bumpMap: roofBump,
    bumpScale: 0.028,
    roughness: 0.74,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  M.roofDark = new THREE.MeshStandardMaterial({
    color: 0x5e6261,
    map: repeatOf(tex.roof, 1.5, 1.5),
    roughness: 0.7,
    metalness: 0.12,
  });

  M.ridge = new THREE.MeshStandardMaterial({
    color: 0x474d4c,
    roughness: 0.66,
    metalness: 0.12,
  });

  M.stone = new THREE.MeshStandardMaterial({
    color: 0xd3d2c7,
    map: paverMap,
    bumpMap: repeatOf(tex.stoneBump, 1, 1),
    bumpScale: 0.025,
    roughness: 0.88,
  });

  M.darkStone = new THREE.MeshStandardMaterial({
    color: 0x9fa19a,
    map: repeatOf(tex.darkStone, 1, 1),
    bumpMap: repeatOf(tex.stoneBump, 1, 1),
    bumpScale: 0.04,
    roughness: 0.82,
  });

  M.rock = new THREE.MeshStandardMaterial({
    color: 0x969b91,
    map: repeatOf(tex.darkStone, 1.4, 2.1),
    bumpMap: repeatOf(tex.stoneBump, 1.4, 2.1),
    bumpScale: 0.09,
    roughness: 0.91,
    flatShading: false,
  });

  M.paving = new THREE.MeshStandardMaterial({
    color: 0xc8c6b9,
    map: repeatOf(tex.stone, 1, 1),
    roughness: 0.9,
  });

  M.ground = new THREE.MeshStandardMaterial({
    color: 0xd4d0bd,
    map: groundMap,
    bumpMap: groundMap,
    bumpScale: 0.015,
    roughness: 1,
  });

  M.wood = new THREE.MeshStandardMaterial({
    color: 0x8c6f55,
    map: tex.wood,
    roughness: 0.76,
  });

  M.woodDark = new THREE.MeshStandardMaterial({
    color: 0x6b5542,
    map: repeatOf(tex.wood, 1, 1.6),
    roughness: 0.82,
  });

  M.floorWood = new THREE.MeshStandardMaterial({
    color: 0xb0977d,
    map: repeatOf(tex.floorWood, 1, 1),
    roughness: 0.8,
  });

  M.bamboo = new THREE.MeshStandardMaterial({
    color: 0x97a477,
    map: repeatOf(tex.bambooStalk, 1, 1),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  M.bambooLeaf = new THREE.MeshStandardMaterial({
    color: 0xd9dfc4,
    map: tex.bambooLeaf,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0,
    emissive: 0x1b2815,
    emissiveIntensity: 0.16,
  });

  M.bambooLeafYoung = M.bambooLeaf.clone();
  M.bambooLeafYoung.map = tex.bambooLeafYoung;
  M.bambooLeafYoung.color.set(0xe4e5c6);

  M.pineNeedles = new THREE.MeshStandardMaterial({
    color: 0xb9c2a8,
    map: tex.pineNeedles,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });

  M.pineBark = new THREE.MeshStandardMaterial({
    color: 0x75685a,
    map: repeatOf(tex.wood, 1.8, 1),
    roughness: 0.98,
  });

  M.grass = new THREE.MeshStandardMaterial({
    color: 0xc1c9a1,
    map: tex.grass,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });

  M.lattice = new THREE.MeshStandardMaterial({
    color: 0xe2ddce,
    map: tex.iceLattice,
    alphaTest: 0.24,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });

  M.latticeHex = M.lattice.clone();
  M.latticeHex.map = tex.hexLattice;

  M.windowDark = new THREE.MeshStandardMaterial({
    color: 0x18231d,
    roughness: 0.55,
    metalness: 0,
    emissive: 0x171a11,
    emissiveIntensity: 0.3,
  });

  M.windowWarm = new THREE.MeshStandardMaterial({
    color: 0x3b2e22,
    roughness: 0.6,
    emissive: 0xffb35e,
    emissiveIntensity: 0,
  });

  M.latticeDark = new THREE.MeshStandardMaterial({
    color: 0x4c4f43,
    roughness: 0.82,
  });

  M.dapple = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.dapple,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  M.bambooShadow = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.bambooShadow,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  M.canopy = new THREE.MeshBasicMaterial({
    color: 0xbcc6b1,
    map: tex.canopy,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });

  M.canopyLight = M.canopy.clone();
  M.canopyLight.map = tex.canopyLight;
  M.canopyLight.color.set(0xd3d5b9);

  M.contactShadow = new THREE.MeshBasicMaterial({
    color: 0x1b241d,
    map: tex.contactShadow,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  M.lantern = new THREE.MeshStandardMaterial({
    color: 0xe7d0a6,
    roughness: 0.72,
    emissive: 0xffb35e,
    emissiveIntensity: 0.1,
    side: THREE.DoubleSide,
  });

  M.lanternDark = new THREE.MeshStandardMaterial({
    color: 0x5a3f2d,
    roughness: 0.72,
  });

  M.tassel = new THREE.MeshStandardMaterial({
    color: 0x8f3d32,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  M.plaque = new THREE.MeshStandardMaterial({
    color: 0xd9c69e,
    map: tex.plaquePavilion,
    roughness: 0.55,
    metalness: 0.05,
  });

  M.plaqueGate = M.plaque.clone();
  M.plaqueGate.map = tex.plaqueGate;

  M.plaqueInner = M.plaque.clone();
  M.plaqueInner.map = tex.plaqueInner;

  M.scroll = new THREE.MeshStandardMaterial({
    color: 0xf2ead8,
    map: tex.scroll,
    roughness: 0.93,
    side: THREE.DoubleSide,
  });

  M.bananaLeaf = new THREE.MeshStandardMaterial({
    color: 0xdae1ba,
    map: tex.bananaLeaf,
    roughness: 0.68,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  M.bananaStem = new THREE.MeshStandardMaterial({
    color: 0x8a9663,
    roughness: 0.84,
  });

  M.porcelain = new THREE.MeshStandardMaterial({
    color: 0xe9e3d1,
    roughness: 0.28,
    metalness: 0.04,
  });

  M.celadon = new THREE.MeshStandardMaterial({
    color: 0x93a68d,
    roughness: 0.3,
    metalness: 0.05,
  });

  M.cushion = new THREE.MeshStandardMaterial({
    color: 0x7d4235,
    roughness: 0.96,
  });

  M.basinWater = new THREE.MeshStandardMaterial({
    color: 0x36534b,
    roughness: 0.12,
    metalness: 0.14,
  });

  M.plaqueStone = new THREE.MeshStandardMaterial({
    color: 0xb7b5a8,
    map: tex.plaqueStone,
    roughness: 0.79,
  });

  M.koi = new THREE.MeshStandardMaterial({
    color: 0xdde2d1,
    map: tex.koi,
    roughness: 0.48,
    metalness: 0.02,
    emissive: 0x3c1a0e,
    emissiveIntensity: 0.08,
  });

  M.koiTail = new THREE.MeshStandardMaterial({
    color: 0xc8876b,
    roughness: 0.6,
    transparent: true,
    opacity: 0.66,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  M.lotusPad = new THREE.MeshStandardMaterial({
    color: 0xc4ce9f,
    map: tex.lotusPad,
    roughness: 0.58,
    side: THREE.DoubleSide,
    metalness: 0,
  });

  M.lotusPetal = new THREE.MeshStandardMaterial({
    color: 0xf2e4dd,
    roughness: 0.52,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    emissive: 0x3c2521,
    emissiveIntensity: 0.06,
  });

  M.lotusPetalDeep = M.lotusPetal.clone();
  M.lotusPetalDeep.color.set(0xe6b8ad);

  M.lotusPod = new THREE.MeshStandardMaterial({
    color: 0xc3ac64,
    roughness: 0.75,
  });

  M.petal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.petal,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });

  M.pot = new THREE.MeshStandardMaterial({
    color: 0x67574b,
    roughness: 0.62,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  M.moss = new THREE.MeshStandardMaterial({
    color: 0x5f6e46,
    roughness: 1,
  });

  M.darkMetal = new THREE.MeshStandardMaterial({
    color: 0x3f413a,
    roughness: 0.54,
    metalness: 0.4,
  });

  M.glow = new THREE.SpriteMaterial({
    map: tex.glow,
    color: 0xffd39a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  M.mist = new THREE.SpriteMaterial({
    map: tex.smoke,
    color: 0xdde0d2,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    fog: true,
  });

  M.ink = new THREE.MeshBasicMaterial({
    color: 0x101a13,
  });

  return M;
}
