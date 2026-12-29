import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  POND_POINTS,
  WALL_Z,
  WALL_HEIGHT,
  MOON_GATE,
  WINDOWS,
  PAVILION,
  INNER_COURT,
  pondShapePoints,
  isInPond,
} from './layout.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const DODE = new THREE.DodecahedronGeometry(1, 0);

function shadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function addBox(parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
  const mesh = new THREE.Mesh(BOX, mat);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  shadow(mesh, cast, true);
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, mat, rTop, rBottom, height, segments, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, segments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  shadow(mesh, cast, true);
  parent.add(mesh);
  return mesh;
}

function addTube(parent, mat, points, radius, tubularSegments = 16, radialSegments = 5, cast = true) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geo, mat);
  shadow(mesh, cast, true);
  parent.add(mesh);
  return mesh;
}

function addContact(parent, M, x, z, scaleX, scaleZ, opacity = 0.35) {
  const mat = M.contactShadow.clone();
  mat.opacity = opacity;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(scaleX, scaleZ), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.075, z);
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
}

/* -------------------------------------------------------------------------- */
/*                                  Ground                                    */
/* -------------------------------------------------------------------------- */

function buildGround(M) {
  const group = new THREE.Group();
  const pondSamples = pondShapePoints(THREE, 180);

  const outer = new THREE.Shape();
  outer.moveTo(-16, -16);
  outer.lineTo(16, -16);
  outer.lineTo(16, 7.1);
  outer.lineTo(-16, 7.1);
  outer.closePath();

  const holePoints = pondSamples.map((p) => new THREE.Vector2(p.x, -p.z));
  const hole = new THREE.Path();
  holePoints.forEach((p, i) => (i === 0 ? hole.moveTo(p.x, p.y) : hole.lineTo(p.x, p.y)));
  hole.closePath();
  outer.holes.push(hole);

  const groundGeo = new THREE.ShapeGeometry(outer, 24);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, M.ground);
  ground.position.y = -0.018;
  shadow(ground, false, true);
  group.add(ground);

  // Dark wet band around the water edge.
  const ribbonPositions = [];
  const ribbonIndices = [];
  const center = pondSamples.reduce((acc, p) => acc.add(p), new THREE.Vector3()).multiplyScalar(1 / pondSamples.length);
  for (let i = 0; i < pondSamples.length; i++) {
    const p = pondSamples[i];
    const prev = pondSamples[(i - 1 + pondSamples.length) % pondSamples.length];
    const next = pondSamples[(i + 1) % pondSamples.length];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const outward = new THREE.Vector3(tangent.z, 0, -tangent.x);
    if (outward.dot(new THREE.Vector3(p.x - center.x, 0, p.z - center.z)) < 0) outward.negate();
    const inner = p.clone();
    const outerP = p.clone().addScaledVector(outward, 0.68);
    ribbonPositions.push(inner.x, 0.012, inner.z, outerP.x, 0.008, outerP.z);
  }
  for (let i = 0; i < pondSamples.length; i++) {
    const a = i * 2;
    const b = ((i + 1) % pondSamples.length) * 2;
    ribbonIndices.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setIndex(ribbonIndices);
  ribbonGeo.computeVertexNormals();
  const wetMat = new THREE.MeshStandardMaterial({
    color: 0x50594c,
    roughness: 0.52,
    metalness: 0.02,
  });
  const ribbon = new THREE.Mesh(ribbonGeo, wetMat);
  ribbon.receiveShadow = true;
  group.add(ribbon);

  // Irregular stones set along the bank.
  const rnd = (() => {
    let s = 7823;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  })();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: M.darkStone.map,
    bumpMap: M.darkStone.bumpMap,
    bumpScale: 0.045,
    roughness: 0.88,
    flatShading: true,
  });
  const shoreCount = 150;
  const shore = new THREE.InstancedMesh(DODE, stoneMat, shoreCount);
  shore.castShadow = true;
  shore.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < shoreCount; i++) {
    const t = i / shoreCount;
    const idx = Math.floor(t * pondSamples.length);
    const p = pondSamples[idx];
    const prev = pondSamples[(idx - 1 + pondSamples.length) % pondSamples.length];
    const next = pondSamples[(idx + 1) % pondSamples.length];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const outward = new THREE.Vector3(tangent.z, 0, -tangent.x);
    if (outward.dot(new THREE.Vector3(p.x - center.x, 0, p.z - center.z)) < 0) outward.negate();
    const offset = -0.1 + rnd() * 0.7;
    const size = 0.16 + rnd() * 0.36;
    dummy.position.set(p.x + outward.x * offset, -0.055 + rnd() * 0.09, p.z + outward.z * offset);
    dummy.rotation.set(rnd() * 0.6, rnd() * Math.PI, rnd() * 0.4);
    dummy.scale.set(size, size * (0.38 + rnd() * 0.45), size * (0.7 + rnd() * 0.55));
    dummy.updateMatrix();
    shore.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.17 + rnd() * 0.05, 0.04 + rnd() * 0.05, 0.34 + rnd() * 0.18);
    shore.setColorAt(i, color);
  }
  shore.instanceMatrix.needsUpdate = true;
  if (shore.instanceColor) shore.instanceColor.needsUpdate = true;
  group.add(shore);

  // A few larger edge boulders.
  const boulders = [
    [-7.65, 3.9, 0.95, 0.62, 0.8],
    [-7.2, -1.2, 0.75, 0.5, 0.62],
    [-2.4, -3.62, 0.85, 0.42, 0.55],
    [4.6, -3.25, 0.7, 0.35, 0.5],
    [7.05, 1.25, 0.78, 0.45, 0.6],
    [4.35, 4.78, 0.6, 0.35, 0.75],
  ];
  for (const [x, z, sx, sy, sz] of boulders) {
    const mesh = new THREE.Mesh(DODE, M.darkStone);
    mesh.position.set(x, 0.02, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(0.2, x * 2.1, 0.15);
    shadow(mesh, true, true);
    group.add(mesh);
  }

  // Stone slabs follow a ring around the pond.
  const pathCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-4.6, 0, -5.42),
      new THREE.Vector3(-7.3, 0, -4.0),
      new THREE.Vector3(-8.55, 0, -0.7),
      new THREE.Vector3(-8.25, 0, 3.8),
      new THREE.Vector3(-5.0, 0, 7.45),
      new THREE.Vector3(-0.5, 0, 8.2),
      new THREE.Vector3(4.6, 0, 7.65),
      new THREE.Vector3(8.15, 0, 5.3),
      new THREE.Vector3(8.95, 0, 1.2),
      new THREE.Vector3(8.4, 0, -2.3),
      new THREE.Vector3(7.6, 0, -5.6),
    ],
    false,
    'catmullrom',
    0.25
  );
  const pathPoints = pathCurve.getSpacedPoints(44);
  const pathGeo = new THREE.BoxGeometry(1, 1, 1);
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: M.stone.map,
    bumpMap: M.stone.bumpMap,
    bumpScale: 0.02,
    roughness: 0.9,
  });
  const pathSlabs = new THREE.InstancedMesh(pathGeo, pathMat, pathPoints.length);
  pathSlabs.receiveShadow = true;
  pathSlabs.castShadow = false;
  for (let i = 0; i < pathPoints.length; i++) {
    const p = pathPoints[i];
    if (isInPond(p.x, p.z, 0.35)) {
      dummy.position.set(p.x, -10, p.z);
      dummy.scale.set(0.01, 0.01, 0.01);
    } else {
      const tangent = pathCurve.getTangentAt(Math.min(0.999, i / pathPoints.length));
      dummy.position.set(p.x + (rnd() - 0.5) * 0.08, 0.032 + rnd() * 0.016, p.z + (rnd() - 0.5) * 0.08);
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z) + (rnd() - 0.5) * 0.06, 0);
      dummy.scale.set(1.28 + rnd() * 0.33, 0.075, 0.9 + rnd() * 0.2);
    }
    dummy.updateMatrix();
    pathSlabs.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.145 + rnd() * 0.025, 0.035 + rnd() * 0.04, 0.56 + rnd() * 0.14);
    pathSlabs.setColorAt(i, color);
  }
  pathSlabs.instanceMatrix.needsUpdate = true;
  if (pathSlabs.instanceColor) pathSlabs.instanceColor.needsUpdate = true;
  group.add(pathSlabs);

  // Scattered dark slabs near the pavilion and wall.
  const scatterCount = 42;
  const scatter = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pathMat, scatterCount);
  scatter.receiveShadow = true;
  let placed = 0;
  let guard = 0;
  while (placed < scatterCount && guard++ < 900) {
    const x = -10 + rnd() * 19;
    const z = -5.5 + rnd() * 8;
    if (isInPond(x, z, 0.35)) continue;
    if (x > 3.4 && x < 7.2 && z < -0.4) continue;
    dummy.position.set(x, 0.022, z);
    dummy.rotation.set(0, rnd() * Math.PI, 0);
    dummy.scale.set(0.45 + rnd() * 0.7, 0.055, 0.32 + rnd() * 0.45);
    dummy.updateMatrix();
    scatter.setMatrixAt(placed, dummy.matrix);
    color.setHSL(0.16 + rnd() * 0.03, 0.03 + rnd() * 0.045, 0.46 + rnd() * 0.19);
    scatter.setColorAt(placed, color);
    placed++;
  }
  scatter.count = placed;
  scatter.instanceMatrix.needsUpdate = true;
  if (scatter.instanceColor) scatter.instanceColor.needsUpdate = true;
  group.add(scatter);

  return { group, pathCurve, pondSamples };
}

