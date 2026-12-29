import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isInPond } from './layout.js';

const UP = new THREE.Vector3(0, 1, 0);
const FISH_LAYER = 1;

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function cylinderBetween(a, b, rBottom, rTop, segments = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, segments, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  geo.applyQuaternion(q);
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return geo;
}

function markLayer(object, layer) {
  object.traverse((child) => {
    if (child.isMesh || child.isSprite || child.isPoints) child.layers.set(layer);
  });
}

/* -------------------------------------------------------------------------- */
/*                                  Bamboo                                    */
/* -------------------------------------------------------------------------- */

function buildBambooCluster(seed, count, radius, heightRange, rnd) {
  const root = new THREE.Group();
  const stalkGeos = [];
  const leafGeos = [];
  const leafTemplate = new THREE.PlaneGeometry(0.46, 0.12);

  for (let c = 0; c < count; c++) {
    const angle = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * radius;
    const base = new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    const height = heightRange[0] + rnd() * (heightRange[1] - heightRange[0]);
    const leanAngle = rnd() * Math.PI * 2;
    const lean = 0.35 + rnd() * 0.85;
    const bend = (rnd() - 0.5) * 0.45;
    const startRadius = 0.035 + rnd() * 0.025;
    const segments = 9;
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      pts.push(
        new THREE.Vector3(
          base.x + Math.cos(leanAngle) * lean * Math.pow(t, 1.7) + Math.sin(t * 4 + c) * bend * t,
          height * t,
          base.z + Math.sin(leanAngle) * lean * Math.pow(t, 1.7) + Math.cos(t * 3.3 + c) * bend * t
        )
      );
    }

    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const r0 = startRadius * (1 - t0 * 0.55);
      const r1 = startRadius * (1 - t1 * 0.55);
      stalkGeos.push(cylinderBetween(pts[i], pts[i + 1], r0, r1, 6));
      if (i > 0) {
        const nodeGeo = cylinderBetween(pts[i], pts[i + 1].clone().lerp(pts[i], 0.92), r0 * 1.14, r0 * 1.14, 6);
        stalkGeos.push(nodeGeo);
      }
    }

    const leafStart = 0.46 + rnd() * 0.15;
    const leafCount = 18 + Math.floor(rnd() * 15);
    for (let l = 0; l < leafCount; l++) {
      const t = leafStart + rnd() * (0.98 - leafStart);
      const p = new THREE.Vector3(
        base.x + Math.cos(leanAngle) * lean * Math.pow(t, 1.7) + Math.sin(t * 4 + c) * bend * t,
        height * t,
        base.z + Math.sin(leanAngle) * lean * Math.pow(t, 1.7) + Math.cos(t * 3.3 + c) * bend * t
      );
      const leafAngle = rnd() * Math.PI * 2;
      const reach = 0.14 + rnd() * 0.65;
      const droop = -0.1 - rnd() * 0.7;
      const pos = new THREE.Vector3(
        p.x + Math.cos(leafAngle) * reach,
        p.y + (rnd() - 0.5) * 0.24 + 0.04,
        p.z + Math.sin(leafAngle) * reach
      );
      const scale = (0.7 + rnd() * 0.85) * (1.05 - t * 0.22);
      const euler = new THREE.Euler(droop, -leafAngle, (rnd() - 0.5) * 1.0, 'YXZ');
      const q = new THREE.Quaternion().setFromEuler(euler);
      const geo = leafTemplate.clone();
      geo.scale(scale, scale, scale);
      geo.applyQuaternion(q);
      geo.translate(pos.x, pos.y, pos.z);
      leafGeos.push(geo);
    }
  }

  const stalkMesh = new THREE.Mesh(mergeGeometries(stalkGeos, false), null);
  stalkMesh.material = null;
  const leafMesh = new THREE.Mesh(mergeGeometries(leafGeos, false), null);
  stalkMesh.castShadow = true;
  stalkMesh.receiveShadow = true;
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  root.add(stalkMesh, leafMesh);
  root.position.y = 0.02;
  root.userData.phase = rnd() * Math.PI * 2;
  root.userData.amp = 0.003 + rnd() * 0.006;
  return { root, stalkMesh, leafMesh };
}

export function buildBambooForest(M) {
  const rnd = seeded(77431);
  const group = new THREE.Group();
  const clusters = [];
  const defs = [
    { x: -8.75, z: -4.3, n: 12, radius: 1.25, h: [4.6, 6.4], scale: 1.1 },
    { x: -1.15, z: -5.2, n: 8, radius: 0.92, h: [4.0, 5.8], scale: 1.0 },
    { x: -8.9, z: 6.6, n: 9, radius: 1.15, h: [4.2, 6.2], scale: 1.0 },
    { x: -3.2, z: -10.75, n: 11, radius: 1.0, h: [4.4, 6.2], scale: 1.0 },
    { x: -8.7, z: -9.3, n: 8, radius: 1.12, h: [4.0, 5.8], scale: 0.96 },
    { x: 10.4, z: -9.7, n: 7, radius: 0.82, h: [3.8, 5.4], scale: 0.92 },
    { x: 1.8, z: -12.7, n: 5, radius: 0.38, h: [2.2, 3.1], scale: 0.78 },
    { x: 9.5, z: -4.4, n: 8, radius: 1.0, h: [3.9, 5.6], scale: 0.95 },
    { x: -12.2, z: 1.4, n: 6, radius: 0.9, h: [3.8, 5.2], scale: 0.9 },
  ];

  for (const def of defs) {
    const cluster = buildBambooCluster(rnd() * 10000, def.n, def.radius, def.h, rnd);
    cluster.root.position.set(def.x, 0.02, def.z);
    cluster.root.scale.setScalar(def.scale);
    cluster.stalkMesh.material = M.bamboo;
    cluster.leafMesh.material = M.bambooLeaf;
    cluster.root.userData.baseRotation = new THREE.Euler(0, 0, 0);
    clusters.push(cluster);
    group.add(cluster.root);
  }

  return { group, clusters };
}

