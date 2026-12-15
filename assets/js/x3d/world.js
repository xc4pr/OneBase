// The 3D world and its camera path. update() maps the smoothed timeline position t to every animation:
// hero (orbit around the monolith), problem (blocks drift apart, three data streams), solution (streams
// return, ring opens, flight through the ring into the hall), hall (particle sculpture morphs per topic),
// preview (camera pulls back), closing (rise through the ceiling, particles form a ring in the night sky).
import * as THREE from "three";
import { timeline } from "./timeline.js";
import { emit } from "./bus.js";
import { createSky } from "./sky.js";
import { createTerrain } from "./terrain.js";
import { createMonolith } from "./monolith.js";
import { createStreams } from "./streams.js";
import { createPortal } from "./portal.js";
import { createHall } from "./hall.js";
import { createSculpture, sampleIcon, scatterCloud, ringCloud } from "./particles.js";
import { ICONS } from "./icons.js";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const range = (x, a, b) => clamp((x - a) / (b - a));
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const tick = () => new Promise((r) => setTimeout(r, 0));

const HALL = new THREE.Vector3(0, -120, 0);
const CORE = new THREE.Vector3(0, 2.6, 0);
const FOG_OUT = new THREE.Color(0.011, 0.015, 0.03);
const FOG_HALL = new THREE.Color(0.009, 0.007, 0.02);

