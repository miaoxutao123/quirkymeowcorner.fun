// 水面：平面反射 + 程序化波纹 + 船行涟漪 + 雨点涟漪 + 岸边湿痕
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const vertexShader = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vRefl;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_vertex>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vRefl = textureMatrix * vec4(position, 1.0);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec3 color;
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform float uRain;
  uniform float uNight;
  uniform float uReflect;
  uniform vec4 uBoats[16];
  uniform int uBoatCount;
  varying vec4 vRefl;
  varying vec3 vWorld;
  #include <common>
  #include <fog_pars_fragment>
  #include <logdepthbuf_pars_fragment>

  float rzf(float x) { return 10.0 * sin(x * 0.006) + 3.5 * sin(x * 0.017 + 1.0); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
  }
  vec2 dwave(vec2 p, vec2 d, float k, float a, float s) {
    float ph = dot(d, p) * k + uTime * s;
    return d * (a * k * cos(ph));
  }
  vec2 waveGrad(vec2 p) {
    vec2 g = vec2(0.0);
    g += dwave(p, normalize(vec2(1.0, 0.25)), 1.3, 0.030, 1.3);
    g += dwave(p, normalize(vec2(0.7, -0.7)), 2.1, 0.018, 1.9);
    g += dwave(p, normalize(vec2(-0.3, 1.0)), 3.3, 0.010, 2.6);
    g += dwave(p, normalize(vec2(0.9, 0.5)), 5.1, 0.006, 3.1);
    g += dwave(p, normalize(vec2(-0.8, 0.3)), 7.9, 0.004, 4.0);
    // 细碎噪声
    float e = 0.15;
    vec2 q = p * 1.7 + vec2(uTime * 0.25, uTime * 0.1);
    float n0 = vnoise(q), nx = vnoise(q + vec2(e, 0.0)), nz = vnoise(q + vec2(0.0, e));
    g += vec2(nx - n0, nz - n0) / e * 0.025;
    return g;
  }
  vec2 rainRipple(vec2 p) {
    vec2 g = vec2(0.0);
    for (int L = 0; L < 2; L++) {
      vec2 sp = p * 1.4 + float(L) * 17.3;
      vec2 cell = floor(sp);
      vec2 f = fract(sp);
      float h = h21(cell + float(L));
      vec2 c = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.6 + 0.2;
      float t = fract(uTime * 0.9 + h);
      vec2 d = f - c;
      float r = length(d);
      float ring = sin((r - t * 0.45) * 60.0) * exp(-abs(r - t * 0.45) * 18.0) * (1.0 - t);
      g += (r > 0.001 ? d / r : vec2(0.0)) * ring * 0.35;
    }
    return g * uRain;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = vWorld.xz;
    float dist = length(cameraPosition - vWorld);
    vec2 g = waveGrad(p) * mix(1.0, 0.35, smoothstep(40.0, 260.0, dist));
    float foam = 0.0;
    for (int i = 0; i < 16; i++) {
      if (i >= uBoatCount) break;
      vec4 b = uBoats[i];
      vec2 d = p - b.xy;
      vec2 dir = vec2(cos(b.z), sin(b.z));
      float along = dot(d, dir);
      float across = dot(d, vec2(-dir.y, dir.x));
      float hl = b.w * 0.5;
      // 船体周围的波纹
      vec2 e = vec2(along / (hl + 0.5), across / 1.8);
      float rr = length(e);
      float rWorld = max(0.0, rr - 1.0) * 2.5;
      float amp = exp(-rWorld * 0.35) * step(0.9, rr);
      vec2 rad = normalize(d + 1e-4);
      g += rad * cos(rWorld * 3.2 - uTime * 5.0) * amp * 0.18;
      // 尾迹
      float back = -(along + hl);
      if (back > 0.0) {
        float w = exp(-back * 0.06) * smoothstep(0.8 + back * 0.32, 0.0, abs(across));
        foam += w * 0.25;
        g += vec2(-dir.y, dir.x) * sign(across) * sin(abs(across) * 5.0 - back * 1.5 + uTime * 3.0) * w * 0.12;
      }
      foam += exp(-rWorld * 1.6) * step(0.9, rr) * 0.35;
    }
    g += rainRipple(p);

    vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 V = normalize(cameraPosition - vWorld);
    float ndv = max(dot(N, V), 0.0);
    float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);

    vec4 rc = vRefl;
    rc.xy += N.xz * 0.9 * min(1.0, 18.0 / max(dist, 1.0)) * rc.w * 0.12;
    vec3 refl = texture2DProj(tDiffuse, rc).rgb;

    float cz = vWorld.z - rzf(vWorld.x);
    float edge = smoothstep(10.9, 8.0, abs(cz));
    vec3 body = mix(uShallow, uDeep, edge);
    float refAmt = clamp(uReflect * (0.42 + 0.58 * fres), 0.0, 0.96);
    vec3 col = mix(body, refl * color, refAmt);
    // 岸边暗线
    col *= mix(0.72, 1.0, smoothstep(10.95, 10.3, abs(cz)) + step(12.0, abs(cz)));
    // 高光
    vec3 R = reflect(-V, N);
    float spec = pow(max(dot(R, uSunDir), 0.0), 380.0) * 3.0 + pow(max(dot(R, uSunDir), 0.0), 40.0) * 0.08;
    col += uSunColor * spec * (1.0 - uRain * 0.85);
    col = mix(col, vec3(0.85, 0.88, 0.9) * mix(1.0, 0.15, uNight), clamp(foam, 0.0, 0.6));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function buildWater(renderer, quality) {
  const scale = quality === 'ultra' ? 1.0 : quality === 'high' ? 0.7 : quality === 'medium' ? 0.42 : 0.3;
  const w = Math.max(256, Math.floor(window.innerWidth * renderer.getPixelRatio() * scale));
  const h = Math.max(256, Math.floor(window.innerHeight * renderer.getPixelRatio() * scale));
  const geo = new THREE.PlaneGeometry(5200, 5200);
  const reflector = new Reflector(geo, { textureWidth: w, textureHeight: h, clipBias: 0.002, multisample: quality === 'ultra' || quality === 'high' ? 4 : 0 });
  const tm = reflector.material.uniforms.textureMatrix.value;
  const rt = reflector.getRenderTarget();
  reflector.material.dispose();
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      color: { value: new THREE.Color(0.92, 0.95, 0.95) },
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uDeep: { value: new THREE.Color(0x2c4a44) },
      uShallow: { value: new THREE.Color(0x4f6a5c) },
      uRain: { value: 0 },
      uNight: { value: 0 },
      uReflect: { value: 1 },
      uBoats: { value: new Array(16).fill(0).map(() => new THREE.Vector4()) },
      uBoatCount: { value: 0 },
    },
  ]);
  uniforms.tDiffuse.value = rt.texture;
  uniforms.textureMatrix.value = tm;
  reflector.material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, fog: true });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = 0;
  reflector.renderOrder = 0;
  reflector.resize = (sc = scale) => {
    rt.setSize(Math.max(256, Math.floor(window.innerWidth * renderer.getPixelRatio() * sc)), Math.max(256, Math.floor(window.innerHeight * renderer.getPixelRatio() * sc)));
  };
  return reflector;
}