/* -------------------------------------------------------------------------- */
/*                                Banana plant                                */
/* -------------------------------------------------------------------------- */

function makeBananaLeafGeometry(length, width, arch, droop, twist) {
  const segsL = 13;
  const segsW = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segsL; i++) {
    const t = i / segsL;
    const cx = length * t;
    const cy = arch * Math.sin(t * Math.PI * 0.92) - droop * Math.pow(t, 2.3);
    const cz = Math.sin(t * 2.4) * 0.09;
    const half = width * 0.5 * Math.sin(Math.PI * Math.pow(t, 0.72)) + 0.018;
    const angle = twist * t;
    for (let j = 0; j <= segsW; j++) {
      const v = (j / segsW) * 2 - 1;
      positions.push(
        cx,
        cy - 0.2 * width * v * v + half * v * Math.sin(angle) * 0.45,
        cz + half * v * Math.cos(angle)
      );
      uvs.push((v + 1) / 2, 1 - t);
    }
  }
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = i * (segsW + 1) + j;
      const b = a + 1;
      const c = a + segsW + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildBananaPlant(M, x, z, scale = 1, rotation = 0) {
  const rnd = seeded(Math.round((x + 20) * 733 + (z + 20) * 197 + 511));
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotation;
  root.scale.setScalar(scale);

  const stemGeos = [];
  const stemH = 1.52;
  const stem = new THREE.CylinderGeometry(0.055, 0.115, stemH, 10, 4, true);
  stem.translate(0, stemH / 2, 0);
  stemGeos.push(stem);
  for (let i = 0; i < 3; i++) {
    const sheath = new THREE.CylinderGeometry(0.1 + i * 0.016, 0.15 + i * 0.012, 0.42, 10, 1, true);
    sheath.translate((rnd() - 0.5) * 0.02, 0.22 + i * 0.14, (rnd() - 0.5) * 0.02);
    stemGeos.push(sheath);
  }
  const stemMesh = new THREE.Mesh(mergeGeometries(stemGeos, false), M.bananaStem);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  root.add(stemMesh);

  const leaves = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const young = i === count - 1;
    const length = young ? 1.15 : 1.5 + rnd() * 0.75;
    const width = young ? 0.34 : 0.5 + rnd() * 0.24;
    const arch = young ? 0.62 : 0.34 + rnd() * 0.3;
    const droop = young ? 0.24 : 0.55 + rnd() * 0.55;
    const pivot = new THREE.Group();
    pivot.position.set((rnd() - 0.5) * 0.06, stemH - 0.16 + (young ? 0.22 : rnd() * 0.1), (rnd() - 0.5) * 0.06);
    const baseYaw = (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.45;
    const baseTilt = young ? 1.1 : 0.12 + rnd() * 0.42;
    pivot.rotation.set(0, baseYaw, baseTilt);
    const leaf = new THREE.Mesh(
      makeBananaLeafGeometry(length, width, arch, droop, (rnd() - 0.5) * 0.5),
      M.bananaLeaf
    );
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    root.add(pivot);
    leaves.push({ pivot, baseYaw, baseTilt, phase: rnd() * Math.PI * 2 });
  }
  root.userData.leaves = leaves;

  const shadowMat = M.contactShadow.clone();
  shadowMat.opacity = 0.34;
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.0), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.035;
  shadowPlane.renderOrder = 2;
  root.add(shadowPlane);

  return root;
}

/* -------------------------------------------------------------------------- */
/*                                   Pine                                     */
/* -------------------------------------------------------------------------- */