/* -------------------------------------------------------------------------- */
/*                           Wall, moon gate & windows                        */
/* -------------------------------------------------------------------------- */

function buildWallFace(width, height, holes) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();
  for (const hole of holes) {
    const path = new THREE.Path();
    if (hole.type === 'circle') {
      path.absarc(hole.x, hole.y, hole.r, 0, Math.PI * 2, true);
    } else {
      const { x, y, w, h } = hole;
      path.moveTo(x - w / 2, y - h / 2);
      path.lineTo(x - w / 2, y + h / 2);
      path.lineTo(x + w / 2, y + h / 2);
      path.lineTo(x + w / 2, y - h / 2);
      path.closePath();
    }
    shape.holes.push(path);
  }
  return shape;
}

function addWallCoping(parent, M, x, y, z, length, alongX = true) {
  const capGroup = new THREE.Group();
  capGroup.position.set(x, y, z);
  if (!alongX) capGroup.rotation.y = Math.PI / 2;

  addBox(capGroup, M.roofDark, length, 0.06, 0.46, 0, 0.02, -0.18, -0.22, 0, 0, true);
  addBox(capGroup, M.roofDark, length, 0.06, 0.46, 0, 0.02, 0.18, 0.22, 0, 0, true);
  addBox(capGroup, M.plinth, length, 0.11, 0.62, 0, -0.06, 0, 0, 0, 0, true);
  addCylinder(capGroup, M.ridge, 0.045, 0.045, length, 6, 0, 0.17, 0, 0, 0, Math.PI / 2, true);
  for (const side of [-1, 1]) {
    addCylinder(capGroup, M.ridge, 0.028, 0.028, length, 5, 0, 0.1, side * 0.31, side * 0.22, 0, Math.PI / 2, false);
  }
  parent.add(capGroup);
  return capGroup;
}

function buildMainWall(M) {
  const group = new THREE.Group();
  const width = 27.2;
  const wallGeo = new THREE.ExtrudeGeometry(
    buildWallFace(width, WALL_HEIGHT, [
      { type: 'circle', x: MOON_GATE.x, y: MOON_GATE.y, r: MOON_GATE.radius },
      ...WINDOWS.map((w) => ({ type: 'rect', x: w.x, y: w.y, w: w.w, h: w.h })),
    ]),
    { depth: 0.34, bevelEnabled: false, curveSegments: 40 }
  );
  wallGeo.translate(0, 0, -0.17);
  const wall = new THREE.Mesh(wallGeo, M.wall);
  wall.position.z = WALL_Z;
  shadow(wall, true, true);
  group.add(wall);

  addBox(group, M.plinth, width + 0.2, 0.3, 0.52, 0, 0.15, WALL_Z + 0.02, 0, 0, 0, true);
  addWallCoping(group, M, 0, WALL_HEIGHT + 0.02, WALL_Z, width + 0.2);

  // Moon gate stone lining and threshold.
  const ringGeo = new THREE.RingGeometry(MOON_GATE.radius - 0.015, MOON_GATE.radius + 0.16, 96);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, M.darkStone);
    ring.position.set(MOON_GATE.x, MOON_GATE.y, WALL_Z + side * 0.178);
    if (side < 0) ring.rotation.y = Math.PI;
    shadow(ring, false, true);
    group.add(ring);
  }
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(MOON_GATE.radius + 0.02, MOON_GATE.radius + 0.02, 0.34, 72, 1, true),
    M.darkStone
  );
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(MOON_GATE.x, MOON_GATE.y, WALL_Z);
  sleeve.material.side = THREE.DoubleSide;
  shadow(sleeve, false, true);
  group.add(sleeve);

  addBox(group, M.stone, 2 * MOON_GATE.radius + 0.7, 0.12, 0.9, MOON_GATE.x, 0.065, WALL_Z + 0.12, 0, 0, 0, false);
  addBox(group, M.stone, 2 * MOON_GATE.radius + 0.3, 0.09, 0.55, MOON_GATE.x, 0.035, WALL_Z - 0.56, 0, 0, 0, false);

  // Small aged plaque above the moon gate.
  addBox(group, M.woodDark, 1.38, 0.42, 0.075, MOON_GATE.x, 3.02, WALL_Z + 0.21, 0, 0, 0, true);
  const gatePlaque = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.33), M.plaqueGate);
  gatePlaque.position.set(MOON_GATE.x, 3.02, WALL_Z + 0.255);
  gatePlaque.receiveShadow = true;
  group.add(gatePlaque);

  // Windows: stone frame, recessed lattice, dark room beyond.
  for (const win of WINDOWS) {
    const fx = win.x;
    const fy = win.y;
    const fz = WALL_Z + 0.185;
    addBox(group, M.darkStone, win.w + 0.18, 0.075, 0.12, fx, fy + win.h / 2 + 0.04, fz, 0, 0, 0, true);
    addBox(group, M.darkStone, win.w + 0.18, 0.075, 0.12, fx, fy - win.h / 2 - 0.04, fz, 0, 0, 0, true);
    addBox(group, M.darkStone, 0.075, win.h, 0.12, fx - win.w / 2 - 0.04, fy, fz, 0, 0, 0, true);
    addBox(group, M.darkStone, 0.075, win.h, 0.12, fx + win.w / 2 + 0.04, fy, fz, 0, 0, 0, true);
    addBox(group, M.darkStone, win.w + 0.32, 0.08, 0.28, fx, fy - win.h / 2 - 0.1, WALL_Z + 0.25, 0, 0, 0, true);

    const backing = new THREE.Mesh(new THREE.PlaneGeometry(win.w + 0.1, win.h + 0.1), M.windowDark);
    backing.position.set(fx, fy, WALL_Z - 0.2);
    backing.receiveShadow = true;
    group.add(backing);

    if (win.x > 5) {
      const warm = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 0.82, win.h * 0.82), M.windowWarm);
      warm.position.set(fx, fy, WALL_Z - 0.185);
      group.add(warm);
    }

    const lattice = new THREE.Mesh(
      new THREE.PlaneGeometry(win.w, win.h),
      win.style === 'hex' ? M.latticeHex : M.lattice
    );
    lattice.position.set(fx, fy, WALL_Z + 0.045);
    lattice.castShadow = true;
    lattice.receiveShadow = true;
    group.add(lattice);

    const innerLattice = lattice.clone();
    innerLattice.position.z = WALL_Z - 0.11;
    innerLattice.castShadow = false;
    group.add(innerLattice);
  }

  // Stone tablet tucked beside the bamboo.
  addBox(group, M.darkStone, 0.62, 1.18, 0.24, -10.2, 0.6, -5.5, 0, 0.12, 0.05);
  const tablet = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.05), M.plaqueStone);
  tablet.position.set(-10.2, 0.63, -5.36);
  tablet.rotation.y = 0.12;
  group.add(tablet);

  return group;
}

/* -------------------------------------------------------------------------- */
/*                                 Pavilion                                   */
/* -------------------------------------------------------------------------- */

