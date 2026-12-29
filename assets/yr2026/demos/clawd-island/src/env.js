// 天空、海水、云、海鸥、粒子 —— 纯 three.js 程序化生成
import * as THREE from 'three';

// ---------------------------------------------------------------- 天空球
export function createSky() {
  const uniforms = {
    top: { value: new THREE.Color('#5fb4ec') },
    horizon: { value: new THREE.Color('#ffe9c9') },
    bottom: { value: new THREE.Color('#9fd8ee') },
    sunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.6).normalize() },
    sunColor: { value: new THREE.Color('#fff2cf') },
    night: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `
      uniform vec3 top, horizon, bottom, sunColor, sunDir; uniform float night; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = vDir.y;
        vec3 c = y > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.55, y), 0.7)) : mix(horizon, bottom, smoothstep(0.0, -0.2, y));
        float s = max(dot(vDir, normalize(sunDir)), 0.0);
        c += sunColor * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25);
        // 星星
        vec3 q = floor(vDir * 220.0);
        float st = step(0.9975, hash(q)) * smoothstep(0.05, 0.3, y) * night;
        c += vec3(st) * (0.6 + 0.4 * hash(q + 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------- 海水 (基于地形高度图着色浅滩与浪花)
export function createWater(hm) {
  const n = hm.n + 1;
  const bytes = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) bytes[i] = Math.max(0, Math.min(255, Math.round((hm.data[i] + 4) / 9 * 255)));
  const tex = new THREE.DataTexture(bytes, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    time: { value: 0 },
    hmap: { value: null },
    hsize: { value: hm.size },
    shallow: { value: new THREE.Color('#5fe0d6') },
    deep: { value: new THREE.Color('#1f7fb8') },
    sunDir: { value: new THREE.Vector3(-0.5, 0.6, -0.6).normalize() },
    sunColor: { value: new THREE.Color('#fff2cf') },
    night: { value: 0 },
  }]);
  uniforms.hmap.value = tex;
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, fog: true, depthWrite: false,
    vertexShader: `
      uniform float time; varying vec3 vW; varying vec3 vN;
      #include <fog_pars_vertex>
      float wave(vec2 p){ return sin(p.x*0.35+time*1.1)*0.06 + sin(p.y*0.42-time*0.9)*0.05 + sin((p.x+p.y)*0.9+time*1.7)*0.02; }
      void main(){
        vec3 p = position; vec4 w = modelMatrix * vec4(p,1.0);
        float h = wave(w.xz); w.y += h;
        float e = 0.1;
        vN = normalize(vec3(-(wave(w.xz+vec2(e,0.))-h)/e, 1.0, -(wave(w.xz+vec2(0.,e))-h)/e));
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D hmap; uniform float hsize, time, night; uniform vec3 shallow, deep, sunDir, sunColor;
      varying vec3 vW; varying vec3 vN;
      #include <fog_pars_fragment>
      void main(){
        vec2 uv = (vW.xz + hsize) / (2.0*hsize);
        float th = -4.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) th = texture2D(hmap, uv).r * 9.0 - 4.0;
        float depth = vW.y - th;
        vec3 col = mix(shallow, deep, smoothstep(0.0, 2.6, depth));
        float foamBand = smoothstep(0.35, 0.0, depth);
        float ripple = smoothstep(0.55, 1.0, sin(depth*14.0 - time*2.4)*0.5+0.5) * smoothstep(1.0, 0.2, depth);
        float foam = clamp(foamBand + ripple*0.55, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vW);
        vec3 H = normalize(V + normalize(sunDir));
        float spec = pow(max(dot(normalize(vN), H), 0.0), 120.0) * 1.6;
        float fres = pow(1.0 - max(dot(V, vec3(0,1,0)), 0.0), 3.0);
        col = mix(col, vec3(0.85,0.95,1.0), fres*0.35);
        col = mix(col, vec3(1.0), foam*0.85);
        col += sunColor * spec;
        col *= mix(1.0, 0.35, night);
        float alpha = mix(0.55, 0.92, smoothstep(0.0, 1.2, depth));
        alpha = max(alpha, foam);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(600, 600, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------- 云
export function createClouds() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.15 });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let c = 0; c < 11; c++) {
    const cl = new THREE.Group();
    const k = 3 + (Math.random() * 4 | 0);
    for (let i = 0; i < k; i++) {
      const m = new THREE.Mesh(geo, mat);
      const s = 2 + Math.random() * 2.5;
      m.scale.set(s, s * 0.7, s);
      m.position.set(i * 2.6 - k * 1.3 + Math.random(), Math.random() * 1.2, Math.random() * 2 - 1);
      cl.add(m);
    }
    const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 60;
    cl.position.set(Math.cos(a) * r, 26 + Math.random() * 14, Math.sin(a) * r);
    cl.userData.speed = 0.4 + Math.random() * 0.6;
    group.add(cl);
  }
  group.update = (dt) => {
    for (const cl of group.children) {
      cl.position.x += cl.userData.speed * dt;
      if (cl.position.x > 110) cl.position.x = -110;
    }
  };
  return group;
}