export function buildPine(M, x, z, scale = 1) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.scale.setScalar(scale);
  const rnd = seeded(45812);
  const trunkGeos = [];
  const needleGeos = [];

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.18, 0.9, 0.08),
    new THREE.Vector3(-0.42, 1.9, 0.22),
    new THREE.Vector3(-0.9, 2.8, 0.05),
    new THREE.Vector3(-1.18, 3.7, -0.2),
    new THREE.Vector3(-1.28, 4.55, -0.15),
  ]);

  const segments = 11;
  for (let i = 0; i < segments; i++) {
    const a = trunkCurve.getPoint(i / segments);
    const b = trunkCurve.getPoint((i + 1) / segments);
    const r0 = 0.26 * (1 - i / segments) + 0.075;
    const r1 = 0.26 * (1 - (i + 1) / segments) + 0.07;
    trunkGeos.push(cylinderBetween(a, b, r0, r1, 8));
  }

  const branchDefs = [
    { from: 0.34, dir: [1.6, 0.2, 0.8], len: 2.5, rise: 0.5 },
    { from: 0.47, dir: [1.55, 0.35, -0.8], len: 2.2, rise: 0.65 },
    { from: 0.58, dir: [-1.5, 0.22, 0.85], len: 2.4, rise: 0.5 },
    { from: 0.7, dir: [-1.25, 0.38, -0.9], len: 1.8, rise: 0.7 },
    { from: 0.82, dir: [0.95, 0.42, 0.55], len: 1.55, rise: 0.55 },
    { from: 0.92, dir: [-0.45, 0.5, -0.45], len: 1.35, rise: 0.7 },
  ];
  const foliagePoints = [];
  for (let i = 0; i < branchDefs.length; i++) {
    const def = branchDefs[i];
    const start = trunkCurve.getPoint(def.from);
    const d = new THREE.Vector3(...def.dir).normalize();
    const mid = start.clone().addScaledVector(d, def.len * 0.48).add(new THREE.Vector3(0, def.rise * 0.4, 0));
    const end = start.clone().addScaledVector(d, def.len).add(new THREE.Vector3(0, def.rise, 0));
    const bend = mid.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.35, 0.22 + rnd() * 0.3, (rnd() - 0.5) * 0.35));
    const curve = new THREE.CatmullRomCurve3([start, bend, end]);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const p0 = curve.getPoint(k / n);
      const p1 = curve.getPoint((k + 1) / n);
      const r = 0.065 * (1 - k / n) + 0.014;
      trunkGeos.push(cylinderBetween(p0, p1, r * 1.2, r, 6));
    }
    foliagePoints.push(end);

    // A couple of secondary twigs with foliage.
    for (let s = 0; s < 2; s++) {
      const base = curve.getPoint(0.55 + s * 0.24);
      const twigDir = new THREE.Vector3((rnd() - 0.5) * 1.5, 0.25 + rnd() * 0.4, (rnd() - 0.5) * 1.5).normalize();
      const twigEnd = base.clone().addScaledVector(twigDir, 0.75 + rnd() * 0.8);
      trunkGeos.push(cylinderBetween(base, twigEnd, 0.027, 0.008, 5));
      foliagePoints.push(twigEnd);
    }
  }
  foliagePoints.push(trunkCurve.getPoint(1).add(new THREE.Vector3(0, 0.22, 0)));

  const needleTemplate = new THREE.PlaneGeometry(1.3, 0.9);
  for (const p of foliagePoints) {
    const layers = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < layers; k++) {
      const yaw = rnd() * Math.PI;
      const size = 0.72 + rnd() * 0.7;
      const geo = needleTemplate.clone();
      geo.scale(size, size * (0.8 + rnd() * 0.3), 1);
      geo.rotateY(yaw);
      geo.rotateX((rnd() - 0.5) * 0.35);
      geo.translate(p.x + (rnd() - 0.5) * 0.28, p.y + (rnd() - 0.5) * 0.18, p.z + (rnd() - 0.5) * 0.28);
      needleGeos.push(geo);
    }
  }

  const trunk = new THREE.Mesh(mergeGeometries(trunkGeos, false), M.pineBark);
  const needles = new THREE.Mesh(mergeGeometries(needleGeos, false), M.pineNeedles);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  needles.castShadow = true;
  needles.receiveShadow = true;
  root.add(trunk, needles);
  root.userData.phase = rnd() * Math.PI * 2;
  return root;
}

/* -------------------------------------------------------------------------- */
/*                                Scholar rock                                */
/* -------------------------------------------------------------------------- */

function buildScholarRock(M) {
  const root = new THREE.Group();
  root.position.set(-5.98, 0.02, 2.15);
  root.rotation.y = 0.22;

  const outline = [
    [-1.02, 0.04],
    [-0.88, 0.32],
    [-0.98, 0.66],
    [-0.73, 0.92],
    [-0.7, 1.18],
    [-0.8, 1.43],
    [-0.56, 1.7],
    [-0.36, 2.02],
    [-0.08, 2.18],
    [0.14, 2.05],
    [0.2, 1.79],
    [0.41, 1.56],
    [0.31, 1.26],
    [0.53, 1.03],
    [0.37, 0.75],
    [0.56, 0.5],
    [0.42, 0.22],
    [0.51, 0.04],
  ];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const holeDefs = [
    [-0.37, 1.47, 0.16, 0.26],
    [0.12, 1.08, 0.13, 0.2],
    [-0.13, 1.9, 0.1, 0.12],
    [0.2, 0.5, 0.11, 0.16],
  ];
  for (const [x, y, rx, ry] of holeDefs) {
    const path = new THREE.Path();
    path.absellipse(x, y, rx, ry, -0.15, Math.PI * 1.8, false);
    shape.holes.push(path);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.54,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.075,
    bevelThickness: 0.07,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.27);
  const slab = new THREE.Mesh(geo, M.rock);
  slab.castShadow = true;
  slab.receiveShadow = true;
  root.add(slab);

  // Lumpy body behind the perforated face for volume.
  const lumpyGeo = new THREE.IcosahedronGeometry(1, 4);
  const pos = lumpyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 3.4 + y * 1.7) * Math.cos(z * 2.5 - y * 3.1) * 0.11;
    pos.setXYZ(i, x * (1 + n), y * (1 + n * 0.6), z * (1 + n));
  }
  lumpyGeo.computeVertexNormals();
  const lumpy = new THREE.Mesh(lumpyGeo, M.rock);
  lumpy.scale.set(0.56, 1.22, 0.4);
  lumpy.position.set(-0.42, 1.12, -0.33);
  lumpy.rotation.set(0.1, 0.8, -0.08);
  lumpy.castShadow = true;
  lumpy.receiveShadow = true;
  root.add(lumpy);

  const lumpy2 = new THREE.Mesh(lumpyGeo.clone(), M.rock);
  lumpy2.scale.set(0.35, 0.73, 0.32);
  lumpy2.position.set(0.33, 0.72, -0.36);
  lumpy2.rotation.set(0.2, -0.3, 0.16);
  lumpy2.castShadow = true;
  lumpy2.receiveShadow = true;
  root.add(lumpy2);

  // Base plinth / little island.
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), M.darkStone);
  base.scale.set(1.22, 0.2, 0.84);
  base.position.set(0, 0.05, -0.03);
  base.rotation.y = 0.4;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const mossMat = M.moss;
  const rnd = seeded(9184);
  for (let i = 0; i < 13; i++) {
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.06 + rnd() * 0.11, 7, 5), mossMat);
    const side = rnd() > 0.5 ? 1 : -1;
    moss.scale.set(1.4, 0.32, 1.1);
    moss.position.set(side * (0.3 + rnd() * 0.3), 0.15 + rnd() * 0.32, 0.22 + rnd() * 0.1);
    moss.rotation.y = rnd() * Math.PI;
    root.add(moss);
  }

  const shadowMat = M.contactShadow.clone();
  shadowMat.opacity = 0.32;
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.055, 0.05);
  root.add(shadowPlane);

  return root;
}

