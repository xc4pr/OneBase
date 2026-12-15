// The OneBase monolith: the "1" of the logo on a square base plate, built from ice blocks with glowing edges.
// The same outline drives the wireframe on the loading screen (see the README).
import * as THREE from "three";
import { NOISE, FOG } from "./glsl.js";

const ICE_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * (instanceMatrix * vec4(position, 1.0));
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const ICE_FRAGMENT = /* glsl */ `
${NOISE}
${FOG}
uniform vec3 uMoonDir;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec2 uRange;
uniform float uGlow;
uniform float uTime;
uniform float uOpacity;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fres = pow(1.0 - facing, 2.2);
  float h = clamp((vWorld.y - uRange.x) / (uRange.y - uRange.x), 0.0, 1.0);
  vec3 tint = mix(uColorA, uColorB, clamp(h + 0.18 * sin(uTime * 0.5 + vWorld.y * 0.9), 0.0, 1.0));
  vec3 q = vWorld * 0.9 + v * 0.6;
  float ice = fbm(q + vec3(0.0, uTime * 0.03, 0.0));
  float veins = smoothstep(0.035, 0.0, abs(snoise(q * 1.7)) - 0.01);
  vec3 body = vec3(0.012, 0.024, 0.05) + vec3(0.03, 0.08, 0.13) * (0.5 + ice);
  vec3 col = body + tint * (fres * (0.55 + 1.6 * uGlow) + veins * 0.35 * (0.4 + uGlow));
  col += tint * uGlow * 0.12;
  vec3 r = reflect(-v, n);
  col += vec3(0.55, 0.75, 1.0) * pow(max(dot(r, uMoonDir), 0.0), 36.0) * 0.9;
  float a = uOpacity * (0.5 + 0.5 * fres);
  gl_FragColor = vec4(fogMix(col, vWorld), a);
}`;

const EDGE_VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const EDGE_FRAGMENT = /* glsl */ `
${FOG}
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec2 uRange;
uniform float uGlow;
uniform float uTime;
uniform float uOpacity;
varying vec3 vWorld;
void main() {
  float h = clamp((vWorld.y - uRange.x) / (uRange.y - uRange.x), 0.0, 1.0);
  float pulse = 0.5 + 0.5 * sin(uTime * 1.2 - vWorld.y * 1.4);
  vec3 col = mix(uColorA, uColorB, h) * (1.1 + 0.6 * pulse + 2.4 * uGlow);
  gl_FragColor = vec4(col * fogKeep(vWorld) * uOpacity, 1.0);
}`;

export function iceMaterial(shared, range) {
  const uniforms = {
    ...shared.fog,
    uMoonDir: shared.moonDir,
    uTime: shared.time,
    uColorA: { value: new THREE.Color(0x4ae5fd) },
    uColorB: { value: new THREE.Color(0xcf6bff) },
    uRange: { value: new THREE.Vector2(range[0], range[1]) },
    uGlow: { value: 0.3 },
    uOpacity: { value: 0.92 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, defines: { FBM_OCT: shared.fbm }, vertexShader: ICE_VERTEX, fragmentShader: ICE_FRAGMENT, transparent: true, depthWrite: false });
  return mat;
}

export function edgeMaterial(shared, range) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared.fog,
      uTime: shared.time,
      uColorA: { value: new THREE.Color(0x4ae5fd) },
      uColorB: { value: new THREE.Color(0xcf6bff) },
      uRange: { value: new THREE.Vector2(range[0], range[1]) },
      uGlow: { value: 0.3 },
      uOpacity: { value: 1 },
    },
    vertexShader: EDGE_VERTEX,
    fragmentShader: EDGE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// Outline of the "1" (x right, y up). The loading-screen wireframe uses the same numbers.
function onePieces() {
  const top = new THREE.Shape();
  top.moveTo(-0.62, 3.62);
  top.lineTo(0.62, 3.62);
  top.lineTo(0.62, 5.1);
  top.quadraticCurveTo(0.62, 5.42, 0.3, 5.42);
  top.lineTo(-0.42, 5.42);
  top.lineTo(-1.66, 4.47);
  top.quadraticCurveTo(-1.9, 4.2, -1.5, 3.98);
  top.lineTo(-1.32, 3.86);
  top.lineTo(-0.62, 4.38);
  top.closePath();
  const rect = (y0, y1) => {
    const s = new THREE.Shape();
    s.moveTo(-0.62, y0);
    s.lineTo(0.62, y0);
    s.lineTo(0.62, y1);
    s.lineTo(-0.62, y1);
    s.closePath();
    return s;
  };
  return [top, rect(1.82, 3.58), rect(0.02, 1.78)];
}

