// Scroll timeline of the 3D mode.
//
// Every element with data-x3d-beat is one beat. Beats inside a [data-x3d-layer] section are pinned
// (the section is a fixed layer) and get an empty spacer in the page flow that provides their scroll
// length; other beats (the preview) scroll normally. The beat under the middle of the viewport is
// active: it and its layer get .is-on, <html> gets data-x3d-station, and "beat" is emitted.
// t = index + local progress (0..1) of the scroll position drives the camera. While the 3D view is live
// (timeline.follow), the engine calls show() with the camera's smoothed position, so texts change
// when the camera arrives, not when the finger does.
import { emit } from "./bus.js";

const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const timeline = {
  beats: [],
  stations: {},
  topicCount: 0,
  active: -1,
  local: 0,
  t: 0,
  follow: false,
  mounted: false,
  mount,
  unmount,
  measure,
  update,
  show,
  goTo,
  beatOf,
};

let moved = null;
let tracks = [];
let vh = innerHeight;
let queued = false;
const sizer = new ResizeObserver(() => schedule(true));

function mount() {
  if (timeline.mounted) return;
  const law = document.getElementById("dsg");
  const preview = document.getElementById("vorschau");
  if (law && preview && law.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_PRECEDING) {
    moved = { el: law, next: law.nextElementSibling };
    preview.before(law);
  }

  const els = [...document.querySelectorAll("[data-x3d-beat]")];
  let topic = 0;
  timeline.beats = els.map((el, index) => {
    const layer = el.closest("[data-x3d-layer]");
    const beat = { el, index, station: el.dataset.x3dBeat, layer, spacer: null, start: 0, end: 0, topicIndex: -1 };
    if (el.dataset.x3dTopic) beat.topicIndex = topic++;
    return beat;
  });
  timeline.topicCount = topic;
  timeline.stations = {};
  for (const b of timeline.beats) {
    const s = (timeline.stations[b.station] ||= { first: b.index, count: 0 });
    s.count++;
  }

  let pending = [];
  const flush = (before) => {
    if (!pending.length) return;
    const track = document.createElement("div");
    track.className = "x3d-track";
    track.setAttribute("aria-hidden", "true");
    track.append(...pending);
    if (before) before.before(track);
    else document.querySelector("main").append(track);
    tracks.push(track);
    pending = [];
  };
  for (const b of timeline.beats) {
    if (b.layer) {
      b.spacer = document.createElement("div");
      b.spacer.className = "x3d-spacer";
      b.spacer.dataset.station = b.station;
      pending.push(b.spacer);
    } else {
      flush(b.el);
    }
  }
  flush(null);

  timeline.mounted = true;
  timeline.active = -1;
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  document.addEventListener("focusin", onFocus);
  sizer.observe(document.body);
  measure();
  update();
}

function unmount() {
  if (!timeline.mounted) return;
  removeEventListener("scroll", onScroll);
  removeEventListener("resize", onResize);
  document.removeEventListener("focusin", onFocus);
  sizer.disconnect();
  for (const b of timeline.beats) {
    b.el.classList.remove("is-on");
    b.el.style.removeProperty("--p");
    b.layer?.classList.remove("is-on");
  }
  for (const t of tracks) t.remove();
  tracks = [];
  if (moved) {
    if (moved.next) moved.next.before(moved.el);
    else moved.el.parentElement.append(moved.el);
    moved = null;
  }
  delete root.dataset.x3dStation;
  timeline.follow = false;
  timeline.mounted = false;
  timeline.active = -1;
}

function measure() {
  vh = innerHeight;
  const y = scrollY;
  for (const b of timeline.beats) {
    const r = (b.spacer || b.el).getBoundingClientRect();
    b.start = r.top + y;
    b.end = b.start + Math.max(1, r.height);
  }
}

function update() {
  const beats = timeline.beats;
  if (!timeline.mounted || !beats.length) return;
  const mid = scrollY + vh * 0.5;
  let index = beats.findIndex((b) => mid >= b.start && mid < b.end);
  let local = 0;
  if (index === -1) {
    index = mid < beats[0].start ? 0 : beats.length - 1;
    local = mid < beats[0].start ? 0 : 1;
  } else {
    const b = beats[index];
    local = index === 0 ? scrollY / Math.max(1, b.end - vh * 0.5 - b.start) : (mid - b.start) / (b.end - b.start);
  }
  local = clamp(local, 0, 1);
  timeline.local = local;
  timeline.t = index + local;
  if (!timeline.follow) show(timeline.t);
}

// Marks the beat at position t as active: classes, --p, data-x3d-station and the "beat" event.
function show(t) {
  const beats = timeline.beats;
  if (!timeline.mounted || !beats.length) return;
  const index = clamp(Math.floor(t), 0, beats.length - 1);
  const b = beats[index];
  b.el.style.setProperty("--p", clamp(t - index, 0, 1).toFixed(3));

  if (index === timeline.active) return;
  const prev = timeline.active;
  const old = beats[prev];
  if (old) {
    old.el.classList.remove("is-on");
    if (old.layer && old.layer !== b.layer) old.layer.classList.remove("is-on");
  }
  b.el.classList.add("is-on");
  b.layer?.classList.add("is-on");
  root.dataset.x3dStation = b.station;
  timeline.active = index;
  emit("beat", { index, prev, station: b.station, topicIndex: b.topicIndex, topicCount: timeline.topicCount, el: b.el });
}

function schedule(remeasure) {
  if (remeasure) queued = "measure";
  else if (!queued) queued = true;
  else return;
  requestAnimationFrame(() => {
    if (queued === "measure") measure();
    queued = false;
    update();
  });
}

function onScroll() {
  schedule(false);
}

function onResize() {
  schedule(true);
}

function beatOf(el) {
  const own = el.closest("[data-x3d-beat]");
  const i = timeline.beats.findIndex((b) => b.el === own);
  if (i >= 0) return i;
  const layer = el.closest("[data-x3d-layer]");
  return layer ? timeline.beats.findIndex((b) => b.layer === layer) : -1;
}

// Scroll so that beat i is active. Spacer beats land a quarter in, so the text is fully shown.
function goTo(i, { smooth = true } = {}) {
  const b = timeline.beats[clamp(i, 0, timeline.beats.length - 1)];
  if (!b) return;
  const top = b.index === 0 ? 0 : b.start + (b.end - b.start) * (b.layer ? 0.3 : 0) - vh * (b.layer ? 0.5 : 0.15);
  const instant = !smooth || calm.matches;
  scrollTo({ top: Math.max(0, top), behavior: instant ? "instant" : "smooth" });
  // A jump (for example keyboard focus far away) moves the camera at once instead of flying past every station.
  if (instant) {
    update();
    emit("snap");
    if (timeline.follow) show(timeline.t);
  }
}

function onFocus(e) {
  if (!(e.target instanceof Element) || !e.target.closest("[data-x3d-layer]")) return;
  const i = beatOf(e.target);
  if (i < 0) return;
  const cur = timeline.beats[timeline.active];
  const own = e.target.closest("[data-x3d-beat]");
  const shown = cur && (own ? cur.el === own : cur.layer === timeline.beats[i].layer);
  if (!shown) goTo(i, { smooth: false });
}