export async function createWorld({ tier, progress, calm }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 1200);
  const shared = {
    fbm: tier.fbm,
    time: { value: 0 },
    pixel: { value: 1 },
    pointScale: { value: 600 },
    moonDir: { value: new THREE.Vector3(-0.45, 0.55, -0.7).normalize() },
    fog: {
      uFogColor: { value: FOG_OUT.clone() },
      uFogDensity: { value: 0.0085 },
      uMist: { value: 0.5 },
      uMistY: { value: -4 },
    },
  };

  const sky = createSky(tier, shared);
  scene.add(sky.group);
  progress(0.08);
  await tick();

  const outdoor = new THREE.Group();
  scene.add(outdoor);
  const terrain = createTerrain(tier, shared);
  outdoor.add(terrain.group);
  progress(0.28);
  await tick();

  const monolith = createMonolith(shared);
  outdoor.add(monolith.group);
  const streams = createStreams(tier, shared);
  outdoor.add(streams.points);
  const portal = createPortal(shared);
  outdoor.add(portal.group);
  progress(0.36);
  await tick();

  const hall = createHall(tier, shared, HALL);
  scene.add(hall.group);
  progress(0.44);
  await tick();

  // Shape order follows the hall topics in the DOM (data-x3d-topic), framed by a scatter cloud and the closing ring.
  const keys = timeline.beats.filter((b) => b.topicIndex >= 0).map((b) => b.el.dataset.x3dTopic);
  const n = tier.particles;
  const shapes = [scatterCloud(n, 2.5, 9)];
  for (const [i, key] of keys.entries()) {
    shapes.push(ICONS[key] ? sampleIcon(ICONS[key], n, 4.4) : scatterCloud(n, 1, 2.4));
    progress(0.44 + (0.42 * (i + 1)) / keys.length);
    await tick();
  }
  shapes.push(ringCloud(n));
  const sculpture = createSculpture(tier, shared, shapes);
  scene.add(sculpture.points);
  const ringShape = shapes.length - 1;
  const lastTopic = shapes.length - 2;
  progress(0.9);

  let theta = 0.35;
  let flow = 0;
  let prevT = 0;
  let aspect = 1;
  let framing = 0;
  const right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3();
  const target = new THREE.Vector3(), pos = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const ringCenter = new THREE.Vector3(0, 20.5, -1);
  let ringRadius = 5.5;
  const placeOut = { center: new THREE.Vector3(), scale: 1, rot: 0 };
  const placeIn = { center: new THREE.Vector3(), scale: 1, rot: 0 };
  let sculptRot = 0;
  const anchors = [];
  for (let i = 0; i < 3; i++) anchors.push({ name: `stream-${i}`, x: 0, y: 0, alpha: 0 });
  for (let i = 0; i < 4; i++) anchors.push({ name: `block-${i}`, x: 0, y: 0, alpha: 0 });
  const view = { w: 1, h: 1 };

  const station = (name) => timeline.stations[name] || { first: 0, count: 1 };
  const place = (i) => {
    const o = i % 2 ? placeOut : placeIn;
    if (i === ringShape) {
      o.center.copy(ringCenter);
      o.scale = ringRadius;
      o.rot = 0;
    } else {
      o.center.copy(hall.center);
      o.scale = 1;
      o.rot = sculptRot;
    }
    return o;
  };

  function project(world, a, alpha) {
    tmp2.copy(world).project(camera);
    const behind = tmp2.z > 1;
    a.x = (tmp2.x * 0.5 + 0.5) * view.w;
    a.y = (-tmp2.y * 0.5 + 0.5) * view.h;
    a.alpha = behind ? 0 : alpha;
  }

  function update({ t, dt, time, speed }) {
    shared.time.value = time;
    const S = { hero: station("hero"), problem: station("problem"), solution: station("solution"), hall: station("hall"), preview: station("preview"), closing: station("closing") };
    const P = (s) => clamp((t - s.first) / s.count);
    const hero = P(S.hero), prob = P(S.problem), sol = P(S.solution), hl = P(S.hall), pv = P(S.preview), cl = P(S.closing);
    const tPortal = S.solution.first + 0.86;
    const tRise = S.closing.first + 0.3;
    const inHall = t >= tPortal && t < tRise;
    const topicFrac = (hl * S.hall.count) % 1;
    if (t < S.problem.first && !calm()) theta += dt * 0.025;

    // camera-relative basis for the problem layout (fixed once the hero orbit stops)
    const a0 = theta + 0.4 + 0.27;
    right.set(Math.cos(a0), 0, -Math.sin(a0));
    back.set(Math.sin(a0), 0, Math.cos(a0));

    // The flight into the hall always meets the front of the "1": the nearest front angle to where the problem ends.
    const front = Math.round((theta + 0.95 - 0.15) / (Math.PI * 2)) * Math.PI * 2 + 0.15;

    // ---- camera ----
    let fr = 0;
    if (!inHall && t < tPortal) {
      const q = ease(prob), a1 = ease(range(sol, 0, 0.45)), b1 = inOut(range(sol, 0.45, 0.86));
      const ang = theta + 0.4 * hero + 0.55 * q + (front - theta - 0.95) * a1;
      const rad = 14.5 - 1.2 * hero + 6.5 * q - 7.3 * a1 - 12.3 * b1;
      const hgt = 2.6 + 0.9 * hero + 3.4 * q - 3.9 * a1 - 0.1 * b1;
      pos.set(Math.sin(ang) * rad, hgt, Math.cos(ang) * rad);
      target.set(0, 2.5 - 0.2 * q + 0.6 * a1, 0);
      fr = -0.06 * (1 - hero) + (0.1 * q) * (1 - a1);
    } else if (inHall) {
      const entry = ease(range(sol, 0.86, 1));
      const hp = ease(range(hl, 0, 0.12));
      const p = ease(pv);
      const ang = 0.35 + hl * 2.6 + 0.4 * p + (calm() ? 0 : Math.sin(time * 0.07) * 0.06);
      const rad = 21 - 5 * entry - 4.6 * hp + 7 * p;
      const hgt = 7.5 - 2.5 * entry - 1.2 * hp + 0.5 * Math.sin(hl * Math.PI * 2) + 5 * p;
      pos.set(Math.sin(ang) * rad, hgt, Math.cos(ang) * rad).add(HALL);
      target.copy(hall.center).add(tmp.set(0, 1.5 * p, 0));
      sculptRot = ang + (calm() ? 0 : Math.sin(time * 0.4) * 0.35);
      fr = 0.12 * hp * (1 - p);
      const r = inOut(range(cl, 0, 0.3));
      if (r > 0) {
        tmp.set(0, 26, 1.5).add(HALL);
        pos.lerp(tmp, r);
        tmp.copy(pos).add(tmp2.set(0, 12, -1));
        target.lerp(tmp, r);
      }
    } else {
      const k = inOut(range(cl, 0.3, 0.78));
      pos.set(0, 7, 3).lerp(tmp.set(0, 19, 21), k);
      target.set(0, 26, -6).lerp(ringCenter, ease(range(cl, 0.3, 0.7)));
    }
    framing += (fr - framing) * Math.min(1, dt * 3);
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.filmOffset = aspect > 1.1 ? -framing * 70 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect : 0;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // ---- outdoor ----
    outdoor.visible = !inHall;
    hall.group.visible = inHall;
    const drift = ease(range(prob, 0, 0.35)) * (1 - ease(range(sol, 0, 0.3)));
    const glow = 0.3 + 0.9 * bump(sol, 0.42, 0.12) + 0.8 * range(sol, 0.6, 0.86) + 0.4 * range(cl, 0.3, 0.8);
    monolith.update({ glow, drift, solid: 1, time, right, up, back });
    terrain.update({ glow: 0.25 + glow * 0.5, mist: 0.55 });
    const on = [0, 1, 2].map((k) => ease(range(prob, k * 0.28, k * 0.28 + 0.15)) * (1 - ease(range(sol, 0.1, 0.38))));
    flow += dt * (0.12 + (-0.32 - 0.12) * ease(range(sol, 0, 0.12)));
    const L = 15 * clamp(aspect, 0.5, 1.25);
    streams.setPaths(CORE, [
      { p1: tmp.copy(CORE).addScaledVector(right, -L * 0.35).addScaledVector(up, 3).addScaledVector(back, 1.5).clone(), p2: tmp.copy(CORE).addScaledVector(right, -L).addScaledVector(up, 0.5).addScaledVector(back, -4).clone() },
      { p1: tmp.copy(CORE).addScaledVector(right, L * 0.35).addScaledVector(up, 6).clone(), p2: tmp.copy(CORE).addScaledVector(right, L).addScaledVector(up, 7).addScaledVector(back, -10).clone() },
      { p1: tmp.copy(CORE).addScaledVector(right, L * 0.1).addScaledVector(up, -0.5).addScaledVector(back, 2).clone(), p2: tmp.copy(CORE).addScaledVector(right, L * 0.6).addScaledVector(up, -4).addScaledVector(back, 6).clone() },
    ]);
    streams.update({ flow, on });
    const ringAng = front;
    portal.place(tmp.set(Math.sin(ringAng) * 7, 2.9, Math.cos(ringAng) * 7), tmp2.set(0, 2.9, 0));
    portal.update({ open: ease(range(sol, 0.38, 0.62)), glow: 0.3 + bump(sol, 0.72, 0.1), time });

    // ---- hall and sculpture ----
    hall.update({ time, pulse: 0.3 * bump(topicFrac, 0.8, 0.15) + 0.25 * ease(range(sol, 0.86, 1)) });
    const hallStart = S.hall.first;
    let shape;
    if (t < hallStart + 0.3) shape = range(t, tPortal, hallStart + 0.3);
    else {
      const h8 = hl * S.hall.count;
      const k = Math.min(S.hall.count - 1, Math.floor(h8));
      shape = k < S.hall.count - 1 ? 1 + k + ease(range(h8 - k, 0.62, 0.98)) : lastTopic;
    }
    if (cl > 0) shape = lastTopic + ease(range(cl, 0.3, 0.8));
    const alpha = ease(range(t, tPortal - 0.01, tPortal + 0.12));
    sculpture.update(shape, place, { alpha, swirl: cl > 0.3 ? 2.6 : 1.1, breath: calm() ? 0 : 1 });

    // ---- one-shot cues for the sound ----
    if (prevT < tPortal && t >= tPortal) emit("cue", { name: "portal" });
    if (prevT < tRise && t >= tRise) emit("cue", { name: "rise" });
    if (inHall && Math.round(shape) !== Math.round(prevShape) && Math.abs(t - prevT) < 0.5) emit("cue", { name: "morph" });
    prevT = t;
    prevShape = shape;

    // ---- look ----
    const fogTo = inHall ? FOG_HALL : FOG_OUT;
    shared.fog.uFogColor.value.copy(fogTo);
    shared.fog.uFogDensity.value = inHall ? 0.021 : 0.0085;
    shared.fog.uMist.value = inHall ? 0 : 0.5;
    shared.fog.uMistY.value = inHall ? HALL.y - 2 : -4;
    sky.update({ band: inHall ? 0.3 : 1, stars: inHall ? 0.7 : 1 }, camera);

    // ---- HUD anchors ----
    // stream labels sit on the farthest point of each stream that is still well inside the picture
    for (let i = 0; i < 3; i++) {
      for (const st of [0.72, 0.6, 0.48, 0.38, 0.3]) {
        project(streams.anchor(i, st, tmp), anchors[i], inHall ? 0 : on[i]);
        if (Math.abs(tmp2.x) < 0.8 && Math.abs(tmp2.y) < 0.8) break;
      }
    }
    const tagAlpha = drift * (1 - ease(range(sol, 0, 0.2)));
    for (let i = 0; i < 4; i++) project(monolith.anchor(i, tmp), anchors[3 + i], inHall ? 0 : tagAlpha);

    const flash = Math.max(bump(t, tPortal, 0.035), bump(t, tRise, 0.035));
    return {
      flash: flash * 0.85,
      ca: clamp(flash * 1.3 + Math.max(0, Math.abs(speed) - 0.45) * 0.7, 0, 1.3),
      bloom: inHall ? 0.7 + 0.2 * bump(topicFrac, 0.8, 0.15) : 0.8 + 0.35 * glow,
      exposure: 1,
      vignette: 0.55,
      anchors,
    };
  }
  let prevShape = 0;

  function setSize(w, h, dpr) {
    view.w = w;
    view.h = h;
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect >= 1 ? 40 : 40 + 24 * clamp((1 - aspect) / 0.55);
    camera.updateProjectionMatrix();
    shared.pixel.value = dpr;
    shared.pointScale.value = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const dist = 22;
    const vh = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    ringRadius = Math.min(6, vh * 0.62, vh * aspect * 0.82);
  }

  // Everything visible once, so compileAsync builds every program before the first real frame.
  function showAll(on) {
    outdoor.visible = true;
    hall.group.visible = true;
    sculpture.points.visible = on;
    streams.points.visible = on;
    portal.group.visible = on;
  }

  return { scene, camera, update, setSize, showAll, sculpture };
}
