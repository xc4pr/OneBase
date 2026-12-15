// Postprocessing: bloom, then one final pass with chromatic aberration (only when uCA > 0),
// a light flash for the portal cuts, tone mapping (Khronos PBR Neutral), sRGB, vignette and film grain.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uCA: { value: 0 },
    uGrain: { value: 0.045 },
    uVignette: { value: 0.55 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(0.55, 0.9, 1.0) },
    uExposure: { value: 1 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uCA;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uExposure;
    varying vec2 vUv;
    // Highlight part of Khronos PBR Neutral only: dark night colours pass through unchanged.
    vec3 neutral(vec3 color) {
      const float startCompression = 0.76;
      const float desaturation = 0.15;
      float peak = max(color.r, max(color.g, color.b));
      if (peak < startCompression) return color;
      const float d = 1.0 - startCompression;
      float newPeak = 1.0 - d * d / (peak + d - startCompression);
      color *= newPeak / peak;
      float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
      return mix(color, vec3(newPeak), g);
    }
    vec3 toSRGB(vec3 c) {
      c = max(c, 0.0);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }
    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      vec2 d = vUv - 0.5;
      vec3 col;
      if (uCA > 0.001) {
        vec2 off = d * uCA * (0.004 + dot(d, d) * 0.05);
        col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }
      col *= uExposure;
      col += uFlashColor * uFlash * 2.5;
      col = toSRGB(neutral(col));
      float v = smoothstep(0.95, 0.25, length(d * vec2(1.0, 0.85)));
      col *= mix(1.0, v, uVignette);
      col += (hash(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, tier) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: tier.samples });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (tier.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.8, 0.55, 0.62);
    const setSize = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => setSize(Math.max(1, Math.round(w * tier.bloomScale)), Math.max(1, Math.round(h * tier.bloomScale)));
    composer.addPass(bloom);
  }
  const final = new ShaderPass(FinalShader);
  composer.addPass(final);
  const u = final.uniforms;

  return {
    composer,
    setSize(w, h, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      u.uRes.value.set(w * dpr, h * dpr);
    },
    set(s) {
      u.uTime.value = s.time;
      u.uCA.value = s.ca;
      u.uFlash.value = s.flash;
      u.uExposure.value = s.exposure;
      u.uVignette.value = s.vignette;
      if (bloom) bloom.strength = s.bloom;
    },
    dropBloom() {
      if (!bloom) return false;
      bloom.enabled = false;
      bloom = null;
      return true;
    },
    render(dt) {
      composer.render(dt);
    },
  };
}