/* -------------------------------------------------------------------------- */
/*                                  Lotus                                     */
/* -------------------------------------------------------------------------- */

function makeLotusPadGeometry(radius = 1) {
  const shape = new THREE.Shape();
  const notch = 0.32;
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = notch * 0.5 + (i / steps) * (Math.PI * 2 - notch);
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.lineTo(0, 0);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) / radius + 1) / 2, (pos.getY(i) / radius + 1) / 2);
  }
  uv.needsUpdate = true;
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makePetalGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.34, 0.24, -0.28, 0.76, 0, 1);
  shape.bezierCurveTo(0.28, 0.76, 0.34, 0.24, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 14);
  return geo;
}

function buildLotusFlower(M, x, z, scale, pink = false) {
  const flower = new THREE.Group();
  flower.position.set(x, 0, z);
  const bloom = new THREE.Group();
  bloom.position.y = 0.34 * scale;
  flower.add(bloom);

  const petalGeo = makePetalGeometry();
  const layers = [
    { n: 7, tilt: -1.05, scale: 0.3, y: 0.0, mat: pink ? M.lotusPetalDeep : M.lotusPetal },
    { n: 6, tilt: -0.72, scale: 0.26, y: 0.035, mat: M.lotusPetal },
    { n: 5, tilt: -0.4, scale: 0.2, y: 0.06, mat: M.lotusPetalDeep },
  ];
  layers.forEach((layer, li) => {
    for (let i = 0; i < layer.n; i++) {
      const pivot = new THREE.Group();
      const angle = (i / layer.n) * Math.PI * 2 + li * 0.44;
      pivot.rotation.y = angle;
      const petal = new THREE.Mesh(petalGeo, layer.mat);
      petal.scale.setScalar(layer.scale * scale);
      petal.rotation.x = layer.tilt;
      petal.position.y = layer.y * scale;
      petal.castShadow = true;
      pivot.add(petal);
      bloom.add(pivot);
    }
  });

  const pod = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.lotusPod);
  pod.scale.y = 0.7;
  pod.position.y = 0.085 * scale;
  bloom.add(pod);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.011, 5, 4), M.lotusPod);
    stamen.position.set(Math.cos(a) * 0.075 * scale, 0.08 * scale, Math.sin(a) * 0.075 * scale);
    bloom.add(stamen);
  }

  const stemPts = [
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0.035, 0.18 * scale, 0.015),
    new THREE.Vector3(-0.02, 0.3 * scale, 0),
    new THREE.Vector3(0, 0.34 * scale, 0),
  ];
  const stemGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stemPts), 8, 0.012, 5, false);
  const stem = new THREE.Mesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0x4e6448, roughness: 0.82 }));
  stem.castShadow = true;
  flower.add(stem);

  flower.userData.phase = Math.random() * Math.PI * 2;
  flower.userData.bloom = bloom;
  flower.userData.scale = scale;
  return flower;
}

