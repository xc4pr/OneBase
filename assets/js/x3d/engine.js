// Renderer, quality tiers, render loop and frame pacing. The loop smooths the scroll position,
// renders through the postprocessing chain and reports HUD anchors on the bus after every frame.
import * as THREE from "three";
import { timeline } from "./timeline.js";
import { emit, on } from "./bus.js";
import { createWorld } from "./world.js";
import { createPost } from "./post.js";

const root = document.documentElement;
const TIERS = [
  { fbm: 2, dpr: 1, particles: 9000, particleSize: 0.075, streams: 900, stars: 900, terrain: 110, mist: 1, shards: 14, bloom: false, bloomScale: 0.5, samples: 0 },
  { fbm: 2, dpr: 1.25, particles: 18000, particleSize: 0.06, streams: 1500, stars: 1400, terrain: 150, mist: 2, shards: 22, bloom: true, bloomScale: 0.5, samples: 0 },
  { fbm: 4, dpr: 1.5, particles: 34000, particleSize: 0.05, streams: 2400, stars: 2000, terrain: 220, mist: 3, shards: 32, bloom: true, bloomScale: 0.75, samples: 4 },
];

function pickTier() {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  if (coarse || small) return cores <= 4 || memory <= 3 ? 0 : 1;
  return cores <= 4 || memory <= 4 ? 1 : 2;
}

export async function createEngine({ canvas, onProgress }) {
  const tierIndex = pickTier();
  const tier = { ...TIERS[tierIndex] };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  if (!renderer.capabilities.isWebGL2) throw new Error("WebGL2 unavailable");
  renderer.setClearColor(0x0b0e15, 1);
  renderer.toneMapping = THREE.NoToneMapping;
  const calm = () => root.classList.contains("x3d-calm");
  onProgress(0.04);

  const world = await createWorld({ tier, calm, progress: (p) => onProgress(0.04 + p * 0.86) });
  const post = createPost(renderer, world.scene, world.camera, tier);

  let dpr = Math.min(devicePixelRatio || 1, tier.dpr);
  let width = 0, height = 0;
  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    if (w === width && h === height) return;
    width = w;
    height = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    post.setSize(w, h, dpr);
    world.setSize(w, h, dpr);
  }
  resize();

  // Compile every program once (all groups visible), then render a first frame behind the loader.
  world.showAll(true);
  await renderer.compileAsync(world.scene, world.camera).catch(() => {});
  onProgress(0.97);
  let smooth = timeline.t;
  let time = 0;
  let speed = 0;
  let state = world.update({ t: smooth, dt: 0, time, speed });
  post.set({ ...state, time });
  post.render(0);
  onProgress(1);

  // The camera follows the scroll position like a critically damped spring with a speed limit
  // (beats per second), so a fast flick becomes a calm flight instead of a jump.
  const RATE = 2.2;
  const ACCEL = 4 * RATE;
  const MAX_SPEED = 0.8;
  let vel = 0;
  const snapNow = () => {
    smooth = timeline.t;
    vel = 0;
    timeline.show(smooth);
  };
  on("snap", snapNow);

  let raf = 0;
  let last = 0;
  let running = false;
  let slow = 0;
  let checked = 0;
  let drawn = tier.particles;

  function draw(dt) {
    const before = smooth;
    const target = timeline.t;
    if (calm()) {
      smooth = target;
      vel = 0;
    } else {
      const want = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, (target - smooth) * RATE));
      vel += (want - vel) * (1 - Math.exp(-dt * ACCEL));
      smooth += vel * dt;
      if (Math.sign(target - before) !== Math.sign(target - smooth) || (Math.abs(target - smooth) < 0.0005 && Math.abs(vel) < 0.01)) {
        smooth = target;
        vel = 0;
      }
    }
    timeline.show(smooth);
    speed += ((smooth - before) / Math.max(dt, 1e-3) - speed) * Math.min(1, dt * 6);
    state = world.update({ t: smooth, dt, time, speed });
    post.set({ ...state, ca: calm() ? 0 : state.ca, time });
    post.render(dt);
    emit("frame", { anchors: state.anchors, speed, time });
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    time += dt;
    draw(dt);
    pace(dt);
  }

  // Screenshot tests drive a software GPU that is far too slow for a live loop: under automation the
  // page renders only on request, with the camera snapped to the scroll position.
  const automated = navigator.webdriver === true;
  if (automated) {
    window.__x3dTest = {
      frame(steps = 2) {
        for (let i = 0; i < steps; i++) {
          time += 1 / 30;
          smooth = timeline.t;
          vel = 0;
          draw(1 / 30);
        }
      },
    };
  }

  // Frame pacing: after a short warm-up, step quality down while frames stay slow (resolution, bloom, particles).
  function pace(dt) {
    if (time < 2.5) return;
    slow = slow * 0.95 + (dt > 1 / 40 ? 1 : 0) * 0.05;
    if (slow < 0.6 || time - checked < 2) return;
    checked = time;
    slow = 0;
    if (dpr > 1) {
      dpr = Math.max(1, dpr - 0.25);
      width = 0;
      resize();
    } else if (post.dropBloom()) {
      return;
    } else if (drawn > 6000) {
      drawn = Math.round(drawn * 0.6);
      world.sculpture.setDrawCount(drawn);
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    if (automated) window.__x3dTest.frame(1);
    else raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else if (running && !automated) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const onResize = () => resize();
  addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    tier: tierIndex,
    start,
    stop,
    resize,
    snap: snapNow,
    dispose() {
      stop();
      removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.dispose();
    },
  };
}
