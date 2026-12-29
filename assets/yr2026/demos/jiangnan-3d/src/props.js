// 动态点缀：灯笼（摇曳）、光晕、炊烟、飞鸟白鹭、风筝、柳絮桃瓣、细雨、水车、夜间灯光池
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, Ctx, T, V3 } from './batch.js';
import { RNG, lerp } from './util.js';
import { rz, rzd, terrainHeight, BANK } from './world.js';

export const shared = { uTime: { value: 0 }, uNight: { value: 0 }, uRain: { value: 0 }, uCam: { value: new THREE.Vector3() }, uPixel: { value: 1 } };

// ---------------- 灯笼 ----------------
export function buildLanterns(scene, list, tex) {
  const prof = [[0.001, 0.36], [0.07, 0.36], [0.07, 0.31], [0.2, 0.27], [0.28, 0.14], [0.3, 0], [0.28, -0.14], [0.2, -0.27], [0.07, -0.31], [0.07, -0.36], [0.001, -0.36]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(prof, 14).toNonIndexed();
  const tassel = new THREE.ConeGeometry(0.05, 0.35, 5).translate(0, -0.52, 0).toNonIndexed();
  const string = new THREE.CylinderGeometry(0.008, 0.008, 0.5, 3).translate(0, 0.6, 0).toNonIndexed();
  for (const g of [tassel, string]) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.02);
  }
  const geo = mergeGeometries([body, tassel, string]);
  geo.translate(0, -0.85, 0); // 挂点在原点
  const mat = new THREE.MeshStandardMaterial({ map: tex.lantern, emissive: 0xffffff, emissiveMap: tex.lantern, emissiveIntensity: 0.3, roughness: 0.6 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(0.0);
          #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
          #endif
          float ph = ip.x * 0.71 + ip.z * 0.53;
          float a = sin(uTime * 1.6 + ph) * 0.07 + sin(uTime * 2.7 + ph * 2.0) * 0.03;
          float c = cos(a), s = sin(a);
          transformed.yz = vec2(c * transformed.y - s * transformed.z, s * transformed.y + c * transformed.z);
          float b = cos(uTime * 1.3 + ph) * 0.05;
          transformed.xy = vec2(cos(b) * transformed.x - sin(b) * transformed.y, sin(b) * transformed.x + cos(b) * transformed.y);
        }`);
  };
  mat.customProgramCacheKey = () => 'lantern';
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const col = new THREE.Color();
  const worldPos = [];
  list.forEach((l, i) => {
    const P = l.p.isVector3 ? l.p : new THREE.Vector3(...l.p);
    p.set(P.x, P.y + 0.85 * l.s, P.z + rz(P.x));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan(rzd(P.x)) * -1 + i);
    s.setScalar(l.s);
    m.compose(p, q, s);
    im.setMatrixAt(i, m);
    col.set(l.type === 1 ? 0xffe0a0 : 0xffffff);
    im.setColorAt(i, col);
    worldPos.push(new THREE.Vector3(p.x, p.y - 0.85 * l.s, p.z));
  });
  im.castShadow = false;
  im.receiveShadow = false;
  im.computeBoundingSphere();
  scene.add(im);
  // 光晕点精灵
  const gpos = new Float32Array(worldPos.length * 3), gsz = new Float32Array(worldPos.length);
  worldPos.forEach((v, i) => {
    gpos.set([v.x, v.y, v.z], i * 3);
    gsz[i] = list[i].s * 2.6;
  });
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  gg.setAttribute('aSize', new THREE.BufferAttribute(gsz, 1));
  const gmat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex.glow }, uTime: shared.uTime, uNight: shared.uNight, uPixel: shared.uPixel },
    vertexShader: /* glsl */ `
      attribute float aSize; uniform float uTime; uniform float uPixel; varying float vF;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        float fl = 0.85 + 0.15 * sin(uTime * 7.0 + position.x * 3.1) * sin(uTime * 4.3 + position.z);
        vF = fl;
        gl_PointSize = aSize * fl * uPixel * 600.0 / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uNight; varying float vF;
      void main(){
        vec4 t = texture2D(uTex, gl_PointCoord);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * t.a * uNight * 1.4 * vF, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Points(gg, gmat);
  glow.frustumCulled = false;
  glow.renderOrder = 5;
  scene.add(glow);
  return { mesh: im, mat, glow, positions: worldPos };
}

// 夜间灯光池：把少量点光源放到离相机最近的灯笼处
export class LightPool {
  constructor(scene, positions, n = 8) {
    this.positions = positions;
    this.lights = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffa860, 0, 16, 1.6);
      l.castShadow = false;
      scene.add(l);
      this.lights.push(l);
    }
    this.timer = 0;
  }
  update(dt, cam, night) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4;
      const sorted = this.positions
        .map((p) => ({ p, d: p.distanceToSquared(cam) }))
        .sort((a, b) => a.d - b.d);
      const chosen = [];
      for (const s of sorted) {
        if (chosen.length >= this.lights.length) break;
        if (chosen.some((c) => c.distanceToSquared(s.p) < 25)) continue;
        chosen.push(s.p);
      }
      this.lights.forEach((l, i) => {
        if (chosen[i]) l.position.copy(chosen[i]).add(new THREE.Vector3(0, -0.3, 0));
      });
    }
    for (const l of this.lights) l.intensity = night * 7;
  }
}

