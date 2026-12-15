// Entry of the 3D mode: loading screen, switching between 3D and the reading page, sound and HUD wiring.
// Loaded on every visit; the heavy engine (three.js) is only imported when the 3D mode is used.
import { emit } from "./bus.js";
import { timeline } from "./timeline.js";
import { createAudio } from "./audio.js";

const root = document.documentElement;
root.classList.add("x3d-boot");

const $ = (sel) => document.querySelector(sel);
const loader = $("#x3d-loader");
const counter = $('[data-x3d="progress"]');
const enterBtn = $('[data-x3d="enter"]');
const soundBtn = $('[data-x3d="sound"]');
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let canvas = null;
let engine = null;
let loading = null;
let hud = null;
let live = false;
// Loaded with this module, so enable() runs synchronously inside the click (needed on iOS).
const audio = createAudio();

const is3d = () => root.classList.contains("x3d");
const soundWanted = () => soundBtn.getAttribute("aria-pressed") === "true";

// ---------- progress counter ----------
const prog = { shown: 0, target: 0, raf: 0 };
function progress(p) {
  prog.target = Math.max(prog.target, Math.min(100, p));
  if (!prog.raf) prog.raf = requestAnimationFrame(step);
}
function step() {
  prog.raf = 0;
  const gap = prog.target - prog.shown;
  prog.shown = gap < 0.5 ? prog.target : prog.shown + Math.max(0.5, gap * 0.14);
  const v = Math.round(prog.shown);
  counter.textContent = String(v);
  counter.setAttribute("aria-valuenow", String(v));
  if (prog.shown < prog.target) prog.raf = requestAnimationFrame(step);
  else if (prog.shown >= 100 && engine) ready();
}

// Creep slowly towards the next milestone while a step (for example the three.js download) is running.
let creep = 0;
function creepTo(limit) {
  clearInterval(creep);
  creep = setInterval(() => progress(prog.target + (limit - prog.target) * 0.06), 120);
}

function load() {
  if (loading) return loading;
  loading = (async () => {
    progress(3);
    creepTo(12);
    await Promise.race([
      Promise.all([document.fonts.load('500 1em "JetBrains Mono"'), document.fonts.load('700 1em "Exo 2"')]),
      new Promise((r) => setTimeout(r, 2000)),
    ]).catch(() => {});
    progress(12);
    creepTo(50);
    const mod = await import("./engine.js");
    progress(52);
    clearInterval(creep);
    canvas ||= makeCanvas();
    engine = await mod.createEngine({ canvas, onProgress: (p) => progress(52 + p * 48) });
    progress(100);
  })().catch((err) => {
    clearInterval(creep);
    console.warn("OneBase 3D unavailable, showing the reading page.", err);
    loading = null;
    root.classList.remove("can-3d");
    leave3d({ focus: false });
  });
  return loading;
}

function makeCanvas() {
  const c = document.createElement("canvas");
  c.className = "x3d-canvas";
  c.setAttribute("aria-hidden", "true");
  c.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    root.classList.remove("can-3d");
    leave3d({ focus: false });
    engine?.dispose();
    engine = null;
  });
  document.body.prepend(c);
  return c;
}

function ready() {
  enterBtn.disabled = false;
  if (!root.classList.contains("x3d-loading") || root.classList.contains("x3d-ready")) return;
  root.classList.add("x3d-ready");
  if (!document.activeElement || document.activeElement === document.body || loader.contains(document.activeElement)) enterBtn.focus({ preventScroll: true });
}

// ---------- going live ----------
async function startHud() {
  try {
    hud ||= await import("./hud.js");
    if (live) hud.startHud();
  } catch (err) {
    console.warn("OneBase HUD failed to start.", err);
  }
}

function goLive() {
  if (live || !engine || !is3d()) return;
  live = true;
  root.classList.add("x3d-live");
  timeline.follow = true;
  engine.snap();
  engine.start();
  if (soundWanted()) audio.enable();
  startHud();
  emit("live", { on: true });
}

function enter() {
  loader.classList.add("is-leaving");
  root.classList.remove("x3d-loading");
  setTimeout(() => loader.classList.remove("is-leaving"), 950);
  goLive();
  $("#start .hero__title")?.focus({ preventScroll: true });
}

function sectionInView() {
  const mid = innerHeight * 0.4;
  return [...document.querySelectorAll("header.hero, main > section")].find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= mid && r.bottom > mid;
  });
}

function enter3d() {
  if (is3d() || !root.classList.contains("can-3d")) return;
  const section = sectionInView();
  root.classList.toggle("x3d-calm", calm.matches);
  root.classList.add("x3d");
  timeline.mount();
  const i = section ? timeline.beats.findIndex((b) => (b.layer || b.el) === section || b.el.closest("section, header") === section) : 0;
  timeline.goTo(Math.max(0, i), { smooth: false });
  if (engine) {
    goLive();
    $('[data-x3d="read"]').focus({ preventScroll: true });
  } else {
    root.classList.add("x3d-loading");
    load();
  }
}

function leave3d({ focus = true } = {}) {
  if (!is3d()) return;
  const cur = timeline.beats[timeline.active];
  const section = cur ? cur.layer || cur.el.closest("section, header") || cur.el : null;
  timeline.follow = false;
  if (live) {
    live = false;
    engine?.stop();
    hud?.stopHud();
    audio.disable();
    emit("live", { on: false });
  }
  timeline.unmount();
  root.classList.remove("x3d", "x3d-loading", "x3d-live", "x3d-ready", "x3d-calm");
  loader.classList.remove("is-leaving");
  enterBtn.disabled = !engine;
  if (section) {
    section.scrollIntoView({ block: "start", behavior: "instant" });
    if (focus) section.querySelector("h1, h2")?.focus({ preventScroll: true });
  }
}

// ---------- controls ----------
enterBtn.addEventListener("click", enter);

soundBtn.addEventListener("click", () => {
  const on = !soundWanted();
  soundBtn.setAttribute("aria-pressed", String(on));
  if (!live) return;
  if (on) audio.enable();
  else audio.disable();
});

$('[data-x3d="read"]').addEventListener("click", () => leave3d());
$('[data-x3d="on"]').addEventListener("click", () => enter3d());

// The quest only starts from the bonus button; leave 3D first, quest.js handles the rest.
document.addEventListener(
  "click",
  (e) => {
    if (e.target instanceof Element && e.target.closest('[data-act="start"]') && is3d()) leave3d({ focus: false });
  },
  true
);

if (is3d()) {
  timeline.mount();
  load();
}
