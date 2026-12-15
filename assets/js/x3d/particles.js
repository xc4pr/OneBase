// Particle sculpture of the vault hall. Every shape is a point cloud sampled from an extruded SVG icon
// (MeshSurfaceSampler); the vertex shader morphs between two shapes with a per-particle delay and swirl.
import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { FOG } from "./glsl.js";

export function sampleIcon(d, n, size) {
  const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
  const shapes = svg.paths.flatMap((p) => p.toShapes());
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: 3.2, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.3, bevelSegments: 1, curveSegments: 10 });
  geo.center();
  geo.scale(size / 24, -size / 24, size / 24);
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
  const out = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    sampler.sample(v);
    out[i * 3] = v.x;
    out[i * 3 + 1] = v.y;
    out[i * 3 + 2] = v.z;
  }
  geo.dispose();
  return out;
}

export function scatterCloud(n, r0, r1) {
  const out = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.randomDirection().multiplyScalar(r0 + Math.pow(Math.random(), 0.7) * (r1 - r0));
    v.y *= 0.6;
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

// Unit ring in the xy plane, slightly thick, for the closing scene.
export function ringCloud(n) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const g = (Math.random() + Math.random() + Math.random() - 1.5) * 0.05;
    const r = 1 + g + (Math.random() < 0.12 ? (Math.random() - 0.5) * 0.25 : 0);
    out.set([Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.06], i * 3);
  }
  return out;
}

const VERTEX = /* glsl */ `
attribute vec3 aTo;
attribute vec4 aRand;
uniform float uMix;
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform float uSwirl;
uniform float uBreath;
uniform vec4 uFromX;
uniform vec4 uToX;
uniform float uFromRot;
uniform float uToRot;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
varying vec3 vColor;
varying vec3 vWorld;
varying float vA;
vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
void main() {
  float st = aRand.x * 0.45;
  float m = smoothstep(st, st + 0.55, uMix);
  vec3 a = rotY(position, uFromRot) * uFromX.w + uFromX.xyz;
  vec3 b = rotY(aTo, uToRot) * uToX.w + uToX.xyz;
  vec3 p = mix(a, b, m);
  float k = sin(m * 3.14159);
  vec3 sw = vec3(sin(aRand.w * 6.28 + uTime * 0.7 + p.y * 0.5), cos(aRand.z * 6.28 + uTime * 0.6 + p.x * 0.5), sin(aRand.y * 6.28 + uTime * 0.5 + p.z * 0.5));
  p += sw * k * uSwirl;
  p += uBreath * 0.035 * vec3(sin(uTime * 1.3 + aRand.w * 20.0), cos(uTime * 1.1 + aRand.z * 20.0), sin(uTime * 0.9 + aRand.y * 20.0));
  vWorld = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(64.0, uSize * (0.55 + aRand.y * 0.9) * uScale / -mv.z);
  float h = clamp((p.y - mix(uFromX.y, uToX.y, m)) / (3.0 * mix(uFromX.w, uToX.w, m)) + 0.5, 0.0, 1.0);
  vColor = mix(uColorA, uColorB, clamp(h * 0.8 + aRand.z * 0.35, 0.0, 1.0));
  if (aRand.w > 0.955) vColor = uColorC;
  vA = 0.55 + 0.45 * aRand.z;
}`;

const FRAGMENT = /* glsl */ `
${FOG}
uniform float uAlpha;
varying vec3 vColor;
varying vec3 vWorld;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor * a * a * vA * uAlpha * (0.25 + 0.75 * fogKeep(vWorld)), 1.0);
}`;

export function createSculpture(tier, shared, shapes) {
  const n = tier.particles;
  const geo = new THREE.BufferGeometry();
  const from = new THREE.BufferAttribute(shapes[0], 3);
  const to = new THREE.BufferAttribute(shapes[1], 3);
  from.setUsage(THREE.DynamicDrawUsage);
  to.setUsage(THREE.DynamicDrawUsage);
  const rand = new Float32Array(n * 4);
  for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
  geo.setAttribute("position", from);
  geo.setAttribute("aTo", to);
  geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
  const uniforms = {
    ...shared.fog,
    uTime: shared.time,
    uScale: shared.pointScale,
    uMix: { value: 0 },
    uSize: { value: tier.particleSize },
    uSwirl: { value: 1 },
    uBreath: { value: 1 },
    uAlpha: { value: 0 },
    uFromX: { value: new THREE.Vector4(0, 0, 0, 1) },
    uToX: { value: new THREE.Vector4(0, 0, 0, 1) },
    uFromRot: { value: 0 },
    uToRot: { value: 0 },
    uColorA: { value: new THREE.Color(0x4ae5fd) },
    uColorB: { value: new THREE.Color(0xcf6bff) },
    uColorC: { value: new THREE.Color(0xe54ffc).multiplyScalar(1.6) },
  };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  points.frustumCulled = false;
  points.renderOrder = 6;
  let pair = -1;

  return {
    points,
    count: n,
    // pos: continuous shape position (2.4 = 40 % from shape 2 to 3); place(i, out) gives { center, scale, rot } of shape i
    update(pos, place, s) {
      const last = shapes.length - 1;
      const i = Math.min(last - 1, Math.max(0, Math.floor(pos)));
      if (i !== pair) {
        from.array = shapes[i];
        to.array = shapes[i + 1];
        from.needsUpdate = true;
        to.needsUpdate = true;
        pair = i;
      }
      const f = place(i), t = place(i + 1);
      uniforms.uFromX.value.set(f.center.x, f.center.y, f.center.z, f.scale);
      uniforms.uToX.value.set(t.center.x, t.center.y, t.center.z, t.scale);
      uniforms.uFromRot.value = f.rot;
      uniforms.uToRot.value = t.rot;
      uniforms.uMix.value = Math.min(1, Math.max(0, pos - i));
      uniforms.uAlpha.value = s.alpha;
      uniforms.uSwirl.value = s.swirl;
      uniforms.uBreath.value = s.breath;
      points.visible = s.alpha > 0.001;
    },
    setDrawCount(c) {
      geo.setDrawRange(0, Math.min(n, c));
    },
  };
}