function makeRoofGeometry(hx, hz, extensionX, extensionZ, ridgeHalf, height, lift) {
  const hxE = hx + extensionX;
  const hzE = hz + extensionZ;
  const segmentsU = 18;
  const segmentsV = 9;
  const positions = [];
  const uvs = [];
  const indices = [];

  function addFace(a, b, c, d) {
    const base = positions.length / 3;
    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV;
      const vy = height * (0.18 * v + 0.82 * Math.pow(v, 1.7));
      for (let i = 0; i <= segmentsU; i++) {
        const u = i / segmentsU;
        const eX = a.x + (b.x - a.x) * u;
        const eZ = a.z + (b.z - a.z) * u;
        const rX = c.x + (d.x - c.x) * u;
        const rZ = c.z + (d.z - c.z) * u;
        const x = eX + (rX - eX) * v;
        const z = eZ + (rZ - eZ) * v;
        const crescent = Math.pow(Math.abs(u * 2 - 1), 5) * Math.pow(1 - v, 2.4) * lift;
        positions.push(x, vy + crescent, z);
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < segmentsV; j++) {
      for (let i = 0; i < segmentsU; i++) {
        const a0 = base + j * (segmentsU + 1) + i;
        const b0 = a0 + 1;
        const c0 = a0 + segmentsU + 1;
        const d0 = c0 + 1;
        indices.push(a0, d0, b0, a0, c0, d0);
      }
    }
  }

  const FL = new THREE.Vector3(-hxE, 0, hzE);
  const FR = new THREE.Vector3(hxE, 0, hzE);
  const BR = new THREE.Vector3(hxE, 0, -hzE);
  const BL = new THREE.Vector3(-hxE, 0, -hzE);
  const RL = new THREE.Vector3(-ridgeHalf, height, 0);
  const RR = new THREE.Vector3(ridgeHalf, height, 0);

  addFace(FL, FR, RL, RR);
  addFace(BR, BL, RR, RL);
  addFace(FR, BR, RR, RR);
  addFace(BL, FL, RL, RL);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, hxE, hzE, lift };
}

function addPavilionRoof(parent, M) {
  const roofGroup = new THREE.Group();
  const eaveY = 3.23;
  const hx = 2.22;
  const hz = 1.62;
  const extX = 0.82;
  const extZ = 0.76;
  const ridgeHalf = 0.96;
  const height = 1.5;
  const lift = 0.36;
  const { geo } = makeRoofGeometry(hx, hz, extX, extZ, ridgeHalf, height, lift);
  const roof = new THREE.Mesh(geo, M.roof);
  roof.position.y = eaveY;
  shadow(roof, true, true);
  roofGroup.add(roof);

  const hxE = hx + extX;
  const hzE = hz + extZ;

  const eaveCorners = [
    new THREE.Vector3(-hxE, eaveY + lift, hzE),
    new THREE.Vector3(hxE, eaveY + lift, hzE),
    new THREE.Vector3(hxE, eaveY + lift, -hzE),
    new THREE.Vector3(-hxE, eaveY + lift, -hzE),
  ];
  const ridgeEnds = [
    new THREE.Vector3(-ridgeHalf, eaveY + height, 0),
    new THREE.Vector3(ridgeHalf, eaveY + height, 0),
  ];

  // Curving eave fascia.
  for (let side = 0; side < 4; side++) {
    const a = eaveCorners[side];
    const b = eaveCorners[(side + 1) % 4];
    const points = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = eaveY + lift * Math.pow(Math.abs(t * 2 - 1), 5);
      points.push(new THREE.Vector3(x, y - 0.02, z));
    }
    addTube(roofGroup, M.roofDark, points, 0.045, 12, 5, true);
    const lower = points.map((p) => p.clone().add(new THREE.Vector3(0, -0.065, 0)));
    addTube(roofGroup, M.woodDark, lower, 0.028, 12, 4, true);
  }

  // Hip ridges.
  const pairs = [
    [eaveCorners[0], ridgeEnds[0], -1, 1],
    [eaveCorners[1], ridgeEnds[1], 1, 1],
    [eaveCorners[2], ridgeEnds[1], 1, -1],
    [eaveCorners[3], ridgeEnds[0], -1, -1],
  ];
  for (const [corner, ridgeEnd, sx, sz] of pairs) {
    const pts = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const x = corner.x + (ridgeEnd.x - corner.x) * t;
      const z = corner.z * (1 - t);
      const y = corner.y + (ridgeEnd.y - corner.y) * Math.pow(t, 0.86);
      pts.push(new THREE.Vector3(x, y + 0.035 * Math.sin(t * Math.PI), z));
    }
    addTube(roofGroup, M.ridge, pts, 0.043, 14, 5, true);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M.ridge);
    cap.position.copy(corner).add(new THREE.Vector3(sx * 0.02, 0.07, sz * 0.02));
    roofGroup.add(cap);
  }

  // Main ridge and its little upturned ends.
  addCylinder(roofGroup, M.ridge, 0.052, 0.052, ridgeHalf * 2 + 0.16, 8, 0, eaveY + height + 0.04, 0, 0, 0, Math.PI / 2, true);
  for (const side of [-1, 1]) {
    addTube(
      roofGroup,
      M.ridge,
      [
        new THREE.Vector3(side * ridgeHalf, eaveY + height + 0.02, 0),
        new THREE.Vector3(side * (ridgeHalf + 0.1), eaveY + height + 0.12, 0),
        new THREE.Vector3(side * (ridgeHalf + 0.18), eaveY + height + 0.22, 0),
      ],
      0.045,
      6,
      5,
      true
    );
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), M.ridge);
    bead.position.set(side * (ridgeHalf + 0.18), eaveY + height + 0.24, 0);
    roofGroup.add(bead);
  }

  // Eave tile ends on the two visible sides.
  const dummy = new THREE.Object3D();
  const capGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.035, 8);
  capGeo.rotateX(Math.PI / 2);
  const frontCaps = new THREE.InstancedMesh(capGeo, M.ridge, 34);
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    dummy.position.set(-hxE + 0.12 + t * (hxE * 2 - 0.24), eaveY + lift * Math.pow(Math.abs(t * 2 - 1), 5) - 0.015, hzE + 0.008);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    frontCaps.setMatrixAt(i, dummy.matrix);
  }
  frontCaps.castShadow = false;
  roofGroup.add(frontCaps);

  const sideCaps = new THREE.InstancedMesh(capGeo, M.ridge, 22);
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    dummy.position.set(hxE + 0.008, eaveY + lift * Math.pow(Math.abs(t * 2 - 1), 5) - 0.015, hzE - 0.1 - t * (hzE * 2 - 0.2));
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    sideCaps.setMatrixAt(i, dummy.matrix);
  }
  sideCaps.castShadow = false;
  roofGroup.add(sideCaps);

  // Rafters and a shadowed ceiling.
  addBox(parent, M.woodDark, 4.9, 0.1, 3.8, 0, eaveY - 0.1, 0, 0, 0, 0, true);
  for (let i = -3; i <= 3; i++) {
    addBox(parent, M.woodDark, 0.055, 0.075, 3.55, i * 0.66, eaveY - 0.16, 0, 0, 0, 0, false);
  }
  for (let i = -2; i <= 2; i++) {
    addBox(parent, M.woodDark, 4.5, 0.06, 0.045, 0, eaveY - 0.2, i * 0.62, 0, 0, 0, false);
  }

  parent.add(roofGroup);
  return roofGroup;
}

function addRailing(parent, M, x1, z1, x2, z2, floorY, options = {}) {
  const { slats = true, height = 0.88 } = options;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;

  addBox(parent, M.woodDark, 0.075, 0.075, length, cx, floorY + height, cz, 0, yaw, 0, true);
  addBox(parent, M.woodDark, 0.06, 0.06, length, cx, floorY + 0.12, cz, 0, yaw, 0, true);
  const n = Math.max(3, Math.round(length / 0.3));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + dx * t;
    const z = z1 + dz * t;
    addBox(parent, M.woodDark, 0.045, height - 0.14, 0.045, x, floorY + 0.12 + (height - 0.14) / 2, z, 0, yaw, 0, false);
  }
  if (slats) {
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = x1 + dx * t;
      const z = z1 + dz * t;
      addBox(parent, M.woodDark, 0.022, 0.19, 0.022, x, floorY + 0.47, z, 0, yaw, 0, false);
    }
  }
}

function addBeautifulBack(parent, M, x1, z1, x2, z2, floorY) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const seats = 10;
  for (let i = 0; i < seats; i++) {
    const t = (i + 0.5) / seats;
    const x = x1 + dx * t;
    const z = z1 + dz * t;
    addBox(parent, M.wood, 0.22, 0.055, length / seats - 0.025, x, floorY + 0.36, z, 0, yaw, 0, true);
  }
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = x1 + dx * t;
    const z = z1 + dz * t;
    points.push(new THREE.Vector3(x, floorY + 0.49 + Math.sin(t * Math.PI) * 0.35, z));
  }
  addTube(parent, M.woodDark, points, 0.055, 24, 6, true);
  const nPosts = 5;
  for (let i = 0; i <= nPosts; i++) {
    const t = i / nPosts;
    const x = x1 + dx * t;
    const z = z1 + dz * t;
    const y = floorY + 0.49 + Math.sin(t * Math.PI) * 0.35;
    addBox(parent, M.woodDark, 0.055, Math.max(0.25, y - floorY - 0.2), 0.055, x, (y + floorY + 0.19) / 2, z, 0, yaw, 0, false);
  }
}