// ---------------- 通用粒子着色器 ----------------
function particleMaterial(texture, vs, fs, blending = THREE.NormalBlending) {
  return new THREE.ShaderMaterial({
    uniforms: { uTex: { value: texture }, ...shared, uColor: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: vs,
    fragmentShader: fs,
    transparent: true,
    depthWrite: false,
    blending,
  });
}

// 炊烟
export function buildSmoke(scene, sources, tex) {
  const per = 14;
  const n = sources.length * per;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 2);
  sources.forEach((s, i) => {
    for (let k = 0; k < per; k++) {
      const j = i * per + k;
      pos.set([s.x, s.y, s.z + rz(s.x)], j * 3);
      seed.set([k / per, (i * 13.37) % 1], j * 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  const mat = particleMaterial(
    tex.smoke,
    /* glsl */ `
    attribute vec2 aSeed; uniform float uTime; uniform float uPixel; uniform float uRain; varying float vA;
    void main(){
      float age = fract(uTime * 0.05 + aSeed.x + aSeed.y);
      vec3 p = position;
      p.y += age * 14.0;
      p.x += age * age * 9.0 + sin(age * 6.0 + aSeed.y * 20.0) * 0.8;
      p.z += sin(age * 4.0 + aSeed.y * 9.0) * 1.2;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = smoothstep(0.0, 0.12, age) * (1.0 - age) * (1.0 - age) * 0.2 * (1.0 - uRain * 0.6);
      gl_PointSize = (1.5 + age * 7.0) * uPixel * 600.0 / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
    /* glsl */ `
    uniform sampler2D uTex; uniform float uNight; varying float vA;
    void main(){
      vec4 t = texture2D(uTex, gl_PointCoord);
      vec3 c = mix(vec3(0.86,0.87,0.88), vec3(0.25,0.27,0.32), uNight);
      gl_FragColor = vec4(c, t.a * vA);
    }`
  );
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = 4;
  scene.add(pts);
  return pts;
}

// 柳絮 / 桃花瓣：围绕相机漂浮
export function buildPetals(scene, tex, count = 900) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3);
  const r = new RNG(5);
  for (let i = 0; i < count; i++) {
    pos.set([r.range(0, 1), r.range(0, 1), r.range(0, 1)], i * 3);
    seed.set([r.next(), r.next(), r.chance(0.45) ? 1 : 0], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const mat = particleMaterial(
    tex.petal,
    /* glsl */ `
    attribute vec3 aSeed; uniform float uTime; uniform vec3 uCam; uniform float uPixel; uniform float uRain; varying float vA; varying float vPink; varying float vRot;
    void main(){
      vec3 box = vec3(70.0, 22.0, 70.0);
      vec3 p = position * box;
      p.x += uTime * (0.8 + aSeed.x * 0.8);
      p.y -= uTime * (0.25 + aSeed.y * 0.3) * (1.0 + uRain * 6.0);
      p.z += sin(uTime * 0.3 + aSeed.x * 10.0) * 3.0;
      p.x += sin(uTime * 0.9 + aSeed.y * 30.0) * 0.8;
      vec3 base = uCam - box * 0.5;
      p = base + mod(p - base, box);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = (1.0 - uRain) * smoothstep(0.0, 6.0, -mv.z) * (1.0 - smoothstep(25.0, 34.0, -mv.z));
      vPink = aSeed.z;
      vRot = uTime * (1.0 + aSeed.x * 2.0) + aSeed.y * 6.28;
      gl_PointSize = (vPink > 0.5 ? 0.13 : 0.1) * uPixel * 600.0 / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
    /* glsl */ `
    uniform sampler2D uTex; uniform float uNight; varying float vA; varying float vPink; varying float vRot;
    void main(){
      vec2 c = gl_PointCoord - 0.5;
      float cs = cos(vRot), sn = sin(vRot);
      c = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y) + 0.5;
      vec4 t = texture2D(uTex, c);
      vec3 col = vPink > 0.5 ? vec3(1.0, 0.72, 0.8) : vec3(0.97, 0.97, 0.92);
      col *= mix(1.0, 0.35, uNight);
      gl_FragColor = vec4(col, t.a * vA * 0.9);
    }`
  );
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  scene.add(pts);
  return pts;
}

// 细雨
export function buildRain(scene, count = 9000) {
  const pos = new Float32Array(count * 6), seed = new Float32Array(count * 2);
  const r = new RNG(9);
  for (let i = 0; i < count; i++) {
    const x = r.next(), y = r.next(), z = r.next();
    pos.set([x, y, z, x, y, z], i * 6);
    seed.set([0, 1], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      attribute float aEnd; uniform float uTime; uniform vec3 uCam; varying float vA;
      void main(){
        vec3 box = vec3(60.0, 34.0, 60.0);
        vec3 p = position * box;
        p.y -= uTime * 14.0 + position.x * 40.0;
        p.x -= uTime * 1.8;
        vec3 base = uCam - vec3(box.x * 0.5, 12.0, box.z * 0.5);
        p = base + mod(p - base, box);
        p += vec3(0.08, 0.55, 0.0) * aEnd;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(1.0, 4.0, -mv.z) * (1.0 - smoothstep(20.0, 30.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uRain; uniform float uNight; varying float vA;
      void main(){ gl_FragColor = vec4(mix(vec3(0.75,0.8,0.85), vec3(0.3,0.35,0.45), uNight), vA * uRain * 0.35); }`,
    transparent: true,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  lines.layers.set(1);
  scene.add(lines);
  return lines;
}

// ---------------- 飞鸟 ----------------
function birdGeo(span, white) {
  const pos = [
    // 身体
    0, 0, 0.35, -0.06, 0, -0.3, 0.06, 0, -0.3,
    0, 0.06, 0.1, -0.05, 0, -0.2, 0.05, 0, -0.2,
    // 左翼
    -0.04, 0, 0.12, -span, 0.02, -0.05, -0.04, 0, -0.12,
    // 右翼
    0.04, 0, 0.12, 0.04, 0, -0.12, span, 0.02, -0.05,
  ];
  const wing = [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.computeVertexNormals();
  return g;
}
export class Birds {
  constructor(scene) {
    const r = new RNG(21);
    this.flocks = [];
    const mkMat = (color, freq) => {
      const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = shared.uTime;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aWing; uniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float ph = 0.0;
            #ifdef USE_INSTANCING
            ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
            #endif
            transformed.y += aWing * sin(uTime * ${freq.toFixed(1)} + ph) * abs(transformed.x) * 0.9;`);
      };
      m.customProgramCacheKey = () => 'bird' + freq;
      return m;
    };
    // 燕子
    const swallows = { n: 36, mesh: new THREE.InstancedMesh(birdGeo(0.32, false), mkMat(0x22252a, 16), 36), birds: [], kind: 'swallow' };
    for (let i = 0; i < swallows.n; i++) swallows.birds.push({ cx: r.range(-200, 150), cz: r.range(-40, 40), rad: r.range(10, 30), h: r.range(5, 16), sp: r.range(0.35, 0.7) * (r.chance(0.5) ? 1 : -1), ph: r.range(0, 6.28), wob: r.range(0.5, 2) });
    // 白鹭
    const egrets = { n: 10, mesh: new THREE.InstancedMesh(birdGeo(0.95, true), mkMat(0xf4f4f0, 5), 10), birds: [], kind: 'egret' };
    for (let i = 0; i < egrets.n; i++) egrets.birds.push({ off: i, ph: r.range(0, 1) });
    for (const f of [swallows, egrets]) {
      f.mesh.frustumCulled = false;
      f.mesh.castShadow = true;
      scene.add(f.mesh);
      this.flocks.push(f);
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
  }
  update(t) {
    const m = this._m, q = this._q, e = this._e, p = this._p, s = this._s;
    for (const f of this.flocks) {
      f.birds.forEach((b, i) => {
        let x, y, z, yaw, bank = 0;
        if (f.kind === 'swallow') {
          const a = t * b.sp + b.ph;
          x = b.cx + Math.cos(a) * b.rad + Math.sin(a * 2.3) * 4;
          z = b.cz + Math.sin(a) * b.rad * 0.6;
          y = BANK + b.h + Math.sin(a * b.wob * 3) * 2;
          const dx = -Math.sin(a) * b.rad * b.sp, dz = Math.cos(a) * b.rad * 0.6 * b.sp;
          yaw = Math.atan2(dx, dz);
          bank = -Math.sign(b.sp) * 0.5;
        } else {
          // 一行白鹭：沿河向西北飞去
          const L = 900;
          const u = ((t * 9 + b.ph * 30) % L) - L / 2;
          x = 380 - (u + L / 2) - b.off * 3.2;
          z = -40 - (u + L / 2) * 0.12 + b.off * 2.4 * ((b.off % 2) ? 1 : -1) * 0.5 + b.off * 1.5;
          y = 38 + Math.sin(t * 0.5 + b.off) * 1.5 + b.off * 0.4;
          yaw = Math.atan2(-1, -0.12);
          s.setScalar(1.3);
        }
        e.set(0, yaw, bank, 'YXZ');
        q.setFromEuler(e);
        p.set(x, y, z + (f.kind === 'swallow' ? rz(x) : 0));
        m.compose(p, q, f.kind === 'egret' ? s.setScalar(1.3) : s.setScalar(1));
        f.mesh.setMatrixAt(i, m);
      });
      f.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---------------- 风筝 ----------------
export class Kites {
  constructor(scene) {
    this.items = [];
    const cols = [0xd84a3a, 0x3a6ad8, 0xe8c040];
    const spots = [[230, 70], [270, -80], [205, 95]];
    spots.forEach(([x, z], i) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0, -0.6, 0, 0, 0, -1.1, 0, 0.6, 0, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      const kite = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: cols[i], side: THREE.DoubleSide }));
      const lineG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const line = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: 0x666666, transparent: true, opacity: 0.5 }));
      const tailG = new THREE.BufferGeometry().setFromPoints(new Array(8).fill(0).map(() => new THREE.Vector3()));
      const tail = new THREE.Line(tailG, new THREE.LineBasicMaterial({ color: cols[i] }));
      scene.add(kite, line, tail);
      const base = new THREE.Vector3(x, terrainHeight(x, z) + 1.2, z + rz(x));
      this.items.push({ kite, line, tail, base, ph: i * 2.1 });
    });
  }
  update(t) {
    for (const k of this.items) {
      const p = k.base.clone().add(new THREE.Vector3(-18 + Math.sin(t * 0.3 + k.ph) * 4, 26 + Math.sin(t * 0.5 + k.ph) * 3, Math.cos(t * 0.23 + k.ph) * 5));
      k.kite.position.copy(p);
      k.kite.rotation.set(0.3, Math.sin(t * 0.4 + k.ph) * 0.3 + 1.2, Math.sin(t * 0.8 + k.ph) * 0.25);
      const lp = k.line.geometry.attributes.position;
      lp.setXYZ(0, k.base.x, k.base.y, k.base.z);
      lp.setXYZ(1, p.x, p.y - 1, p.z);
      lp.needsUpdate = true;
      const tp = k.tail.geometry.attributes.position;
      for (let i = 0; i < 8; i++) tp.setXYZ(i, p.x + i * 0.5, p.y - 1.1 - i * 0.45, p.z + Math.sin(t * 3 + i * 0.8) * 0.4 * (i / 8));
      tp.needsUpdate = true;
    }
  }
}

// ---------------- 水车 ----------------
export function buildWaterwheel(scene, spec, registry) {
  const b = new Batch({ warp: false });
  const c = new Ctx(b);
  const R = spec.R;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    c.beam('woodLight', V3(0, 0, 0), V3(Math.cos(a) * R, Math.sin(a) * R, 0), 0.1, 0.1, 0xa08060);
    c.box('woodLight', Math.cos(a) * R, Math.sin(a) * R, 0, 0.1, 0.6, 1.0, 0x9a7a58, { rz: a });
  }
  for (const sz of [-0.5, 0.5]) c.add('woodLight', new THREE.TorusGeometry(R, 0.08, 4, 28), T(0, 0, sz), 0x8a6a4a);
  const g = new THREE.Group();
  for (const p of b.mergeAll(registry)) {
    const m = new THREE.Mesh(p.geometry, p.material);
    m.castShadow = true;
    g.add(m);
  }
  g.position.set(spec.x, spec.y, spec.z + rz(spec.x));
  g.rotation.y = -Math.atan(rzd(spec.x));
  const wrap = new THREE.Group();
  scene.add(g);
  return { update: (dt) => (g.children.forEach((ch) => (ch.rotation.z -= dt * 0.35))) };
}

// ---------------- 伞（静态，合入批次） ----------------
export function addUmbrellas(ctx, list) {
  for (const u of list) {
    const c = ctx.child(u.p.x, u.p.y, u.p.z, 0);
    c.cyl('woodLight', 0, 0, 0, 0.04, 2.5, 5, 0x8a7050);
    const g = new THREE.ConeGeometry(u.r, 0.55, 18, 1, true);
    c.add('cloth', g, T(0, 2.55, 0), u.color);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      c.beam('woodDark', V3(0, 2.82, 0), V3(Math.cos(a) * u.r, 2.28, Math.sin(a) * u.r), 0.025, 0.025);
    }
  }
}