// ---------------------------------------------------------------- 海鸥
export function createGulls() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide });
  const wingGeo = new THREE.BoxGeometry(0.9, 0.04, 0.32); wingGeo.translate(0.45, 0, 0);
  const bodyGeo = new THREE.CapsuleGeometry(0.11, 0.4, 3, 6); bodyGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, mat));
    const wl = new THREE.Mesh(wingGeo, mat), wr = new THREE.Mesh(wingGeo, mat);
    wr.scale.x = -1;
    g.add(wl, wr);
    g.userData = { wl, wr, r: 14 + Math.random() * 14, h: 11 + Math.random() * 7, sp: 0.15 + Math.random() * 0.15, ph: Math.random() * 6, cx: Math.random() * 10 - 5, cz: Math.random() * 10 - 5 };
    group.add(g);
  }
  group.update = (t) => {
    for (const g of group.children) {
      const u = g.userData, a = t * u.sp + u.ph;
      g.position.set(u.cx + Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.ph) * 1.2, u.cz + Math.sin(a) * u.r);
      g.rotation.y = -a;
      const f = Math.sin(t * 6 + u.ph) * 0.5;
      u.wl.rotation.z = f; u.wr.rotation.z = -f;
    }
  };
  return group;
}

// ---------------------------------------------------------------- 通用粒子
export class Particles {
  constructor(max = 600, additive = false) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.base = new Float32Array(max);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { scale: { value: 400 } },
      vertexShader: `attribute float size; varying vec3 vC; uniform float scale;
        void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); if(r>0.5) discard; gl_FragColor = vec4(vC, smoothstep(0.5,0.15,r)); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  emit(p, v, color, size, life, grav = -9) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    const c = color.isColor ? color : new THREE.Color(color);
    this.col.set([c.r, c.g, c.b], i * 3);
    this.base[i] = size; this.size[i] = size;
    this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav;
  }
  burst(p, n, { color = '#ffffff', speed = 3, up = 2, size = 0.3, life = 0.8, grav = -9, spread = 1 } = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1;
      const s = speed * (0.4 + Math.random() * 0.6);
      const v = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - e * e) * s * spread, up + e * s * 0.5 + Math.random() * up, Math.sin(a) * Math.sqrt(1 - e * e) * s * spread);
      this.emit(p, v, c, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), grav);
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.vel[i * 3] *= 0.985; this.vel[i * 3 + 2] *= 0.985;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.base[i] * Math.min(1, this.life[i] / this.maxLife[i] * 1.6);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 萤火虫 (夜晚)
export function createFireflies(heightAt, count = 90) {
  const pos = new Float32Array(count * 3), seeds = [];
  for (let i = 0; i < count; i++) {
    let x, z, h;
    do { x = Math.random() * 40 - 20; z = Math.random() * 40 - 20; h = heightAt(x, z); } while (h < 0.6);
    seeds.push({ x, z, y: h + 0.5 + Math.random() * 1.8, p: Math.random() * 10 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#fff3a0', size: 0.16, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.update = (t, night) => {
    mat.opacity = night * (0.75 + Math.sin(t * 3) * 0.2);
    pts.visible = night > 0.02;
    seeds.forEach((s, i) => {
      pos[i * 3] = s.x + Math.sin(t * 0.5 + s.p) * 1.2;
      pos[i * 3 + 1] = s.y + Math.sin(t * 0.9 + s.p * 2) * 0.4;
      pos[i * 3 + 2] = s.z + Math.cos(t * 0.4 + s.p) * 1.2;
    });
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

// ---------------------------------------------------------------- 文字精灵
export function textSprite(text, { fg = '#fff7ea', bg = 'rgba(43,38,34,0.82)', font = 'bold 64px "Cascadia Code", Consolas, "Microsoft YaHei", monospace', w = 0, h = 128, scale = 1.4 } = {}) {
  const auto = !w;   // 自动宽度: 每次重绘都按文字重新量宽度, 底板跟着变长
  const measure = (t) => {
    const m = document.createElement('canvas').getContext('2d'); m.font = font;
    return Math.max(h * 1.6, Math.ceil(m.measureText(t).width + 70));
  };
  if (auto) w = measure(text);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  let tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale * w / h, scale, 1);
  sp.redraw = (t = text, f = fg, b = bg) => {
    if (auto) {
      const nw = measure(t);
      if (nw !== w) {
        // 画布尺寸变了, WebGL 纹理需要重建
        w = nw; c.width = w;
        tex.dispose(); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        mat.map = tex; mat.needsUpdate = true;
        sp.scale.x = sp.scale.y * w / h;
      }
    }
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.fillStyle = b;
    const r = 28;
    g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill();
    g.fillStyle = f; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, w / 2, h / 2 + 4);
    tex.needsUpdate = true;
  };
  sp.redraw();
  return sp;
}