function makeFabricLantern(M, scale = 1) {
  const group = new THREE.Group();
  const profile = [
    new THREE.Vector2(0.045, -0.245),
    new THREE.Vector2(0.13, -0.21),
    new THREE.Vector2(0.205, -0.13),
    new THREE.Vector2(0.225, -0.03),
    new THREE.Vector2(0.21, 0.08),
    new THREE.Vector2(0.16, 0.17),
    new THREE.Vector2(0.07, 0.22),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 18);
  const body = new THREE.Mesh(bodyGeo, M.lantern);
  body.castShadow = true;
  group.add(body);

  const ringGeo = new THREE.TorusGeometry(0.205, 0.006, 4, 20);
  for (const y of [-0.11, 0.02, 0.13]) {
    const radius = y < 0 ? 0.205 : 0.19;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.006, 4, 20), M.lanternDark);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }
  addCylinder(group, M.lanternDark, 0.085, 0.085, 0.035, 12, 0, 0.23, 0, 0, 0, 0, false);
  addCylinder(group, M.lanternDark, 0.075, 0.075, 0.03, 12, 0, -0.25, 0, 0, 0, 0, false);
  addCylinder(group, M.lanternDark, 0.006, 0.006, 0.42, 4, 0, 0.46, 0, 0, 0, 0, false);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M.tassel);
  knot.position.y = -0.28;
  group.add(knot);
  addCylinder(group, M.tassel, 0.012, 0.038, 0.26, 6, 0, -0.43, 0, 0, 0, 0, false);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    addBox(group, M.tassel, 0.01, 0.16, 0.01, Math.cos(angle) * 0.022, -0.56, Math.sin(angle) * 0.022, angle * 0.06, 0, angle * 0.06, false);
  }

  group.scale.setScalar(scale);
  return group;
}

function addLantern(parent, M, localPos, scale, lanterns, withLight = false, lightIntensity = 8, glowScale = 1.6) {
  const rig = new THREE.Group();
  rig.position.copy(localPos);
  const lantern = makeFabricLantern(M, scale);
  rig.add(lantern);

  const glowMat = M.glow.clone();
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = -0.02;
  glow.scale.set(glowScale * scale, glowScale * scale, 1);
  glow.renderOrder = 5;
  rig.add(glow);

  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xffb56e, 0, 8.5, 2);
    light.position.y = -0.03;
    rig.add(light);
  }

  parent.add(rig);
  lanterns.push({ group: rig, glowMat, light, baseIntensity: lightIntensity });
  return rig;
}

function buildPavilion(M, lanterns) {
  const root = new THREE.Group();
  root.position.set(PAVILION.x, 0, PAVILION.z);
  root.rotation.y = PAVILION.rotation;
  const floorY = PAVILION.floor;

  addContact(root, M, 0, 0.12, 7.6, 6.1, 0.24);

  // Stone platform, wood deck, steps.
  addBox(root, M.stone, 5.65, 0.34, 4.25, 0, 0.23, 0, 0, 0, 0, true);
  addBox(root, M.stone, 5.25, 0.12, 3.85, 0, 0.39, 0, 0, 0, 0, true);
  addBox(root, M.floorWood, 5.12, 0.13, 3.72, 0, floorY - 0.06, 0, 0, 0, 0, true);
  addBox(root, M.stone, 0.85, 0.18, 2.1, 3.0, 0.27, 0.18, 0, 0, 0, true);
  addBox(root, M.stone, 0.48, 0.14, 2.1, 3.42, 0.13, 0.18, 0, 0, 0, true);

  // Column bases and columns.
  const columnPositions = [
    [-2.14, -1.45],
    [2.14, -1.45],
    [-2.14, 1.45],
    [2.14, 1.45],
  ];
  for (const [x, z] of columnPositions) {
    addCylinder(root, M.darkStone, 0.19, 0.22, 0.14, 24, x, floorY + 0.07, z, 0, 0, 0, true);
    addCylinder(root, M.wood, 0.105, 0.12, 2.62, 12, x, floorY + 1.37, z, 0, 0, 0, true);
    addBox(root, M.wood, 0.3, 0.075, 0.3, x, floorY + 2.69, z, 0, 0, 0, true);
  }

  // Beams around the top.
  addBox(root, M.woodDark, 4.55, 0.18, 0.16, 0, floorY + 2.7, 1.45, 0, 0, 0, true);
  addBox(root, M.woodDark, 4.55, 0.18, 0.16, 0, floorY + 2.7, -1.45, 0, 0, 0, true);
  addBox(root, M.woodDark, 0.16, 0.18, 3.05, -2.14, floorY + 2.7, 0, 0, 0, 0, true);
  addBox(root, M.woodDark, 0.16, 0.18, 3.05, 2.14, floorY + 2.7, 0, 0, 0, 0, true);

  // Decorative bracket sets.
  for (const [x, z] of columnPositions) {
    addBox(root, M.woodDark, 0.42, 0.09, 0.16, x, floorY + 2.54, z, 0, 0, 0, true);
    addBox(root, M.woodDark, 0.2, 0.06, 0.55, x, floorY + 2.6, z, 0, 0, 0, true);
    addBox(root, M.woodDark, 0.26, 0.06, 0.26, x, floorY + 2.49, z, 0, 0, 0, true);
    addBox(root, M.ridge, 0.065, 0.05, 0.28, x - 0.16, floorY + 2.62, z, 0, 0, 0, false);
    addBox(root, M.ridge, 0.065, 0.05, 0.28, x + 0.16, floorY + 2.62, z, 0, 0, 0, false);
  }

  // Openwork fascia (挂落) under the front and side beams.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const x = -1.9 + (i / 16) * 3.8;
      addBox(root, M.woodDark, 0.025, 0.22, 0.028, x, floorY + 2.53, side * 1.46, 0, 0, 0, false);
    }
    addBox(root, M.woodDark, 4.0, 0.04, 0.05, 0, floorY + 2.42, side * 1.46, 0, 0, 0, false);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const z = -1.2 + (i / 11) * 2.4;
      addBox(root, M.woodDark, 0.028, 0.2, 0.025, side * 2.15, floorY + 2.54, z, 0, 0, 0, false);
    }
  }

  // Railings and the waterside backrest.
  addRailing(root, M, -2.14, -1.45, 2.14, -1.45, floorY);
  addRailing(root, M, -2.14, 1.45, -0.95, 1.45, floorY);
  addRailing(root, M, -2.14, -1.45, -2.14, 1.45, floorY);
  addRailing(root, M, 2.14, -1.45, 2.14, -0.18, floorY);
  addBeautifulBack(root, M, -2.05, 1.38, 1.95, 1.38, floorY);

  // Low tea table and cups.
  addBox(root, M.wood, 1.2, 0.075, 0.62, -0.35, floorY + 0.43, -0.3, 0, 0, 0, true);
  for (const dx of [-0.45, 0.45]) {
    for (const dz of [-0.2, 0.2]) {
      addBox(root, M.woodDark, 0.07, 0.38, 0.07, -0.35 + dx, floorY + 0.22, -0.3 + dz, 0, 0, 0, true);
    }
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), M.pot);
  pot.scale.set(1, 0.62, 0.8);
  pot.position.set(-0.3, floorY + 0.53, -0.28);
  pot.castShadow = true;
  root.add(pot);
  addCylinder(root, M.woodDark, 0.028, 0.028, 0.18, 8, -0.18, floorY + 0.54, -0.28, 0, 0, -Math.PI / 2.4, false);
  for (const [dx, dz] of [[-0.65, -0.12], [0.15, -0.46]]) {
    addCylinder(root, M.stone, 0.037, 0.043, 0.05, 12, -0.35 + dx, floorY + 0.49, -0.3 + dz, 0, 0, 0, false);
  }

  // A vase with a few branches at the side.
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.45, 16), M.pot);
  vase.position.set(1.55, floorY + 0.22, -1.0);
  vase.castShadow = true;
  root.add(vase);
  addTube(
    root,
    M.pineBark,
    [
      new THREE.Vector3(1.55, floorY + 0.4, -1.0),
      new THREE.Vector3(1.5, floorY + 0.92, -0.98),
      new THREE.Vector3(1.38, floorY + 1.3, -1.02),
      new THREE.Vector3(1.5, floorY + 1.58, -0.96),
    ],
    0.014,
    10,
    4,
    false
  );
  addTube(
    root,
    M.pineBark,
    [
      new THREE.Vector3(1.5, floorY + 0.94, -0.99),
      new THREE.Vector3(1.75, floorY + 1.14, -0.9),
      new THREE.Vector3(1.88, floorY + 1.34, -0.86),
    ],
    0.01,
    8,
    4,
    false
  );
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.07), i % 2 ? M.bambooLeaf : M.bambooLeafYoung);
    leaf.position.set(1.35 + Math.sin(i * 2.3) * 0.12, floorY + 1.25 + (i % 4) * 0.09, -0.96 + Math.cos(i) * 0.08);
    leaf.rotation.set(-1.1 + (i % 3) * 0.3, i * 0.8, 0.4);
    leaf.castShadow = true;
    root.add(leaf);
  }

  // Plaque above the entrance.
  addBox(root, M.woodDark, 1.58, 0.52, 0.07, 0, floorY + 2.35, 1.68, 0, 0, 0, true);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.4), M.plaque);
  plaque.position.set(0, floorY + 2.35, 1.72);
  plaque.receiveShadow = true;
  root.add(plaque);

  // Hanging lanterns, one at each front corner.
  addLantern(root, M, new THREE.Vector3(-1.73, floorY + 2.38, 1.52), 0.9, lanterns, false);
  addLantern(root, M, new THREE.Vector3(1.73, floorY + 2.38, 1.52), 0.9, lanterns, false);
  addLantern(root, M, new THREE.Vector3(0, floorY + 1.95, 0.1), 0.78, lanterns, true, 11);

  addPavilionRoof(root, M);

  return root;
}