export function buildPondLife(M, tex) {
  const rnd = seeded(55108);
  const group = new THREE.Group();
  const flowers = [];
  const ripples = [];

  // Lotus pads.
  const padGeo = makeLotusPadGeometry(0.5);
  const padMat = M.lotusPad;
  const padPositions = [];
  const padZones = [
    [-5.15, 3.2, 1.1, 0.65],
    [-3.8, 2.1, 0.9, 0.55],
    [-2.1, 4.0, 1.0, 0.5],
    [-0.3, 3.4, 1.1, 0.65],
    [1.7, 4.0, 0.9, 0.5],
    [-4.55, 0.9, 0.8, 0.45],
    [-2.8, 0.4, 0.75, 0.4],
  ];
  for (const [cx, cz, rx, rz] of padZones) {
    const n = 4 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd());
      const x = cx + Math.cos(a) * rx * r;
      const z = cz + Math.sin(a) * rz * r;
      if (!isInPond(x, z, 0.18)) continue;
      const s = 0.38 + rnd() * 0.48;
      padPositions.push({ x, z, s, rot: rnd() * Math.PI * 2, tilt: (rnd() - 0.5) * 0.04 });
    }
  }
  const pads = new THREE.InstancedMesh(padGeo, padMat, padPositions.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  padPositions.forEach((p, i) => {
    dummy.position.set(p.x, 0.062 + rnd() * 0.012, p.z);
    dummy.rotation.set(p.tilt, p.rot, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.2 + rnd() * 0.035, 0.18 + rnd() * 0.12, 0.54 + rnd() * 0.14);
    pads.setColorAt(i, color);
  });
  pads.receiveShadow = true;
  pads.castShadow = false;
  group.add(pads);

  // Flowers.
  flowers.push(buildLotusFlower(M, -4.55, 2.55, 0.9, false));
  flowers.push(buildLotusFlower(M, -1.9, 3.65, 0.8, true));
  flowers.push(buildLotusFlower(M, -3.95, 0.95, 0.7, false));
  flowers.forEach((f) => group.add(f));

  // Floating petals.
  const petalGeo = new THREE.PlaneGeometry(0.12, 0.07);
  const petalMat = M.petal.clone();
  petalMat.alphaTest = 0.3;
  petalMat.transparent = false;
  const staticPetals = new THREE.InstancedMesh(petalGeo, petalMat, 24);
  for (let i = 0; i < 24; i++) {
    let x;
    let z;
    do {
      x = -6.4 + rnd() * 11.2;
      z = -2.1 + rnd() * 6.8;
    } while (!isInPond(x, z, 0.2));
    dummy.position.set(x, 0.075, z);
    dummy.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI * 2);
    dummy.scale.setScalar(0.6 + rnd() * 0.9);
    dummy.updateMatrix();
    staticPetals.setMatrixAt(i, dummy.matrix);
  }
  staticPetals.receiveShadow = true;
  group.add(staticPetals);

  // Koi school (10 articulated fish in 3 color morphs across 7 scenic pond paths).
  const koi = [];
  const fishRnd = seeded(9103);
  const bodyTemplate = new THREE.SphereGeometry(1, 28, 16);
  const bp = bodyTemplate.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const taper = 0.2 + 0.8 * THREE.MathUtils.smoothstep(z, -1.0, 0.18);
    bp.setXYZ(i, x * 0.3 * taper, y * 0.14 * taper, z * 0.58);
  }
  bodyTemplate.computeVertexNormals();

  // Three authentic Suzhou koi color morphs derived from M.koi
  const koiMorphs = [
    { bodyColor: 0xf4eee2, emissive: 0x6b2612, tailColor: 0xe27b58 }, // 红白 Kohaku
    { bodyColor: 0xffd27a, emissive: 0x6e410d, tailColor: 0xf2b552 }, // 黄金 Yamabuki
    { bodyColor: 0xe66445, emissive: 0x5c180c, tailColor: 0xf0a082 }, // 朱砂 Aka
  ].map((cfg) => {
    const bm = M.koi.clone();
    bm.color.setHex(cfg.bodyColor);
    bm.emissive.setHex(cfg.emissive);
    bm.emissiveIntensity = 0.24;
    const tm = M.koiTail.clone();
    tm.color.setHex(cfg.tailColor);
    tm.opacity = 0.78;
    return { bm, tm };
  });

  const fishPaths = [
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-4.9, 0, 3.0),
        new THREE.Vector3(-3.2, 0, 4.25),
        new THREE.Vector3(-0.6, 0, 4.35),
        new THREE.Vector3(1.1, 0, 3.1),
        new THREE.Vector3(-0.7, 0, 2.0),
        new THREE.Vector3(-3.3, 0, 1.7),
      ],
      true, 'catmullrom', 0.45
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-1.9, 0, 1.3),
        new THREE.Vector3(0.6, 0, 1.7),
        new THREE.Vector3(2.8, 0, 0.3),
        new THREE.Vector3(3.4, 0, 2.0),
        new THREE.Vector3(1.1, 0, 3.3),
        new THREE.Vector3(-1.4, 0, 2.5),
      ],
      true, 'catmullrom', 0.4
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-5.2, 0, 0.4),
        new THREE.Vector3(-3.9, 0, -1.35),
        new THREE.Vector3(-1.4, 0, -1.75),
        new THREE.Vector3(0.3, 0, -0.4),
        new THREE.Vector3(-2.1, 0, 0.9),
      ],
      true, 'catmullrom', 0.35
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(2.2, 0, 3.5),
        new THREE.Vector3(4.1, 0, 2.7),
        new THREE.Vector3(5.0, 0, 1.0),
        new THREE.Vector3(4.2, 0, -0.35),
        new THREE.Vector3(2.6, 0, 0.9),
      ],
      true, 'catmullrom', 0.35
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-3.6, 0, 3.8),
        new THREE.Vector3(-1.2, 0, 4.9),
        new THREE.Vector3(1.8, 0, 4.6),
        new THREE.Vector3(3.2, 0, 3.2),
        new THREE.Vector3(0.5, 0, 2.5),
        new THREE.Vector3(-2.2, 0, 2.9),
      ],
      true, 'catmullrom', 0.45
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.8, 0, 0.1),
        new THREE.Vector3(-0.3, 0, -0.9),
        new THREE.Vector3(2.1, 0, -1.2),
        new THREE.Vector3(3.5, 0, 0.1),
        new THREE.Vector3(1.4, 0, 1.4),
        new THREE.Vector3(-1.2, 0, 1.1),
      ],
      true, 'catmullrom', 0.4
    ),
    new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-5.8, 0, 2.4),
        new THREE.Vector3(-4.2, 0, 3.6),
        new THREE.Vector3(-2.3, 0, 2.3),
        new THREE.Vector3(-3.8, 0, 0.6),
      ],
      true, 'catmullrom', 0.4
    ),
  ];

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.bezierCurveTo(-0.36, -0.2, -0.4, -0.48, -0.13, -0.44);
  tailShape.lineTo(0, -0.22);
  tailShape.lineTo(0.13, -0.44);
  tailShape.bezierCurveTo(0.4, -0.48, 0.36, -0.2, 0, 0);
  const tailGeo = new THREE.ShapeGeometry(tailShape, 12);
  tailGeo.rotateX(-Math.PI / 2);

  const koiCount = 10;
  for (let i = 0; i < koiCount; i++) {
    const morph = koiMorphs[i % koiMorphs.length];
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const body = new THREE.Mesh(bodyTemplate, morph.bm);
    body.castShadow = false;
    body.receiveShadow = false;
    body.scale.setScalar(0.84 + fishRnd() * 0.26);
    bodyGroup.add(body);

    // Articulated peduncle + flowing forked tail for sinuous S-curve swimming
    const mid = new THREE.Group();
    mid.position.z = -0.34;
    const peduncle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), morph.bm);
    peduncle.rotation.x = -Math.PI / 2;
    peduncle.scale.set(0.85, 1.0, 0.52);
    peduncle.position.z = -0.1;
    mid.add(peduncle);

    const tail = new THREE.Group();
    tail.position.z = -0.22;
    const tailMesh = new THREE.Mesh(tailGeo, morph.tm);
    tailMesh.scale.setScalar(0.74);
    tail.add(tailMesh);
    mid.add(tail);
    bodyGroup.add(mid);

    const fins = [];
    for (const side of [-1, 1]) {
      const finPivot = new THREE.Group();
      finPivot.position.set(side * 0.14, -0.01, 0.16);
      const finGeo = new THREE.PlaneGeometry(0.28, 0.13);
      finGeo.translate(side * 0.13, 0, -0.02);
      const fin = new THREE.Mesh(finGeo, morph.tm);
      fin.rotation.x = -Math.PI / 2;
      finPivot.rotation.y = side * 0.32;
      finPivot.add(fin);
      bodyGroup.add(finPivot);
      fins.push({ pivot: finPivot, side });
    }

    const shadowMat = M.contactShadow.clone();
    shadowMat.opacity = 0.24;
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.5), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.022;
    root.add(shadowPlane);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1713 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), eyeMat);
      eye.position.set(side * 0.095, 0.06, 0.44);
      bodyGroup.add(eye);
    }

    markLayer(root, FISH_LAYER);
    group.add(root);
    koi.push({
      root,
      bodyGroup,
      mid,
      tail,
      fins,
      path: fishPaths[i % fishPaths.length],
      u: (fishRnd() + i * 0.17) % 1,
      baseSpeed: 0.03 + fishRnd() * 0.02,
      burstPhase: fishRnd() * Math.PI * 2,
      phase: fishRnd() * Math.PI * 2,
      scale: 0.86 + fishRnd() * 0.24,
      rippleTimer: fishRnd() * 0.9,
      lastYaw: 0,
      curPos: new THREE.Vector3(),
      attractX: 0,
      attractZ: 0,
      attractStr: 0,
    });
  }

  // Shared expanding ripple pool (increased to 30 for lively school + pond clicks).
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xe2efe3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 30; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.145, 32), rippleMat.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.074;
    ring.visible = false;
    ring.layers.set(FISH_LAYER);
    ring.renderOrder = 3;
    group.add(ring);
    ripples.push({ mesh: ring, age: 0, life: 1, active: false, maxScale: 3.4 });
  }

  return { group, flowers, koi, ripples, pads, padPositions };
}

