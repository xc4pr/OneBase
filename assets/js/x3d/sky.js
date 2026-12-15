// Night sky dome with a faint cyan/violet glow band over the horizon and twinkling stars.
// It follows the camera, so it also shows through the hall's open ceiling.
import * as THREE from "three";

export function createSky(tier, shared) {
  const group = new THREE.Group();
  const uniforms = { uFogColor: shared.fog.uFogColor, uTime: shared.time, uBand: { value: 1 } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor;
        uniform float uTime;
        uniform float uBand;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 top = vec3(0.002, 0.003, 0.009);
          vec3 col = mix(uFogColor, top, smoothstep(-0.02, 0.6, h));
          float ang = atan(d.z, d.x);
          float band = exp(-pow((h - 0.07) / 0.075, 2.0));
          float wave = 0.5 + 0.5 * sin(ang * 3.0 + uTime * 0.04 + sin(ang * 7.0 + uTime * 0.03) * 0.6);
          col += mix(vec3(0.02, 0.22, 0.3), vec3(0.22, 0.06, 0.32), wave) * band * 0.22 * uBand;
          col = mix(col, uFogColor, smoothstep(0.01, -0.08, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  dome.renderOrder = -2;
  group.add(dome);

  const n = tier.stars;
  const pos = new Float32Array(n * 3);
  const rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = 0.03 + Math.pow(Math.random(), 1.6) * 0.97;
    const th = u * Math.PI * 2, y = v, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 450, y * 450, Math.sin(th) * r * 450], i * 3);
    rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));
  const starUniforms = { uTime: shared.time, uPixel: shared.pixel, uAlpha: { value: 1 } };
  const stars = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aRand;
        uniform float uTime;
        uniform float uPixel;
        varying float vA;
        void main() {
          vA = (0.35 + 0.65 * aRand) * (0.65 + 0.35 * sin(uTime * (0.6 + aRand * 2.0) + aRand * 40.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (0.9 + aRand * aRand * 2.2) * uPixel;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * a * vA * uAlpha, 1.0);
        }`,
    })
  );
  stars.renderOrder = -1;
  stars.frustumCulled = false;
  group.add(stars);

  return {
    group,
    update(s, camera) {
      group.position.copy(camera.position);
      uniforms.uBand.value = s.band;
      starUniforms.uAlpha.value = s.stars;
    },
  };
}
