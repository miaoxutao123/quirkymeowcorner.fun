// 天空与光照：昼夜更替、日月、星空、流云、烟雨
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';

const skyVS = /* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;
const skyFS = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uGround, uSunColor, uSunDir, uMoonDir;
  uniform float uNight, uCloud, uTime, uRain, uEnv;
  varying vec3 vDir;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
  void main(){
    vec3 d = normalize(vDir);
    float y = d.y;
    float t = clamp(y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(t, 0.55));
    col = mix(col, uGround, smoothstep(0.0, -0.25, y));
    // 太阳
    float sd = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(sd, 900.0) * 30.0 * (1.0 - uEnv * 0.97) + pow(sd, 12.0) * 0.35 + pow(sd, 3.0) * 0.12) * (1.0 - uRain * 0.9);
    // 月亮
    float md = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.9, 0.93, 1.0) * (smoothstep(0.9993, 0.9996, md) * 2.2 + pow(md, 60.0) * 0.12) * uNight * (1.0 - uRain);
    // 星空
    if (uNight > 0.01 && y > 0.0) {
      vec2 sp = d.xz / (d.y + 0.3) * 160.0;
      vec2 c = floor(sp);
      float h = h21(c);
      float star = step(0.985, h) * smoothstep(0.5, 0.0, length(fract(sp) - 0.5)) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 50.0));
      col += vec3(star) * uNight * (1.0 - uRain) * smoothstep(0.0, 0.2, y);
    }
    // 云
    if (y > -0.02) {
      vec2 uv = d.xz / (y + 0.12) * 1.6 + vec2(uTime * 0.006, uTime * 0.002);
      float n = fbm(uv * 1.3);
      float cov = mix(0.62, 0.3, uCloud);
      float cl = smoothstep(cov, cov + 0.3, n) * smoothstep(-0.02, 0.2, y);
      vec3 cc = mix(vec3(1.0), uSunColor * 0.8 + uHorizon * 0.4, 0.4 + 0.3 * (1.0 - t));
      cc = mix(cc, vec3(0.55, 0.58, 0.62), uRain * 0.7);
      cc *= mix(1.0, 0.12, uNight);
      col = mix(col, cc, cl * (0.8 + 0.2 * uCloud));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// 关键帧（小时 -> 参数）
const KEYS = [
  { h: 0, zen: 0x070a18, hor: 0x1b2234, sun: 0x000000, si: 0, hemi: 0.22, fog: 0x1b2234, fogD: 0.0022, exp: 1.05 },
  { h: 4.8, zen: 0x0d1428, hor: 0x2e3448, sun: 0x000000, si: 0, hemi: 0.25, fog: 0x2c3244, fogD: 0.0024, exp: 1.0 },
  { h: 6.0, zen: 0x46618f, hor: 0xe8a888, sun: 0xff9a60, si: 0.9, hemi: 0.45, fog: 0xc8b0a8, fogD: 0.0032, exp: 0.95 },
  { h: 7.5, zen: 0x6a90c8, hor: 0xe8dcd0, sun: 0xffd2a0, si: 2.2, hemi: 0.7, fog: 0xd8dcdc, fogD: 0.0022, exp: 0.9 },
  { h: 10, zen: 0x5b8fd2, hor: 0xdbe6ee, sun: 0xfff2e0, si: 3.0, hemi: 0.85, fog: 0xd4e0e8, fogD: 0.0015, exp: 0.85 },
  { h: 14, zen: 0x5b8ed0, hor: 0xdfe7ec, sun: 0xfff4e8, si: 3.0, hemi: 0.85, fog: 0xd6e0e6, fogD: 0.0015, exp: 0.85 },
  { h: 16.8, zen: 0x6186bd, hor: 0xecdcc4, sun: 0xffd8a8, si: 2.5, hemi: 0.75, fog: 0xe0d8cc, fogD: 0.0017, exp: 0.88 },
  { h: 18.2, zen: 0x3e4f80, hor: 0xf29a62, sun: 0xff7a40, si: 1.4, hemi: 0.5, fog: 0xd8a080, fogD: 0.0022, exp: 0.95 },
  { h: 19.3, zen: 0x19224a, hor: 0x6a4a62, sun: 0x000000, si: 0, hemi: 0.3, fog: 0x4a3c50, fogD: 0.0024, exp: 1.05 },
  { h: 20.5, zen: 0x080c1c, hor: 0x1e2538, sun: 0x000000, si: 0, hemi: 0.22, fog: 0x1e2538, fogD: 0.0022, exp: 1.05 },
  { h: 24, zen: 0x070a18, hor: 0x1b2234, sun: 0x000000, si: 0, hemi: 0.22, fog: 0x1b2234, fogD: 0.0022, exp: 1.05 },
];
const cA = new THREE.Color(), cB = new THREE.Color();
function lerpColor(a, b, t, out) {
  cA.set(a);
  cB.set(b);
  return out.copy(cA).lerp(cB, t);
}

export class Atmosphere {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.uniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color(0x707868) },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 },
      uCloud: { value: 0.3 },
      uTime: { value: 0 },
      uRain: { value: 0 },
      uEnv: { value: 0 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(4500, 48, 24),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    const sc = this.sun.shadow.camera;
    sc.left = -110;
    sc.right = 110;
    sc.top = 110;
    sc.bottom = -110;
    sc.near = 10;
    sc.far = 900;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xcfe0f0, 0x6a6048, 0.8);
    scene.add(this.hemi);
    this.fog = new THREE.FogExp2(0xd4e0e8, 0.0016);
    scene.fog = this.fog;
    this.state = { night: 0, sunDir: new THREE.Vector3(), sunColor: new THREE.Color(), horizon: new THREE.Color(), rain: 0 };
    this.rain = 0;
    this.rainTarget = 0;
  }

  setShadowSize(n) {
    if (!n) {
      this.sun.castShadow = false;
      return;
    }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(n, n);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
  }

  update(hour, dt, focus, time) {
    this.rain += clamp(this.rainTarget - this.rain, -dt * 0.25, dt * 0.25);
    const rain = this.rain;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = clamp((hour - a.h) / (b.h - a.h), 0, 1);
    const s = t * t * (3 - 2 * t);
    const U = this.uniforms;
    lerpColor(a.zen, b.zen, s, U.uZenith.value);
    lerpColor(a.hor, b.hor, s, U.uHorizon.value);
    lerpColor(a.sun, b.sun, s, U.uSunColor.value);
    const si = lerp(a.si, b.si, s);
    const hemiI = lerp(a.hemi, b.hemi, s);
    const fogC = lerpColor(a.fog, b.fog, s, new THREE.Color());
    const fogD = lerp(a.fogD, b.fogD, s);
    const exp = lerp(a.exp, b.exp, s);
    // 太阳轨迹：东升（+x）南中（+z）西落（-x）
    const th = ((hour - 6) / 12) * Math.PI;
    const elev = 1.05;
    const sunDir = new THREE.Vector3(Math.cos(th), Math.sin(th) * Math.sin(elev), Math.sin(th) * Math.cos(elev) * 0.9 + 0.12).normalize();
    const moonDir = new THREE.Vector3(-Math.cos(th) * 0.8, -Math.sin(th) * 0.9 + 0.15, 0.35).normalize();
    if (moonDir.y < 0.12) moonDir.y = 0.12;
    moonDir.normalize();
    U.uSunDir.value.copy(sunDir);
    U.uMoonDir.value.copy(moonDir);
    const night = 1 - smoothstep(-0.12, 0.08, sunDir.y);
    U.uNight.value = night;
    U.uTime.value = time;
    U.uRain.value = rain;
    U.uCloud.value = lerp(0.3, 1.0, rain);
    // 雨天压暗
    const grey = new THREE.Color(0x9aa2a8).multiplyScalar(lerp(1, 0.18, night));
    U.uZenith.value.lerp(grey, rain * 0.75);
    U.uHorizon.value.lerp(grey.clone().multiplyScalar(1.08), rain * 0.7);
    fogC.lerp(new THREE.Color(0xa8b0b4).multiplyScalar(lerp(1, 0.2, night)), rain * 0.8);
    U.uGround.value.copy(fogC).multiplyScalar(0.8);

    // 光照：白天用日光，夜晚用月光
    const useMoon = sunDir.y < 0.02;
    const L = useMoon ? moonDir : sunDir;
    const lightColor = useMoon ? new THREE.Color(0x8ea6d8) : U.uSunColor.value.clone();
    const intensity = useMoon ? 0.42 * night : si * smoothstep(0.0, 0.12, sunDir.y);
    this.sun.color.copy(lightColor);
    this.sun.intensity = intensity * (1 - rain * 0.72);
    this.sun.position.copy(focus).addScaledVector(L, 400);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    // 阴影相机按纹素对齐，减少闪烁
    this.hemi.color.copy(U.uZenith.value).lerp(new THREE.Color(0xffffff), 0.45);
    this.hemi.groundColor.set(0x6a6048).multiplyScalar(lerp(1, 0.3, night));
    this.hemi.intensity = hemiI * (1 + rain * 0.2) * (this.hemiScale || 1);
    this.fog.color.copy(fogC);
    this.fog.density = fogD * (1 + rain * 2.2);
    this.renderer.toneMappingExposure = exp;
    Object.assign(this.state, { night, rain, hour });
    this.state.sunDir.copy(L);
    this.state.sunColor.copy(lightColor).multiplyScalar(this.sun.intensity / 3);
    this.state.horizon.copy(fogC);
    this.state.skyZenith = U.uZenith.value;
  }

  // 以天空为光源的环境光照（IBL），随时辰与天气刷新
  initEnvironment(renderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    const envUniforms = { ...this.uniforms, uEnv: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: envUniforms, vertexShader: skyVS, fragmentShader: skyFS, side: THREE.BackSide, depthWrite: false });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat));
    // 远处地面的反光
    const g = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a6250 }));
    g.position.y = -8;
    this.envGround = g;
    this.envScene.add(g);
    this.envHour = -99;
    this.envRain = -1;
    this.envTimer = 0;
    this.envRT = null;
  }
  updateEnvironment(hour, every, dt) {
    if (!this.pmrem) return;
    this.envTimer -= dt;
    let dh = Math.abs(hour - this.envHour);
    dh = Math.min(dh, 24 - dh);
    if ((dh < every && Math.abs(this.rain - this.envRain) < 0.08) || this.envTimer > 0) return;
    this.envTimer = 0.4;
    this.envHour = hour;
    this.envRain = this.rain;
    this.envGround.material.color.copy(this.fog.color).multiplyScalar(0.55);
    const rt = this.pmrem.fromScene(this.envScene, 0, 1, 500);
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.9;
    this.hemiScale = 0.45;
  }

  follow(cam) {
    this.dome.position.copy(cam.position);
  }
}