/* -------------------------------------------------------------------------- */
/*                                Ground life                                 */
/* -------------------------------------------------------------------------- */

export function buildGroundCover(M) {
  const rnd = seeded(64412);
  const group = new THREE.Group();
  const p1 = new THREE.PlaneGeometry(0.58, 0.72);
  p1.translate(0, 0.36, 0);
  const p2 = p1.clone();
  p2.rotateY(Math.PI / 2);
  const geo = mergeGeometries([p1, p2], false);
  const mat = M.grass;

  const count = 320;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const courtPath = [
    [-4.15, -7.02], [-3.5, -7.32], [-2.72, -7.6], [-1.86, -7.84],
    [-0.95, -8.04], [0.02, -8.24], [1.02, -8.44], [2.04, -8.64],
    [3.06, -8.82], [4.06, -8.96], [5.05, -9.03], [5.92, -8.8],
  ];
  const nearPath = (x, z, pad) => {
    for (let k = 0; k < courtPath.length - 1; k++) {
      const [ax, az] = courtPath[k];
      const [bx, bz] = courtPath[k + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < pad) return true;
    }
    return false;
  };
  const inCourtBed = (x, z) =>
    ((x - 1.5) ** 2 + (z + 10.35) ** 2 < 1.62 ** 2) ||
    ((x + 2.2) ** 2 + (z + 9.9) ** 2 < 1.2 ** 2) ||
    ((x + 0.55) ** 2 + (z + 9.35) ** 2 < 0.68 ** 2) ||
    ((x + 0.9) ** 2 + (z + 11.35) ** 2 < 0.6 ** 2) ||
    ((x + 3.2) ** 2 + (z + 10.75) ** 2 < 1.15 ** 2) ||
    ((x + 8.7) ** 2 + (z + 9.3) ** 2 < 1.25 ** 2) ||
    ((x - 10.4) ** 2 + (z + 9.7) ** 2 < 1.0 ** 2) ||
    (x > 3.6 && x < 9.3 && z > -11.9 && z < -8.25) ||
    (x > 3.5 && x < 8.7 && z > -8.7 && z < -7.0);

  let i = 0;
  let guard = 0;
  while (i < count && guard++ < 4200) {
    let x;
    let z;
    let court = false;
    if (i < 40) {
      x = -4.0 + (rnd() - 0.5) * 7;
      z = -6.0 + rnd() * 0.5;
    } else if (i < 180) {
      court = true;
      x = -11.3 + rnd() * 22.6;
      z = -11.55 + rnd() * 4.8;
      if (inCourtBed(x, z) || nearPath(x, z, 0.42)) continue;
    } else {
      const a = rnd() * Math.PI * 2;
      const r = 7.4 + rnd() * 2.5;
      x = Math.cos(a) * r * 0.92 + 0.2;
      z = Math.sin(a) * r * 0.72 + 1.4;
    }
    if (!court && isInPond(x, z, 0.1)) continue;
    if (!court && x > 1.9 && x < 8.2 && z > -5.6 && z < -1.0) continue;
    dummy.position.set(x, court ? 0.012 : 0.02, z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    let s = 0.42 + rnd() * 0.62;
    if (court) s *= 0.8;
    if (z > 5.0) s *= 0.62;
    dummy.scale.set(s, s * (0.7 + rnd() * 0.7), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.2 + rnd() * 0.05, 0.16 + rnd() * 0.16, (court ? 0.33 : 0.38) + rnd() * 0.2);
    mesh.setColorAt(i, color);
    i++;
  }
  mesh.count = i;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);

  // A few clumps near the scholar rock.
  for (let k = 0; k < 3; k++) {
    const clump = new THREE.Mesh(geo, mat);
    clump.position.set(-5.9 + (k - 1) * 0.55, 0.03, 2.2 + (rnd() - 0.5) * 0.6);
    clump.scale.setScalar(0.8 + rnd() * 0.5);
    clump.rotation.y = rnd() * Math.PI;
    clump.receiveShadow = true;
    group.add(clump);
  }

  return group;
}