function blockGeometry(shape) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10 });
  geo.translate(0, 0, -0.5);
  return geo;
}

function plateGeometries() {
  const plate = new THREE.BoxGeometry(5.6, 0.5, 5.6);
  plate.translate(0, -0.25, 0);
  const ring = new THREE.Shape();
  ring.moveTo(-2.8, -2.8);
  ring.lineTo(2.8, -2.8);
  ring.lineTo(2.8, 2.8);
  ring.lineTo(-2.8, 2.8);
  ring.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-2.35, -2.35);
  hole.lineTo(-2.35, 2.35);
  hole.lineTo(2.35, 2.35);
  hole.lineTo(2.35, -2.35);
  hole.closePath();
  ring.holes.push(hole);
  const rim = new THREE.ExtrudeGeometry(ring, { depth: 0.24, bevelEnabled: false });
  rim.rotateX(-Math.PI / 2);
  return [plate, rim];
}

// Instanced meshes are used only so that ICE_VERTEX can be shared with the hall shards (instanceMatrix).
function solid(geo, mat) {
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.renderOrder = 2;
  return mesh;
}

export function createMonolith(shared) {
  const group = new THREE.Group();
  const ice = iceMaterial(shared, [-0.5, 5.5]);
  const edges = edgeMaterial(shared, [-0.5, 5.5]);
  const blocks = [];
  const add = (geos) => {
    const box = new THREE.Box3();
    for (const g of geos) {
      g.computeBoundingBox();
      box.union(g.boundingBox);
    }
    const c = box.getCenter(new THREE.Vector3());
    const block = new THREE.Group();
    for (const g of geos) {
      g.translate(-c.x, -c.y, -c.z);
      block.add(solid(g, ice));
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), edges);
      e.renderOrder = 1;
      block.add(e);
    }
    block.position.copy(c);
    block.userData.home = c.clone();
    group.add(block);
    blocks.push(block);
  };
  for (const shape of onePieces()) add([blockGeometry(shape)]);
  add(plateGeometries());

  // Camera-relative drift directions (x right, y up, z towards the camera), mapped in update().
  const drift = [
    new THREE.Vector3(-1.9, 1.7, 0.4),
    new THREE.Vector3(2.3, 0.5, -0.6),
    new THREE.Vector3(-1.6, -0.3, 1.1),
    new THREE.Vector3(0.5, 0.45, -1.4),
  ];
  const spin = [new THREE.Vector3(0.2, 0.5, 0.35), new THREE.Vector3(-0.3, 0.4, -0.2), new THREE.Vector3(0.25, -0.35, 0.3), new THREE.Vector3(0.12, 0.2, -0.1)];
  const tmp = new THREE.Vector3();

  return {
    group,
    blocks,
    center: new THREE.Vector3(0, 2.6, 0),
    update(s) {
      ice.uniforms.uGlow.value = s.glow;
      edges.uniforms.uGlow.value = s.glow;
      ice.uniforms.uOpacity.value = 0.92 * s.solid;
      edges.uniforms.uOpacity.value = s.solid;
      const k = s.drift;
      blocks.forEach((b, i) => {
        tmp.copy(drift[i]);
        const x = tmp.x, y = tmp.y, z = tmp.z;
        tmp.copy(s.right).multiplyScalar(x).addScaledVector(s.up, y).addScaledVector(s.back, z);
        b.position.copy(b.userData.home).addScaledVector(tmp, k * 1.35);
        b.position.y += Math.sin(s.time * 0.8 + i * 1.7) * 0.12 * k;
        b.rotation.set(spin[i].x * k, spin[i].y * k, spin[i].z * k);
      });
    },
    // World position above a block, for the HUD tags.
    anchor(i, out) {
      return out.copy(blocks[i].position).add(tmp.set(0, i === 3 ? 0.7 : 0.9, 0));
    },
  };
}
