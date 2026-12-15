// Night alpine ridge: a procedural heightfield (ridged Perlin noise) with the monolith on a flat summit,
// plus drifting mist layers. The grid is denser near the summit where the camera is close.
import * as THREE from "three";
import { NOISE, FOG } from "./glsl.js";

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function perlin(seed) {
  const perm = [...Array(256).keys()];
  let s = seed >>> 0;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const G = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
  const grad = (h, x, y) => G[h & 7][0] * x + G[h & 7][1] * y;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y);
    const xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const u = fade(xf), v = fade(yf);
    const a = lerp(grad(p[p[xi] + yi], xf, yf), grad(p[p[xi + 1] + yi], xf - 1, yf), u);
    const b = lerp(grad(p[p[xi] + yi + 1], xf, yf - 1), grad(p[p[xi + 1] + yi + 1], xf - 1, yf - 1), u);
    return lerp(a, b, v);
  };
}

const n1 = perlin(7);
const n2 = perlin(29);

function ridged(x, y, octaves) {
  let sum = 0, amp = 0.5, freq = 1, prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(n1(x * freq, y * freq) * 1.4);
    n *= n;
    sum += n * amp * prev;
    prev = n;
    freq *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

function fbm(x, y, octaves) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += n2(x * freq, y * freq) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export const SUMMIT = -0.52;

export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const ax = Math.abs(x);
  const crest = SUMMIT - 0.055 * ax + 7 * (ridged(x * 0.035 + 3.1, 0.7, 4) - 0.32) * smooth(10, 30, ax);
  const local = crest - 0.042 * z * z * (1 - 0.35 * smooth(20, 70, ax)) + 2.2 * fbm(x * 0.09, z * 0.09, 3) * smooth(6, 16, d);
  const far = (ridged(x * 0.0105 + 11.3, z * 0.0105 + 5.2, 6) * 78 - 30) * smooth(42, 115, d) - 6 * (1 - smooth(42, 115, d));
  let h = Math.max(local, far, -46 + 3 * fbm(x * 0.02, z * 0.02, 2));
  return lerp(h, SUMMIT, smooth(9.5, 5.5, d));
}

const vertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fragment = /* glsl */ `
${NOISE}
${FOG}
uniform vec3 uMoonDir;
uniform float uGlow;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  float grain = snoise(vWorld * 0.35) * 0.12;
#if FBM_OCT > 2
  grain += snoise(vWorld * 1.7) * 0.05;
#endif
  float snow = smoothstep(0.58, 0.84, n.y + grain);
  vec3 rock = vec3(0.012, 0.016, 0.028);
  vec3 snowCol = vec3(0.095, 0.12, 0.195);
  vec3 base = mix(rock, snowCol, snow);
  float moon = max(dot(n, uMoonDir), 0.0);
  vec3 col = base * (0.22 + 1.15 * moon);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  col += vec3(0.03, 0.07, 0.13) * rim * (0.3 + snow);
  vec3 r = reflect(-v, n);
  vec2 cell = vWorld.xz * 16.0;
  float glint = step(0.996, hash12(floor(cell))) * smoothstep(0.2, 0.0, length(fract(cell) - 0.5));
  col += glint * snow * pow(max(dot(r, uMoonDir), 0.0), 3.0) * vec3(0.7, 0.95, 1.2) * 1.4;
  float d = length(vWorld.xz);
  vec3 pool = mix(vec3(0.05, 0.42, 0.55), vec3(0.32, 0.12, 0.5), 0.5 + 0.5 * sin(uTime * 0.4));
  col += pool * uGlow * 0.14 * (0.35 + snow) / (1.0 + d * d * 0.12);
  gl_FragColor = vec4(fogMix(col, vWorld), 1.0);
}`;

const mistFragment = /* glsl */ `
${NOISE}
${FOG}
uniform float uTime;
uniform float uAlpha;
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vec2 p = vWorld.xz * 0.035;
  float n = fbm(vec3(p + vec2(uTime * 0.012, uTime * 0.006), uTime * 0.02));
  float a = smoothstep(-0.15, 0.6, n);
  float d = length(vWorld.xz);
  a *= smoothstep(5.0, 16.0, d) * (1.0 - smoothstep(110.0, 175.0, d));
  vec3 col = mix(uFogColor * 1.6, vec3(0.10, 0.14, 0.24), 0.4);
  float keep = fogKeep(vWorld);
  gl_FragColor = vec4(col, a * uAlpha * (0.35 + 0.65 * keep));
}`;

export function createTerrain(tier, shared) {
  const group = new THREE.Group();
  const seg = tier.terrain;
  const half = 190;
  const warp = (u) => half * (0.22 * u + 0.78 * u * Math.pow(Math.abs(u), 0.95));
  const count = (seg + 1) * (seg + 1);
  const pos = new Float32Array(count * 3);
  for (let j = 0, k = 0; j <= seg; j++) {
    for (let i = 0; i <= seg; i++, k += 3) {
      const x = warp((i / seg) * 2 - 1);
      const z = warp((j / seg) * 2 - 1);
      pos[k] = x;
      pos[k + 1] = heightAt(x, z);
      pos[k + 2] = z;
    }
  }
  const index = [];
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const uniforms = { ...shared.fog, uMoonDir: shared.moonDir, uGlow: { value: 0.4 }, uTime: shared.time };
  const defines = { FBM_OCT: shared.fbm };
  const ground = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, defines, vertexShader: vertex, fragmentShader: fragment }));
  group.add(ground);

  const mists = [];
  const mistUniforms = { ...shared.fog, uTime: shared.time, uAlpha: { value: 0.5 } };
  const mistMat = new THREE.ShaderMaterial({
    uniforms: mistUniforms,
    defines,
    vertexShader: /* glsl */ `varying vec3 vWorld; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: mistFragment,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < tier.mist; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = [-3.5, -9, -15][i];
    m.renderOrder = 3;
    mists.push(m);
    group.add(m);
  }

  return {
    group,
    update(s) {
      uniforms.uGlow.value = s.glow;
      mistUniforms.uAlpha.value = s.mist;
    },
  };
}