/* -------------------------------------------------------------------------- */

export function buildNature(M) {
  const rnd = seeded(1733);
  const group = new THREE.Group();

  const bamboo = buildBambooForest(M);
  group.add(bamboo.group);

  const bigPine = buildPine(M, 9.55, -4.5, 1.08);
  group.add(bigPine);
  const smallPine = buildPine(M, -10.9, -3.9, 0.62);
  smallPine.rotation.y = 1.2;
  group.add(smallPine);

  const rock = buildScholarRock(M);
  group.add(rock);

  const bananas = [
    buildBananaPlant(M, -0.9, -11.35, 0.86, 0.4),
    buildBananaPlant(M, 2.62, -13.15, 1.2, 0.5),
  ];
  for (const banana of bananas) group.add(banana);

  const pondLife = buildPondLife(M);
  group.add(pondLife.group);

  group.add(buildGroundCover(M));

  return {
    group,
    clusters: bamboo.clusters,
    pines: [bigPine, smallPine],
    flowers: pondLife.flowers,
    koi: pondLife.koi,
    ripples: pondLife.ripples,
    pads: pondLife.pads,
    padPositions: pondLife.padPositions,
    padDummy: new THREE.Object3D(),
    rock,
    bananas,
  };
}

export function spawnPondRipple(nature, x, z, maxScale = 4.6, attract = true) {
  const ripple = nature.ripples.find((r) => !r.active);
  if (ripple) {
    ripple.mesh.position.set(x, 0.076, z);
    ripple.mesh.scale.setScalar(0.35);
    ripple.mesh.visible = true;
    ripple.mesh.material.opacity = 0.48;
    ripple.age = 0;
    ripple.life = 1.85;
    ripple.maxScale = maxScale;
    ripple.active = true;
  }
  if (attract) {
    for (const fish of nature.koi) {
      const dist = Math.hypot(fish.curPos.x - x, fish.curPos.z - z);
      if (dist < 6.5) {
        fish.attractX = x;
        fish.attractZ = z;
        fish.attractStr = Math.max(fish.attractStr, 1.0 - dist / 7.0);
      }
    }
  }
}

export function getWindGust(elapsed, x = 0, z = 0, windScale = 1) {
  const envelope = 0.58 + 0.42 * Math.sin(elapsed * 0.44) + 0.28 * Math.sin(elapsed * 1.08 + 1.3);
  const wave = Math.sin(elapsed * 1.75 - x * 0.24 - z * 0.18);
  const flutter = Math.sin(elapsed * 3.85 - x * 0.5 + z * 0.35) * 0.26;
  return (envelope * (0.55 + 0.45 * wave) + flutter) * windScale;
}