/* -------------------------------------------------------------------------- */
/*                              Inner courtyard                               */
/* -------------------------------------------------------------------------- */

function makeGableRoofGeometry(hx, hz, height, lift) {
  const segmentsU = 20;
  const segmentsV = 7;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (const sign of [1, -1]) {
    const base = positions.length / 3;
    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV;
      for (let i = 0; i <= segmentsU; i++) {
        const u = i / segmentsU;
        const x = -hx + u * hx * 2;
        const z = sign * hz * (1 - v);
        const y = height * Math.pow(v, 1.55) + lift * Math.pow(Math.abs(u * 2 - 1), 5) * Math.pow(1 - v, 2.4);
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < segmentsV; j++) {
      for (let i = 0; i < segmentsU; i++) {
        const a = base + j * (segmentsU + 1) + i;
        const b = a + 1;
        const c = a + segmentsU + 1;
        const d = c + 1;
        if (sign > 0) indices.push(a, b, c, b, d, c);
        else indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addStudyRoof(parent, M, eaveY) {
  const roofGroup = new THREE.Group();
  const hx = 2.55;
  const hz = 1.55;
  const height = 0.9;
  const lift = 0.26;

  const roof = new THREE.Mesh(makeGableRoofGeometry(hx, hz, height, lift), M.roof);
  roof.position.y = eaveY;
  shadow(roof, true, true);
  roofGroup.add(roof);

  for (const side of [-1, 1]) {
    const points = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = -hx + t * hx * 2;
      const y = eaveY + lift * Math.pow(Math.abs(t * 2 - 1), 5);
      points.push(new THREE.Vector3(x, y - 0.012, side * hz));
    }
    addTube(roofGroup, M.roofDark, points, 0.038, 20, 5, true);
    const lower = points.map((p) => p.clone().add(new THREE.Vector3(0, -0.055, 0)));
    addTube(roofGroup, M.woodDark, lower, 0.024, 20, 4, false);
  }

  // Bargeboards down both gable edges.
  for (const side of [-1, 1]) {
    const edge = [
      new THREE.Vector3(side * hx, eaveY + lift, hz),
      new THREE.Vector3(side * hx, eaveY + height * 0.45, hz * 0.55),
      new THREE.Vector3(side * hx, eaveY + height, 0),
      new THREE.Vector3(side * hx, eaveY + height * 0.45, -hz * 0.55),
      new THREE.Vector3(side * hx, eaveY + lift, -hz),
    ];
    addTube(roofGroup, M.ridge, edge, 0.03, 18, 4, true);
  }

  // Main ridge with a pair of gently upturned ends.
  addCylinder(roofGroup, M.ridge, 0.048, 0.048, hx * 2 + 0.18, 8, 0, eaveY + height + 0.035, 0, 0, 0, Math.PI / 2, true);
  for (const side of [-1, 1]) {
    addTube(
      roofGroup,
      M.ridge,
      [
        new THREE.Vector3(side * (hx + 0.02), eaveY + height + 0.02, 0),
        new THREE.Vector3(side * (hx + 0.12), eaveY + height + 0.12, 0),
        new THREE.Vector3(side * (hx + 0.2), eaveY + height + 0.23, 0),
      ],
      0.038,
      6,
      5,
      true
    );
  }

  const capGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.032, 8);
  capGeo.rotateX(Math.PI / 2);
  const caps = new THREE.InstancedMesh(capGeo, M.ridge, 22);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    dummy.position.set(-hx + 0.15 + t * (hx * 2 - 0.3), eaveY + lift * Math.pow(Math.abs(t * 2 - 1), 5) - 0.01, hz + 0.006);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  caps.castShadow = false;
  roofGroup.add(caps);

  // White gable faces tucked under the tiles.
  const gableMat = M.wallInner.clone();
  gableMat.side = THREE.DoubleSide;
  for (const side of [-1, 1]) {
    const positions = [
      side * 2.2, eaveY - 0.08, hz * 0.94,
      side * 2.2, eaveY - 0.08, -hz * 0.94,
      side * 2.2, eaveY + height - 0.06, 0,
    ];
    const gableGeo = new THREE.BufferGeometry();
    gableGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    gableGeo.computeVertexNormals();
    const gable = new THREE.Mesh(gableGeo, gableMat);
    gable.receiveShadow = true;
    roofGroup.add(gable);

    addCylinder(roofGroup, M.woodDark, 0.055, 0.055, 0.34, 6, side * 2.205, eaveY + height - 0.32, 0, 0, 0, 0, false);
    const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.woodDark);
    pendant.position.set(side * 2.205, eaveY + height - 0.49, 0);
    roofGroup.add(pendant);
  }

  // Dark ceiling and rafters close the underside of the roof.
  addBox(parent, M.woodDark, 4.38, 0.08, 2.58, 0, eaveY - 0.09, 0, 0, 0, 0, true);
  for (let i = -4; i <= 4; i++) {
    addBox(parent, M.woodDark, 0.05, 0.07, 2.82, i * 0.48, eaveY - 0.15, 0, 0, 0, 0, false);
  }
  addBox(parent, M.woodDark, 4.35, 0.06, 0.05, 0, eaveY - 0.2, 0.55, 0, 0, 0, false);

  parent.add(roofGroup);
  return roofGroup;
}

function buildCourtPaving(M) {
  const group = new THREE.Group();
  const rnd = seededPaving(41827);
  const path = [
    [-4.15, -7.02],
    [-3.5, -7.32],
    [-2.72, -7.6],
    [-1.86, -7.84],
    [-0.95, -8.04],
    [0.02, -8.24],
    [1.02, -8.44],
    [2.04, -8.64],
    [3.06, -8.82],
    [4.06, -8.96],
    [5.05, -9.03],
    [5.92, -8.8],
  ];
  const stoneGeos = [];
  const darkGeos = [];
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const tangent = new THREE.Vector3(next[0] - prev[0], 0, next[1] - prev[1]).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z) + (rnd() - 0.5) * 0.1;
    const w = 0.92 + rnd() * 0.34;
    const d = 0.58 + rnd() * 0.18;
    const geo = new THREE.BoxGeometry(w, 0.07, d);
    geo.rotateY(yaw);
    geo.translate(x, 0.02 + rnd() * 0.008, z);
    (i % 3 === 0 ? darkGeos : stoneGeos).push(geo);

    for (const side of [-1, 1]) {
      const pebbleGeo = new THREE.BoxGeometry(0.18 + rnd() * 0.14, 0.06, 0.22 + rnd() * 0.16);
      pebbleGeo.rotateY(yaw + side * 0.45 + (rnd() - 0.5) * 0.4);
      pebbleGeo.translate(
        x + Math.cos(yaw) * side * (w / 2 + 0.12) + (rnd() - 0.5) * 0.08,
        0.015,
        z - Math.sin(yaw) * side * (w / 2 + 0.12) + (rnd() - 0.5) * 0.08
      );
      darkGeos.push(pebbleGeo);
    }
  }

  // A small paved apron in front of the hall steps.
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const w = 0.96 + rnd() * 0.12;
      const d = 0.6;
      const geo = new THREE.BoxGeometry(w, 0.065, d);
      geo.rotateY((rnd() - 0.5) * 0.035);
      geo.translate(4.48 + col * 1.02 + (row % 2) * 0.06, 0.018, -8.18 - row * 0.62);
      (col % 3 === 0 ? darkGeos : stoneGeos).push(geo);
    }
  }

  const stoneMesh = new THREE.Mesh(mergeGeometries(stoneGeos, false), M.stone);
  stoneMesh.receiveShadow = true;
  const darkMesh = new THREE.Mesh(mergeGeometries(darkGeos, false), M.darkStone);
  darkMesh.receiveShadow = true;
  group.add(stoneMesh, darkMesh);

  const mossGeo = new THREE.SphereGeometry(1, 7, 5);
  const moss = new THREE.InstancedMesh(mossGeo, M.moss, 54);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const clusters = [
    [-4.1, -8.2], [-2.7, -8.35], [-1.3, -8.7], [0.4, -8.8], [2.3, -9.25],
    [4.0, -9.35], [6.0, -9.55], [8.4, -9.3], [9.9, -10.2], [-6.4, -9.1],
    [-4.6, -10.5], [-7.2, -10.75], [2.8, -11.25], [-2.8, -11.2], [7.6, -8.9],
  ];
  for (let i = 0; i < 54; i++) {
    const base = clusters[i % clusters.length];
    const angle = rnd() * Math.PI * 2;
    const radius = rnd() * 0.75;
    dummy.position.set(
      base[0] + Math.cos(angle) * radius,
      0.012,
      base[1] + Math.sin(angle) * radius * 0.7
    );
    dummy.rotation.set(0, rnd() * Math.PI, 0);
    dummy.scale.set(0.14 + rnd() * 0.28, 0.018 + rnd() * 0.026, 0.12 + rnd() * 0.25);
    dummy.updateMatrix();
    moss.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.19 + rnd() * 0.06, 0.2 + rnd() * 0.14, 0.27 + rnd() * 0.1);
    moss.setColorAt(i, color);
  }
  moss.instanceColor.needsUpdate = true;
  moss.receiveShadow = true;
  group.add(moss);

  return group;
}

