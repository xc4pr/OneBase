// Three streams of data particles leaving the monolith (problem) and flowing back (solution).
// Each particle runs along a quadratic Bezier; the flow direction and the stream strengths come from world.js.
import * as THREE from "three";
import { FOG } from "./glsl.js";

export function createStreams(tier, shared) {
  const n = tier.streams;
  const pos = new Float32Array(n * 3);
  const data = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    data.set([i % 3, Math.random(), 0.75 + Math.random() * 0.5, Math.random()], i * 4);
    pos.set([(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aData", new THREE.BufferAttribute(data, 4));
  const v3 = () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const uniforms = {
    ...shared.fog,
    uTime: shared.time,
    uScale: shared.pointScale,
    uP0: { value: v3() },
    uP1: { value: v3() },
    uP2: { value: v3() },
    uOn: { value: new THREE.Vector3() },
    uFlow: { value: 0 },
    uColorA: { value: new THREE.Color(0xe54ffc) },
    uColorB: { value: new THREE.Color(0x4ae5fd) },
  };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aData;
        uniform vec3 uP0[3];
        uniform vec3 uP1[3];
        uniform vec3 uP2[3];
        uniform vec3 uOn;
        uniform float uFlow;
        uniform float uTime;
        uniform float uScale;
        varying float vA;
        varying vec3 vWorld;
        varying float vT;
        void main() {
          int k = int(aData.x + 0.5);
          float on = k == 0 ? uOn.x : (k == 1 ? uOn.y : uOn.z);
          float t = fract(aData.y + uFlow * aData.z);
          vec3 a = uP0[k], b = uP1[k], c = uP2[k];
          vec3 p = mix(mix(a, b, t), mix(b, c, t), t);
          float spread = 0.12 + 1.6 * t * t;
          p += position * spread + vec3(0.0, sin(uTime * 2.0 + aData.w * 30.0 + t * 9.0) * 0.12 * t, 0.0);
          vWorld = p;
          vT = t;
          vA = on * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.8, 1.0, t));
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(48.0, (0.05 + 0.05 * aData.w) * uScale / -mv.z) * step(0.001, vA);
        }`,
      fragmentShader: /* glsl */ `
        ${FOG}
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vA;
        varying vec3 vWorld;
        varying float vT;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d);
          vec3 col = mix(uColorB, uColorA, vT) * 1.6;
          gl_FragColor = vec4(col * a * a * vA * fogKeep(vWorld), 1.0);
        }`,
    })
  );
  points.frustumCulled = false;
  points.renderOrder = 4;
  const mid = new THREE.Vector3();

  return {
    points,
    // from: start point, targets: [{ p1, p2 }] in world space
    setPaths(from, targets) {
      targets.forEach((t, i) => {
        uniforms.uP0.value[i].copy(from);
        uniforms.uP1.value[i].copy(t.p1);
        uniforms.uP2.value[i].copy(t.p2);
      });
    },
    update(s) {
      uniforms.uFlow.value = s.flow;
      uniforms.uOn.value.set(s.on[0], s.on[1], s.on[2]);
      points.visible = s.on[0] + s.on[1] + s.on[2] > 0.001;
    },
    // Point on stream i at parameter t, for the HUD tags.
    anchor(i, t, out) {
      const a = uniforms.uP0.value[i], b = uniforms.uP1.value[i], c = uniforms.uP2.value[i];
      mid.lerpVectors(a, b, t);
      return out.lerpVectors(b, c, t).lerp(mid, 1 - t);
    },
  };
}
