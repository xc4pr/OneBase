// Neon ring that draws itself open in front of the monolith; the camera flies through it into the hall.
import * as THREE from "three";

const RING_VERTEX = /* glsl */ `
varying vec2 vRing;
void main() {
  vRing = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RING_FRAGMENT = /* glsl */ `
uniform float uReveal;
uniform float uGlow;
uniform float uTime;
uniform float uDir;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
varying vec2 vRing;
void main() {
  float a = atan(vRing.y, vRing.x) * uDir;
  float u = fract((a + 1.5708) / 6.28318);
  if (u > uReveal) discard;
  float head = smoothstep(uReveal - 0.08, uReveal, u) * step(uReveal, 0.999);
  vec3 col = mix(mix(uColorA, uColorB, smoothstep(0.0, 0.5, u)), uColorC, smoothstep(0.5, 1.0, u));
  col *= 1.1 + uGlow * 1.4 + head * 2.5 + 0.3 * sin(uTime * 3.0 + u * 30.0);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createPortal(shared) {
  const group = new THREE.Group();
  const make = (radius, tube, dir) => {
    const uniforms = {
      uReveal: { value: 0 },
      uGlow: { value: 0 },
      uTime: shared.time,
      uDir: { value: dir },
      uColorA: { value: new THREE.Color(0x4ae5fd) },
      uColorB: { value: new THREE.Color(0x5b8cff) },
      uColorC: { value: new THREE.Color(0xe54ffc) },
    };
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 12, 220),
      new THREE.ShaderMaterial({ uniforms, vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    mesh.renderOrder = 5;
    group.add(mesh);
    return { mesh, uniforms };
  };
  const rings = [make(2.6, 0.05, 1), make(2.95, 0.018, -1), make(2.3, 0.012, 1)];

  const haloUniforms = { uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0x3a9fd0) } };
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float ring = exp(-pow((d - 0.58) / 0.12, 2.0));
          float core = smoothstep(0.6, 0.0, d) * 0.04;
          gl_FragColor = vec4(uColor * (ring * 0.6 + core) * uAlpha, 1.0);
        }`,
    })
  );
  halo.renderOrder = 4;
  group.add(halo);

  return {
    group,
    place(position, lookAt) {
      group.position.copy(position);
      group.lookAt(lookAt);
    },
    update(s) {
      group.visible = s.open > 0.001;
      rings.forEach((r, i) => {
        r.uniforms.uReveal.value = Math.min(1, s.open * (1 + i * 0.15));
        r.uniforms.uGlow.value = s.glow;
        r.mesh.rotation.z = s.time * (i === 1 ? -0.25 : 0.15) * (i + 1);
      });
      haloUniforms.uAlpha.value = s.open * (0.12 + 0.3 * s.glow);
      group.scale.setScalar(0.85 + 0.15 * s.open);
    },
  };
}
