// The vault hall: dark round room with light rings on the floor, an ice pedestal, wall light strips,
// floating ice shards and an open ceiling the camera rises through at the end.
import * as THREE from "three";
import { NOISE, FOG } from "./glsl.js";
import { iceMaterial, edgeMaterial } from "./monolith.js";

const WORLD_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function createHall(tier, shared, origin) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const local = { uOrigin: { value: origin.clone() }, uTime: shared.time, uPulse: { value: 0 } };

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(31, 96),
    new THREE.ShaderMaterial({
      uniforms: { ...shared.fog, ...local },
      vertexShader: WORLD_VERTEX,
      fragmentShader: /* glsl */ `
        ${NOISE}
        ${FOG}
        uniform vec3 uOrigin;
        uniform float uTime;
        uniform float uPulse;
        varying vec3 vWorld;
        void main() {
          vec2 p = vWorld.xz - uOrigin.xz;
          float d = length(p);
          float ang = atan(p.y, p.x);
          vec3 col = vec3(0.008, 0.01, 0.018) + vec3(0.01, 0.014, 0.03) * snoise(vec3(p * 0.5, 0.0));
          float rings = 0.0;
          for (int i = 0; i < 5; i++) {
            float r = 3.4 + float(i) * float(i) * 1.15 + float(i) * 2.2;
            rings += exp(-pow((d - r) / 0.045, 2.0)) * (1.0 - float(i) * 0.15);
          }
          float wave = exp(-pow((d - mod(uTime * 2.4, 30.0)) / 0.9, 2.0)) * 0.6;
          float spokes = smoothstep(0.985, 1.0, cos(ang * 12.0)) * smoothstep(3.0, 6.0, d) * (1.0 - smoothstep(14.0, 26.0, d)) * 0.25;
          vec3 cyan = vec3(0.29, 0.9, 0.99);
          vec3 violet = vec3(0.81, 0.42, 1.0);
          col += mix(cyan, violet, smoothstep(4.0, 20.0, d)) * (rings * (0.55 + uPulse) + spokes + wave * rings * 3.0);
          col += cyan * 0.25 * exp(-d * d * 0.08) * (0.6 + uPulse);
          gl_FragColor = vec4(fogMix(col, vWorld), 1.0);
        }`,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const walls = new THREE.Mesh(
    new THREE.CylinderGeometry(30, 30, 40, 72, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { ...shared.fog, ...local },
      side: THREE.BackSide,
      vertexShader: WORLD_VERTEX,
      fragmentShader: /* glsl */ `
        ${FOG}
        uniform vec3 uOrigin;
        uniform float uTime;
        varying vec3 vWorld;
        varying vec2 vUv;
        void main() {
          float y = vWorld.y - uOrigin.y;
          float strips = smoothstep(0.92, 1.0, abs(sin(vUv.x * 3.14159 * 36.0)));
          float travel = exp(-pow(fract(vUv.y * 2.0 - uTime * 0.08 + floor(vUv.x * 36.0) * 0.37) - 0.5, 2.0) * 60.0);
          float bands = exp(-pow((y - 9.0) / 0.12, 2.0)) + exp(-pow((y - 20.0) / 0.12, 2.0)) * 0.6;
          vec3 col = vec3(0.006, 0.008, 0.016);
          col += vec3(0.2, 0.55, 0.85) * strips * (0.12 + travel * 0.9) * smoothstep(-1.0, 6.0, y);
          col += vec3(0.6, 0.3, 0.95) * bands * 0.5;
          gl_FragColor = vec4(fogMix(col, vWorld), 1.0);
        }`,
    })
  );
  walls.position.y = 20;
  group.add(walls);

  const ceiling = new THREE.Mesh(
    new THREE.RingGeometry(7, 30, 72, 1),
    new THREE.ShaderMaterial({
      uniforms: { ...shared.fog, ...local },
      side: THREE.DoubleSide,
      vertexShader: WORLD_VERTEX,
      fragmentShader: /* glsl */ `
        ${FOG}
        uniform vec3 uOrigin;
        varying vec3 vWorld;
        void main() {
          float d = length(vWorld.xz - uOrigin.xz);
          vec3 col = vec3(0.005, 0.006, 0.012) + vec3(0.3, 0.85, 1.0) * exp(-pow((d - 7.1) / 0.08, 2.0)) * 1.4;
          col += vec3(0.7, 0.35, 1.0) * exp(-pow((d - 12.0) / 0.05, 2.0)) * 0.5;
          gl_FragColor = vec4(fogMix(col, vWorld), 1.0);
        }`,
    })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 28;
  group.add(ceiling);

  const base = origin.y;
  const pedIce = iceMaterial(shared, [base, base + 6]);
  const pedEdges = edgeMaterial(shared, [base - 1, base + 4]);
  const pedGeo = new THREE.CylinderGeometry(2.6, 2.95, 1.1, 64, 1);
  pedGeo.translate(0, 0.55, 0);
  const pedestal = new THREE.InstancedMesh(pedGeo, pedIce, 1);
  pedestal.setMatrixAt(0, new THREE.Matrix4());
  pedestal.renderOrder = 2;
  group.add(pedestal);
  const pedLines = new THREE.LineSegments(new THREE.EdgesGeometry(pedGeo, 30), pedEdges);
  pedLines.renderOrder = 1;
  group.add(pedLines);
  for (const [r, y] of [[2.6, 1.1], [2.95, 0], [3.4, 0.02]]) {
    const ring = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos((i / 128) * Math.PI * 2) * r, y, Math.sin((i / 128) * Math.PI * 2) * r))),
      pedEdges
    );
    group.add(ring);
  }

  const shardCount = tier.shards;
  const shardIce = iceMaterial(shared, [base, base + 14]);
  const shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), shardIce, shardCount);
  shards.renderOrder = 2;
  const seeds = Array.from({ length: shardCount }, (_, i) => ({
    r: 7 + Math.random() * 14,
    a: (i / shardCount) * Math.PI * 2 + Math.random() * 0.4,
    y: 2 + Math.random() * 14,
    s: 0.25 + Math.random() * 0.7,
    w: 0.02 + Math.random() * 0.05,
    spin: new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3),
  }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const e = new THREE.Euler();
  group.add(shards);

  return {
    group,
    center: new THREE.Vector3(0, 4.6, 0).add(origin),
    update(s) {
      local.uPulse.value = s.pulse;
      pedIce.uniforms.uGlow.value = 0.25 + s.pulse * 0.6;
      pedEdges.uniforms.uGlow.value = 0.2 + s.pulse;
      seeds.forEach((d, i) => {
        const a = d.a + s.time * d.w;
        p.set(Math.cos(a) * d.r, d.y + Math.sin(s.time * 0.4 + i) * 0.4, Math.sin(a) * d.r);
        e.set(d.spin.x + s.time * 0.2, d.spin.y + s.time * 0.15, d.spin.z);
        q.setFromEuler(e);
        sc.set(d.s, d.s * 1.6, d.s);
        shards.setMatrixAt(i, m.compose(p, q, sc));
      });
      shards.instanceMatrix.needsUpdate = true;
    },
  };
}