export function updateNature(nature, elapsed, dt, motion = 1, windScale = 1) {
  const m = motion * windScale;

  // Traveling courtyard wind gusts swaying bamboo visibly along wind vector
  for (const cluster of nature.clusters) {
    const pos = cluster.root.position;
    const phase = cluster.root.userData.phase;
    const gust = getWindGust(elapsed, pos.x, pos.z, windScale);
    const amp = (0.022 + cluster.root.userData.amp * 3.8) * motion;
    cluster.root.rotation.z = -(0.016 * m + gust * amp * 1.45 + Math.sin(elapsed * 2.4 + phase) * amp * 0.32);
    cluster.root.rotation.x = 0.008 * m + Math.cos(elapsed * 1.28 + phase) * amp * 0.85 + gust * amp * 0.45;
  }

  // Pines leaning subtly with the same wind gust
  for (const pine of nature.pines) {
    const gust = getWindGust(elapsed, pine.position.x, pine.position.z, windScale);
    pine.rotation.z = -(0.006 * m + gust * 0.014 * motion);
    pine.rotation.x = Math.cos(elapsed * 0.65 + pine.userData.phase) * 0.008 * m;
  }

  // Banana leaves lifting & rolling with wind gusts
  for (const banana of nature.bananas) {
    const gust = getWindGust(elapsed, banana.position.x, banana.position.z, windScale);
    for (const leaf of banana.userData.leaves) {
      leaf.pivot.rotation.z = leaf.baseTilt + gust * 0.068 * motion + Math.sin(elapsed * 1.9 + leaf.phase) * 0.032 * m;
      leaf.pivot.rotation.y = leaf.baseYaw + Math.sin(elapsed * 0.95 + leaf.phase * 1.7) * 0.055 * m;
      leaf.pivot.rotation.x = Math.cos(elapsed * 1.35 + leaf.phase) * 0.042 * m;
    }
  }

  // Lotus flowers & floating pads gently bobbing in wind ripples
  for (const flower of nature.flowers) {
    const phase = flower.userData.phase;
    const bloom = flower.userData.bloom;
    const gust = getWindGust(elapsed, flower.position.x, flower.position.z, windScale);
    flower.rotation.z = -(0.018 * m + gust * 0.062 * motion) + Math.sin(elapsed * 1.45 + phase) * 0.035 * m;
    flower.rotation.x = Math.cos(elapsed * 1.1 + phase) * 0.038 * m;
    bloom.rotation.y = Math.sin(elapsed * 0.42 + phase) * 0.14 * m;
    bloom.position.y = 0.34 * flower.userData.scale + Math.sin(elapsed * 1.8 + phase) * 0.014 * m;
  }

  if (nature.pads && nature.padPositions && motion > 0) {
    const dummy = nature.padDummy;
    for (let i = 0; i < nature.padPositions.length; i++) {
      const p = nature.padPositions[i];
      const wave = Math.sin(elapsed * 1.6 - p.x * 0.45 + i * 0.7);
      dummy.position.set(
        p.x + Math.sin(elapsed * 0.6 + i) * 0.025 * m,
        0.064 + wave * 0.007 * m,
        p.z + Math.cos(elapsed * 0.5 + i) * 0.02 * m
      );
      dummy.rotation.set(p.tilt + wave * 0.035 * m, p.rot + Math.sin(elapsed * 0.35 + i) * 0.05 * m, wave * 0.022 * m);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      nature.pads.setMatrixAt(i, dummy.matrix);
    }
    nature.pads.instanceMatrix.needsUpdate = true;
  }

  // Lively articulated koi school with cruise-and-burst acceleration, S-curve body swim & trailing ripples
  const availableRipple = () => nature.ripples.find((r) => !r.active);
  for (const fish of nature.koi) {
    const burst = 0.78 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 0.75 + fish.burstPhase), 2.2);
    const speed = fish.baseSpeed * burst * (0.35 + 0.65 * motion);
    fish.u = (fish.u + dt * speed) % 1;

    const p = fish.path.getPointAt(fish.u);
    const tangent = fish.path.getTangentAt(fish.u);
    let tx = p.x + Math.cos(elapsed * 1.2 + fish.phase) * 0.09;
    let tz = p.z + Math.sin(elapsed * 1.05 + fish.phase) * 0.09;

    if (fish.attractStr > 0.01) {
      fish.attractStr = Math.max(0, fish.attractStr - dt * 0.16);
      const pull = fish.attractStr * 0.45;
      tx = THREE.MathUtils.lerp(tx, fish.attractX, pull);
      tz = THREE.MathUtils.lerp(tz, fish.attractZ, pull);
    }
    fish.curPos.set(tx, 0.068 + Math.sin(elapsed * 2.4 + fish.phase) * 0.007, tz);
    fish.root.position.copy(fish.curPos);

    const swimFreq = 6.2 + burst * 4.4;
    const swimWave = Math.sin(elapsed * swimFreq + fish.phase);
    const swimLag = Math.sin(elapsed * swimFreq + fish.phase - 1.05);
    const targetYaw = Math.atan2(tangent.x, tangent.z);
    let dYaw = targetYaw - fish.lastYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    fish.lastYaw = targetYaw;

    fish.root.rotation.y = targetYaw + swimWave * 0.08;
    fish.bodyGroup.rotation.z = THREE.MathUtils.clamp(-dYaw * 2.6, -0.25, 0.25) + swimWave * 0.04;
    fish.bodyGroup.rotation.y = swimWave * 0.09;
    fish.mid.rotation.y = swimLag * 0.34;
    fish.tail.rotation.y = Math.sin(elapsed * swimFreq + fish.phase - 1.95) * 0.56;
    for (const f of fish.fins) {
      f.pivot.rotation.y = f.side * (0.28 + 0.24 * Math.sin(elapsed * (swimFreq * 0.5) + fish.phase));
    }
    fish.root.scale.setScalar(fish.scale);

    fish.rippleTimer -= dt * burst;
    if (fish.rippleTimer <= 0) {
      fish.rippleTimer = 0.8 + Math.random() * 0.9;
      const ripple = availableRipple();
      if (ripple) {
        const dirX = Math.sin(fish.root.rotation.y);
        const dirZ = Math.cos(fish.root.rotation.y);
        ripple.mesh.position.set(tx - dirX * 0.42, 0.074, tz - dirZ * 0.42);
        ripple.mesh.scale.setScalar(0.32);
        ripple.mesh.visible = true;
        ripple.mesh.material.opacity = 0.38;
        ripple.age = 0;
        ripple.life = 1.45;
        ripple.maxScale = 3.2;
        ripple.active = true;
      }
    }
  }

  for (const ripple of nature.ripples) {
    if (!ripple.active) continue;
    ripple.age += dt;
    const t = ripple.age / ripple.life;
    if (t >= 1) {
      ripple.active = false;
      ripple.mesh.visible = false;
      continue;
    }
    const scale = 0.42 + t * (ripple.maxScale || 3.4);
    ripple.mesh.scale.setScalar(scale);
    ripple.mesh.material.opacity = 0.36 * (1 - t) * (1 - t);
  }
}