function seededPaving(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function buildBasin(M) {
  const group = new THREE.Group();
  const { x, z } = INNER_COURT.basin;
  group.position.set(x, 0, z);

  addContact(group, M, 0, 0.04, 3.1, 2.9, 0.22);
  addCylinder(group, M.darkStone, 1.16, 1.22, 0.08, 28, 0, 0.04, 0, 0, 0, 0, false);
  const profile = [
    new THREE.Vector2(0.9, 0.04),
    new THREE.Vector2(1.03, 0.08),
    new THREE.Vector2(1.09, 0.22),
    new THREE.Vector2(1.05, 0.34),
    new THREE.Vector2(0.94, 0.4),
    new THREE.Vector2(0.82, 0.37),
    new THREE.Vector2(0.76, 0.27),
    new THREE.Vector2(0.76, 0.22),
  ];
  const rimMat = M.darkStone.clone();
  rimMat.side = THREE.DoubleSide;
  const rim = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), rimMat);
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  const water = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), M.basinWater);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.3;
  group.add(water);

  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xd6dfce,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.12 + i * 0.11, 0.135 + i * 0.11, 30), rippleMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-0.08 + i * 0.03, 0.305, 0.06 - i * 0.02);
    group.add(ring);
  }

  for (let i = 0; i < 3; i++) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.11 + (i % 2) * 0.045, 18), M.lotusPad);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = i * 1.7;
    pad.position.set(-0.32 + Math.sin(i * 2.1) * 0.34, 0.306 + i * 0.001, 0.15 + Math.cos(i * 2.1) * 0.28);
    group.add(pad);
  }

  // Bamboo spout feeding the spring.
  addTube(
    group,
    M.bamboo,
    [
      new THREE.Vector3(-0.62, 0.02, -0.5),
      new THREE.Vector3(-0.66, 0.72, -0.56),
      new THREE.Vector3(-0.55, 1.18, -0.52),
      new THREE.Vector3(-0.3, 1.3, -0.3),
      new THREE.Vector3(-0.14, 1.28, -0.1),
    ],
    0.047,
    22,
    6,
    true
  );
  addCylinder(group, M.bamboo, 0.055, 0.05, 0.15, 8, -0.12, 1.25, -0.08, 0.5, 0, -0.25, true);
  const streamMat = new THREE.MeshBasicMaterial({
    color: 0xa4b8ad,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 1.25, -0.08),
    new THREE.Vector3(-0.1, 1.08, -0.05),
    new THREE.Vector3(-0.07, 0.85, -0.02),
    new THREE.Vector3(-0.04, 0.6, 0.0),
    new THREE.Vector3(0, 0.31, 0.03),
  ]);
  const stream = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 20, 0.007, 5, false), streamMat);
  group.add(stream);

  // Mossy stones around the rim.
  for (let i = 0; i < 5; i++) {
    const angle = -0.5 + i * 0.78;
    const rock = new THREE.Mesh(DODE, M.rock);
    const r = 1.16 + (i % 2) * 0.16;
    rock.position.set(Math.cos(angle) * r, 0.12 + (i % 3) * 0.05, Math.sin(angle) * r);
    rock.scale.set(0.26 + (i % 2) * 0.12, 0.16 + (i % 3) * 0.07, 0.22 + (i % 2) * 0.1);
    rock.rotation.set(i * 0.6, i * 1.1, 0);
    shadow(rock, true, true);
    group.add(rock);
    const mossCap = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 4), M.moss);
    mossCap.position.set(rock.position.x, rock.position.y + rock.scale.y * 0.72, rock.position.z);
    mossCap.scale.set(rock.scale.x * 0.72, 0.035, rock.scale.z * 0.72);
    group.add(mossCap);
  }

  return group;
}

function buildStoneLantern(M, lanterns) {
  const group = new THREE.Group();
  group.position.set(INNER_COURT.lantern.x, 0, INNER_COURT.lantern.z);
  addContact(group, M, 0, 0, 1.15, 1.15, 0.18);
  addBox(group, M.darkStone, 0.58, 0.12, 0.58, 0, 0.06, 0, 0, 0.08, 0, true);
  addBox(group, M.darkStone, 0.44, 0.1, 0.44, 0, 0.17, 0, 0, 0.04, 0, true);
  addCylinder(group, M.darkStone, 0.085, 0.13, 0.48, 8, 0, 0.46, 0, 0, 0, 0, true);
  addBox(group, M.darkStone, 0.56, 0.08, 0.56, 0, 0.74, 0, 0, 0, 0, true);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, M.darkStone, 0.055, 0.36, 0.055, sx * 0.19, 0.96, sz * 0.19, 0, 0, 0, true);
    }
  }
  addBox(group, M.lantern, 0.3, 0.26, 0.3, 0, 0.96, 0, 0, 0, 0, false);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.42, 0.28, 4), M.darkStone);
  cap.position.y = 1.28;
  cap.rotation.y = Math.PI / 4;
  shadow(cap, true, true);
  group.add(cap);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), M.darkStone);
  finial.position.y = 1.46;
  group.add(finial);

  const glowMat = M.glow.clone();
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.96;
  glow.scale.set(1.08, 1.08, 1);
  glow.renderOrder = 5;
  group.add(glow);

  const light = new THREE.PointLight(0xffb56e, 0, 5.4, 2);
  light.position.y = 0.98;
  group.add(light);
  lanterns.push({ group, glowMat, light, baseIntensity: 4.4 });

  return group;
}

function buildStoneTable(M) {
  const group = new THREE.Group();
  group.position.set(INNER_COURT.table.x, 0, INNER_COURT.table.z);

  addContact(group, M, 0, 0.06, 2.5, 2.4, 0.2);
  addCylinder(group, M.darkStone, 0.24, 0.3, 0.12, 12, 0, 0.06, 0, 0, 0, 0, true);
  addCylinder(group, M.darkStone, 0.16, 0.21, 0.56, 12, 0, 0.38, 0, 0, 0, 0, true);
  addCylinder(group, M.stone, 0.58, 0.54, 0.1, 22, 0, 0.72, 0, 0, 0, 0, true);
  addCylinder(group, M.darkStone, 0.5, 0.5, 0.035, 22, 0, 0.785, 0, 0, 0, 0, false);

  const stools = [
    [-0.92, 0.28],
    [0.72, -0.62],
  ];
  for (const [sx, sz] of stools) {
    addCylinder(group, M.darkStone, 0.23, 0.27, 0.4, 14, sx, 0.2, sz, 0, 0, 0, true);
    addCylinder(group, M.stone, 0.25, 0.24, 0.055, 14, sx, 0.43, sz, 0, 0, 0, true);
  }

  // Tea set: a small pot and two cups.
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 9), M.celadon);
  pot.position.set(-0.16, 0.87, 0.08);
  pot.scale.y = 0.82;
  pot.castShadow = true;
  group.add(pot);
  addCylinder(group, M.celadon, 0.045, 0.06, 0.035, 10, -0.16, 0.94, 0.08, 0, 0, 0, false);
  addCylinder(group, M.darkStone, 0.012, 0.012, 0.11, 5, -0.04, 0.89, 0.08, 0, 0, Math.PI / 2.4, false);
  for (const [cx, cz] of [[0.12, 0.16], [0.18, -0.1]]) {
    addCylinder(group, M.porcelain, 0.038, 0.03, 0.045, 10, cx, 0.84, cz, 0, 0, 0, false);
  }

  return group;
}

function buildCourtRocks(M) {
  const group = new THREE.Group();
  const defs = [
    { x: 3.45, z: -11.12, s: [0.55, 0.92, 0.48], r: [0.2, 0.3, 0.1] },
    { x: 3.72, z: -10.9, s: [0.34, 0.5, 0.3], r: [0.1, 0.9, 0.2] },
    { x: 3.05, z: -11.25, s: [0.32, 0.42, 0.34], r: [0.5, 0.2, 0.4] },
    { x: 2.7, z: -9.45, s: [0.3, 0.4, 0.26], r: [0.4, 0.5, 0.1] },
    { x: -5.15, z: -10.9, s: [0.44, 0.62, 0.38], r: [0.1, 0.8, 0.2] },
    { x: -4.85, z: -10.7, s: [0.26, 0.34, 0.22], r: [0.3, 0.2, 0.1] },
    { x: 10.35, z: -10.75, s: [0.4, 0.7, 0.34], r: [0.2, 0.4, 0.3] },
    { x: -9.6, z: -10.9, s: [0.5, 0.54, 0.42], r: [0.15, 0.7, 0.2] },
  ];
  for (const def of defs) {
    const rock = new THREE.Mesh(DODE, M.rock);
    rock.position.set(def.x, def.s[1] * 0.48, def.z);
    rock.scale.set(...def.s);
    rock.rotation.set(...def.r);
    shadow(rock, true, true);
    group.add(rock);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 4), M.moss);
    cap.position.set(def.x, def.s[1] * 0.92, def.z);
    cap.scale.set(def.s[0] * 0.65, 0.035, def.s[2] * 0.65);
    group.add(cap);
  }
  return group;
}

function buildStudy(M, lanterns) {
  const root = new THREE.Group();
  const { x, z } = INNER_COURT.study;
  root.position.set(x, 0, z);
  const floorY = 0.38;
  const beamY = 2.99;
  const eaveY = 3.12;

  addContact(root, M, 0, 0.08, 7.6, 5.0, 0.3);

  addBox(root, M.darkStone, 5.0, 0.2, 2.8, 0, 0.1, 0, 0, 0, 0, true);
  addBox(root, M.stone, 4.78, 0.08, 2.6, 0, 0.24, 0, 0, 0, 0, true);
  addBox(root, M.floorWood, 4.6, 0.1, 2.42, 0, 0.33, 0, 0, 0, 0, true);
  addBox(root, M.stone, 2.6, 0.14, 0.42, 0, 0.07, 1.98, 0, 0, 0, true);
  addBox(root, M.stone, 2.3, 0.14, 0.4, 0, 0.2, 1.6, 0, 0, 0, true);
  addContact(root, M, 0, 1.8, 3.4, 1.2, 0.2);

  const columns = [
    [-2.08, 1.02],
    [2.08, 1.02],
    [-2.08, -1.02],
    [2.08, -1.02],
  ];
  for (const [cx, cz] of columns) {
    addCylinder(root, M.plinth, 0.18, 0.2, 0.1, 10, cx, floorY + 0.05, cz, 0, 0, 0, true);
    addCylinder(root, M.woodDark, 0.078, 0.098, 2.55, 8, cx, floorY + 1.32, cz, 0, 0, 0, true);
    addBox(root, M.woodDark, 0.24, 0.09, 0.24, cx, floorY + 2.62, cz, 0, 0, 0, true);
  }

  // Back and side walls, with the front left open to the court.
  addBox(root, M.wallInner, 4.4, 2.62, 0.14, 0, floorY + 1.31, -1.1, 0, 0, 0, true);
  for (const side of [-1, 1]) {
    addBox(root, M.wallInner, 0.12, 2.62, 1.28, side * 2.18, floorY + 1.31, -0.46, 0, 0, 0, true);
    addRailing(root, M, side * 2.18, 0.1, side * 2.18, 1.0, floorY, { height: 0.7, slats: true });

    const warm = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.88), M.windowWarm);
    warm.rotation.y = side * Math.PI / 2;
    warm.position.set(side * 2.245, 2.02, -0.46);
    root.add(warm);

    const lattice = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.88), M.lattice);
    lattice.rotation.y = side * Math.PI / 2;
    lattice.position.set(side * 2.252, 2.02, -0.46);
    lattice.castShadow = true;
    root.add(lattice);

    addBox(root, M.woodDark, 0.06, 0.06, 1.16, side * 2.255, 1.56, -0.46, 0, 0, 0, false);
    addBox(root, M.woodDark, 0.06, 0.06, 1.16, side * 2.255, 2.48, -0.46, 0, 0, 0, false);
    addBox(root, M.woodDark, 0.06, 0.98, 0.06, side * 2.255, 2.02, -1.03, 0, 0, 0, false);
    addBox(root, M.woodDark, 0.06, 0.98, 0.06, side * 2.255, 2.02, 0.1, 0, 0, 0, false);
  }

  // Front lintel, plaque, and little corner brackets.
  addBox(root, M.woodDark, 4.8, 0.22, 0.2, 0, beamY, 1.02, 0, 0, 0, true);
  addBox(root, M.wood, 4.3, 0.07, 0.1, 0, beamY + 0.14, 1.02, 0, 0, 0, false);
  addBox(root, M.woodDark, 4.86, 0.07, 0.24, 0, beamY - 0.13, 1.02, 0, 0, 0, false);

  for (const side of [-1, 1]) {
    const pts = [
      new THREE.Vector3(side * 1.86, floorY + 2.3, 1.05),
      new THREE.Vector3(side * 1.92, floorY + 2.45, 1.04),
      new THREE.Vector3(side * 2.02, floorY + 2.5, 1.02),
    ];
    addTube(root, M.woodDark, pts, 0.026, 8, 4, true);
    addBox(root, M.woodDark, 0.16, 0.26, 0.05, side * 1.98, floorY + 2.35, 1.04, 0, 0, side * 0.12, false);
  }

  addBox(root, M.woodDark, 1.6, 0.42, 0.055, 0, beamY, 1.135, 0, 0, 0, true);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.34), M.plaqueInner);
  plaque.position.set(0, beamY, 1.165);
  plaque.receiveShadow = true;
  root.add(plaque);

  // Hanging scroll, console, qin table and cushions.
  addCylinder(root, M.woodDark, 0.018, 0.018, 0.72, 6, 0, 2.72, -1.005, 0, 0, Math.PI / 2, false);
  addCylinder(root, M.woodDark, 0.022, 0.022, 0.78, 6, 0, 1.29, -1.0, 0, 0, Math.PI / 2, false);
  const scroll = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.4), M.scroll);
  scroll.position.set(0, 2.01, -1.0);
  scroll.receiveShadow = true;
  root.add(scroll);

  addBox(root, M.woodDark, 2.55, 0.07, 0.42, -0.2, 0.95, -0.76, 0, 0, 0, true);
  for (const leg of [-1.05, 0.65]) {
    addBox(root, M.woodDark, 0.06, 0.55, 0.34, leg, 0.66, -0.76, 0, 0, 0, false);
  }
  addCylinder(root, M.celadon, 0.09, 0.14, 0.3, 12, -0.95, 1.13, -0.76, 0, 0, 0, true);
  addCylinder(root, M.celadon, 0.035, 0.05, 0.08, 8, -0.95, 1.31, -0.76, 0, 0, 0, false);
  addTube(
    root,
    M.bamboo,
    [
      new THREE.Vector3(-0.97, 1.27, -0.76),
      new THREE.Vector3(-0.9, 1.55, -0.74),
      new THREE.Vector3(-0.78, 1.72, -0.71),
    ],
    0.012,
    8,
    4,
    false
  );
  addBox(root, M.darkMetal, 0.22, 0.08, 0.18, 0.08, 1.02, -0.76, 0, 0.2, 0, true);
  addBox(root, M.darkMetal, 0.3, 0.04, 0.22, 0.55, 1.0, -0.76, 0, -0.15, 0, true);
  addBox(root, M.cushion, 0.34, 0.055, 0.26, 0.53, 1.04, -0.76, 0, 0.1, 0, true);

  addBox(root, M.woodDark, 1.8, 0.07, 0.62, 0.12, 0.76, 0.16, 0, 0, 0, true);
  for (const [lx, lz] of [[-0.72, -0.14], [0.9, -0.14], [-0.72, 0.46], [0.9, 0.46]]) {
    addBox(root, M.woodDark, 0.06, 0.4, 0.06, lx, 0.56, lz, 0, 0, 0, false);
  }
  addBox(root, M.woodDark, 1.42, 0.07, 0.28, 0.1, 0.84, 0.16, 0, 0.02, 0, true);
  for (let i = 0; i < 7; i++) {
    addBox(root, M.plaque, 1.28, 0.006, 0.006, 0.1, 0.879, 0.1 + i * 0.024, 0, 0, 0, false);
  }
  const cushionGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.13, 16);
  for (const [cx, cz] of [[-0.62, 0.18], [0.86, 0.18]]) {
    const cushion = new THREE.Mesh(cushionGeo, M.cushion);
    cushion.position.set(cx, floorY + 0.07, cz + 0.5);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    root.add(cushion);
  }

  addCylinder(root, M.woodDark, 0.008, 0.008, 0.54, 4, 0, 2.72, 0.28, 0, 0, 0, false);
  addLantern(root, M, new THREE.Vector3(0, 2.52, 0.28), 0.66, lanterns, true, 5.2, 1.4);
  addLantern(root, M, new THREE.Vector3(-1.72, 2.56, 1.24), 0.72, lanterns, false, 0, 1.25);
  addLantern(root, M, new THREE.Vector3(1.72, 2.56, 1.24), 0.72, lanterns, false, 0, 1.25);

  addStudyRoof(root, M, eaveY);

  return root;
}

function buildInnerCourt(M, lanterns) {
  const group = new THREE.Group();
  const { zBack, wallHeight } = INNER_COURT;

  const groundMat = M.ground.clone();
  groundMat.color.set(0x939a82);
  groundMat.map = M.ground.map.clone();
  groundMat.map.repeat.set(2.2, 0.8);
  groundMat.map.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.8), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.01, -9.2);
  ground.receiveShadow = true;
  group.add(ground);

  // Side walls close the second court.
  for (const side of [-1, 1]) {
    addBox(group, M.plinth, 0.46, 0.28, 5.9, side * 12, 0.14, -9.15, 0, 0, 0, true);
    const sideWall = addBox(group, M.wallInner, 0.32, 3.5, 5.7, side * 12, 1.75, -9.15, 0, 0, 0, true);
    sideWall.receiveShadow = true;
    addWallCoping(group, M, side * 12, 3.52, -9.15, 5.9, false);
  }

  group.add(buildCourtPaving(M));

  // The plaque over the moon gate also reads from the inner side.
  addBox(group, M.woodDark, 1.38, 0.42, 0.075, MOON_GATE.x, 3.02, WALL_Z - 0.2, 0, 0, 0, true);
  const innerPlaque = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.33), M.plaqueGate);
  innerPlaque.rotation.y = Math.PI;
  innerPlaque.position.set(MOON_GATE.x, 3.02, WALL_Z - 0.245);
  innerPlaque.receiveShadow = true;
  group.add(innerPlaque);

  // A quieter rear wall with a circular window.
  const backZ = zBack;
  addBox(group, M.plinth, 24, 0.26, 0.34, 0, 0.13, backZ + 0.28, 0, 0, 0, true);
  const shape = buildWallFace(24, wallHeight, [
    { type: 'circle', x: 1.8, y: 2.28, r: 0.82 },
  ]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -0.16);
  const wall = new THREE.Mesh(geo, M.wallInner);
  wall.position.z = backZ;
  shadow(wall, true, true);
  group.add(wall);
  addWallCoping(group, M, 0, wallHeight + 0.02, backZ, 24.2);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.92, 48), M.darkStone);
  ring.position.set(1.8, 2.28, backZ + 0.18);
  group.add(ring);
  const ringBack = ring.clone();
  ringBack.position.z = backZ - 0.18;
  ringBack.rotation.y = Math.PI;
  group.add(ringBack);

  group.add(buildBasin(M));
  group.add(buildStoneLantern(M, lanterns));
  group.add(buildStoneTable(M));
  group.add(buildCourtRocks(M));
  group.add(buildStudy(M, lanterns));

  return group;
}

/* -------------------------------------------------------------------------- */
/*                                 Props                                      */
/* -------------------------------------------------------------------------- */

function buildStoneBridge(M) {
  const group = new THREE.Group();
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.4, 0.08, 4.6),
    new THREE.Vector3(8.2, 0.12, 2.8),
    new THREE.Vector3(7.8, 0.15, 1.05),
    new THREE.Vector3(7.2, 0.17, -0.55),
    new THREE.Vector3(6.65, 0.17, -1.45),
  ]);
  const dummy = new THREE.Object3D();
  const count = 9;
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.stone, count);
  slabs.castShadow = true;
  slabs.receiveShadow = true;
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const p = bridgeCurve.getPoint(t);
    const tangent = bridgeCurve.getTangent(t);
    dummy.position.set(p.x, 0.08 + Math.sin(t * Math.PI) * 0.03, p.z);
    dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    dummy.scale.set(1.0 + (i % 3) * 0.08, 0.085, 0.48);
    dummy.updateMatrix();
    slabs.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.17, 0.03, 0.56 + (i % 4) * 0.035);
    slabs.setColorAt(i, color);
  }
  if (slabs.instanceColor) slabs.instanceColor.needsUpdate = true;
  group.add(slabs);
  return group;
}

function buildWaterPot(M) {
  const group = new THREE.Group();
  group.position.set(-6.45, 0, -3.55);
  const profile = [
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.44, 0.08),
    new THREE.Vector2(0.5, 0.34),
    new THREE.Vector2(0.44, 0.56),
    new THREE.Vector2(0.47, 0.61),
    new THREE.Vector2(0.4, 0.64),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), M.pot);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 30),
    new THREE.MeshStandardMaterial({ color: 0x304b46, roughness: 0.15, metalness: 0.1 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.57;
  group.add(water);

  for (let i = 0; i < 4; i++) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.12 + (i % 2) * 0.04, 18), M.lotusPad);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = i * 1.7;
    pad.position.set(Math.sin(i * 1.8) * 0.17, 0.58 + i * 0.001, Math.cos(i * 1.8) * 0.16);
    group.add(pad);
  }
  addCylinder(group, M.grass, 0.006, 0.009, 0.42, 5, 0.06, 0.78, 0.02, 0.16, 0, 0.1, false);
  return group;
}

function buildWallLantern(M, lanterns) {
  const group = new THREE.Group();
  const x = -1.55;
  const y = 2.53;
  const z = WALL_Z + 0.2;
  addBox(group, M.woodDark, 0.08, 0.8, 0.08, x, y - 0.2, z, 0, 0, 0, true);
  addBox(group, M.woodDark, 0.08, 0.07, 0.85, x, y + 0.16, z + 0.4, 0, 0, 0, true);
  addTube(
    group,
    M.woodDark,
    [
      new THREE.Vector3(x, y + 0.16, z + 0.8),
      new THREE.Vector3(x, y + 0.02, z + 0.86),
      new THREE.Vector3(x, y - 0.12, z + 0.82),
    ],
    0.018,
    8,
    4,
    true
  );
  addLantern(group, M, new THREE.Vector3(x, y - 0.35, z + 0.83), 0.6, lanterns, true, 7, 1.0);
  return group;
}

function buildDistantCanopies(M) {
  const group = new THREE.Group();
  const layers = [
    { x: -9.2, z: -13.2, y: 4.85, sx: 12.5, sy: 7.2, mat: M.canopy },
    { x: 2.0, z: -14.6, y: 5.25, sx: 14.5, sy: 8.0, mat: M.canopyLight },
    { x: 10.6, z: -12.3, y: 4.66, sx: 9.8, sy: 6.1, mat: M.canopy },
    { x: -15.5, z: -9.8, y: 4.2, sx: 8.2, sy: 5.4, mat: M.canopyLight },
  ];
  for (const layer of layers) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(layer.sx, layer.sy), layer.mat);
    plane.position.set(layer.x, layer.y, layer.z);
    group.add(plane);
  }
  return group;
}

function buildSideWalls(M) {
  const group = new THREE.Group();
  const make = (x) => {
    const segment = new THREE.Group();
    const wallMesh = addBox(segment, M.wall, 0.34, 3.05, 19.2, x, 1.52, 2.8, 0, 0, 0, true);
    wallMesh.receiveShadow = true;
    addWallCoping(segment, M, x, 3.08, 2.8, 19.2, false);
    return segment;
  };
  group.add(make(-14.1), make(14.1));
  return group;
}

/* -------------------------------------------------------------------------- */

export function buildArchitecture(M) {
  const group = new THREE.Group();
  const lanterns = [];

  const ground = buildGround(M);
  group.add(ground.group);
  group.add(buildMainWall(M));
  group.add(buildInnerCourt(M, lanterns));
  group.add(buildWaterPot(M));
  group.add(buildStoneBridge(M));
  group.add(buildPavilion(M, lanterns));
  group.add(buildWallLantern(M, lanterns));
  group.add(buildDistantCanopies(M));
  group.add(buildSideWalls(M));

  return {
    group,
    lanterns,
    pondSamples: ground.pondSamples,
  };
}
