// HUD and overlays for the 3D mode: text scramble-in, labels anchored to 3D objects,
// hall navigation and the topic overlay. Reads every label from the DOM; no text lives here.
// main.js calls startHud() once html gets x3d-live and stopHud() when it leaves 3D.
import { on } from "./bus.js";
import { timeline } from "./timeline.js";

const root = document.documentElement;
const HEAD_SEL = ".x3d-head [data-x3d-scramble], .lvl__head [data-x3d-scramble], .hero__copy [data-x3d-scramble]," +
  ".x3d-head[data-x3d-scramble], .lvl__head[data-x3d-scramble], .hero__copy[data-x3d-scramble]";
const SCRAMBLE_MS = 750;
const UPPER = "ABCDEFGHKLMNOPRSTUVXYZ";
const LOWER = "abcdeghknopqrsuvxyz";
const DIGITS = "0123456789";
const TAG_PAD = 16;

const tagsBox = document.querySelector(".x3d-tags");
const hall = document.querySelector(".x3d-hall");
const prevBtn = hall?.querySelector('[data-x3d="prev"]');
const nextBtn = hall?.querySelector('[data-x3d="next"]');
const openBtn = hall?.querySelector('[data-x3d="open"]');
const topicNEl = hall?.querySelector('[data-x3d="topic-n"]');
const topicTotalEl = hall?.querySelector('[data-x3d="topic-total"]');
const closeBtn = document.querySelector(".x3d-close");

let running = false;
let offs = [];
let tagEls = [];
let lastLayer = null;
let topicBeats = [];
let curTopicIndex = -1;
let openTopicEl = null;
let openModal = false;
let openLayer = null;
let scrim = null;
const scrambles = new Map();
const addedIds = new Set();
const addedTabindex = new Set();

export function startHud() {
  if (running) return;
  running = true;

  tagEls = tagsBox ? [...tagsBox.querySelectorAll(".x3d-tag[data-x3d-anchor]")] : [];
  topicBeats = timeline.mounted
    ? timeline.beats.filter((b) => b.topicIndex >= 0).sort((a, b) => a.topicIndex - b.topicIndex)
    : [];
  if (topicTotalEl) topicTotalEl.textContent = String(timeline.topicCount).padStart(2, "0");

  offs.push(on("beat", onBeat));
  offs.push(on("frame", onFrame));
  addEventListener("keydown", onKeydown);
  document.addEventListener("focusin", onLongFocus);
  document.addEventListener("focusin", onFocusAway);
  prevBtn?.addEventListener("click", onPrevClick);
  nextBtn?.addEventListener("click", onNextClick);
  openBtn?.addEventListener("click", onOpenClick);
  closeBtn?.addEventListener("click", closeTopic);

  const cur = timeline.mounted ? timeline.beats[timeline.active] : null;
  if (cur) {
    syncHallNav(cur.topicIndex, timeline.topicCount);
    activateBeat(cur.el);
  }
}

export function stopHud() {
  if (!running) return;
  running = false;

  for (const off of offs) off();
  offs = [];
  removeEventListener("keydown", onKeydown);
  document.removeEventListener("focusin", onLongFocus);
  document.removeEventListener("focusin", onFocusAway);
  prevBtn?.removeEventListener("click", onPrevClick);
  nextBtn?.removeEventListener("click", onNextClick);
  openBtn?.removeEventListener("click", onOpenClick);
  closeBtn?.removeEventListener("click", closeTopic);

  closeTopic();
  stopAllScrambles();

  for (const el of addedIds) el.removeAttribute("id");
  addedIds.clear();
  for (const el of addedTabindex) el.removeAttribute("tabindex");
  addedTabindex.clear();
  openBtn?.removeAttribute("aria-controls");
  openBtn?.removeAttribute("aria-describedby");
  openBtn?.setAttribute("aria-expanded", "false");

  tagEls = [];
  topicBeats = [];
  curTopicIndex = -1;
  lastLayer = null;
}

// ---------- text scramble ----------

function ownTargets(el) {
  const list = el.matches("[data-x3d-scramble]") ? [el] : [];
  return list.concat([...el.querySelectorAll("[data-x3d-scramble]")]);
}

function activateBeat(el) {
  const layer = el.closest("[data-x3d-layer]");
  const seen = new Set();
  for (const t of ownTargets(el)) {
    scrambleIn(t);
    seen.add(t);
  }
  if (layer && layer !== lastLayer) {
    for (const t of layer.querySelectorAll(HEAD_SEL)) {
      if (!seen.has(t)) scrambleIn(t);
    }
  }
  lastLayer = layer;
}

function onBeat(d) {
  if (openTopicEl && d.el !== openTopicEl) closeTopic();
  syncHallNav(d.topicIndex, d.topicCount);
  activateBeat(d.el);
}

// Same kind of glyph as the original (upper, lower, digit), so the scrambled line keeps about its width.
function pickChar(ch) {
  const set = ch >= "0" && ch <= "9" ? DIGITS : ch === ch.toLowerCase() && ch !== ch.toUpperCase() ? LOWER : UPPER;
  return set[(Math.random() * set.length) | 0];
}

function stopScramble(el) {
  const s = scrambles.get(el);
  if (!s) return;
  cancelAnimationFrame(s.raf);
  s.ghost.remove();
  el.classList.remove("x3d-scramble-hide");
  scrambles.delete(el);
}

function stopAllScrambles() {
  for (const el of [...scrambles.keys()]) stopScramble(el);
}

function scrambleIn(el) {
  if (!el || !el.isConnected || root.classList.contains("x3d-calm")) return;
  stopScramble(el);

  const ghost = el.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.removeAttribute("tabindex");
  ghost.removeAttribute("data-x3d-scramble");
  for (const n of ghost.querySelectorAll("[id]")) n.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.classList.add("x3d-scramble-ghost");
  ghost.style.position = "absolute";
  ghost.style.top = `${el.offsetTop}px`;
  ghost.style.left = `${el.offsetLeft}px`;
  ghost.style.width = `${el.offsetWidth}px`;
  ghost.style.height = `${el.offsetHeight}px`;
  el.classList.add("x3d-scramble-hide");
  el.after(ghost);

  const walker = document.createTreeWalker(ghost, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let total = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n, text: n.data, from: total });
    total += n.data.length;
  }
  const span = Math.max(1, total);
  const start = performance.now();

  function frame(now) {
    const elapsed = now - start;
    for (const { node, text, from } of nodes) {
      let out = "";
      for (let j = 0; j < text.length; j++) {
        const ch = text[j];
        if (/\s/.test(ch)) {
          out += ch;
          continue;
        }
        const begin = ((from + j) / span) * SCRAMBLE_MS * 0.6;
        out += elapsed >= begin + SCRAMBLE_MS * 0.4 ? ch : pickChar(ch);
      }
      node.data = out;
    }
    if (elapsed >= SCRAMBLE_MS) {
      stopScramble(el);
      return;
    }
    const s = scrambles.get(el);
    if (s) s.raf = requestAnimationFrame(frame);
  }
  scrambles.set(el, { raf: requestAnimationFrame(frame), ghost });
}

// ---------- anchored tags ----------

function onFrame(d) {
  if (!tagEls.length) return;
  const map = new Map(d.anchors.map((a) => [a.name, a]));
  for (const tag of tagEls) {
    const a = map.get(tag.dataset.x3dAnchor);
    if (!a) {
      tag.style.opacity = "0";
      continue;
    }
    const x = Math.min(innerWidth - TAG_PAD - tag.offsetWidth, Math.max(TAG_PAD, a.x));
    const y = Math.min(innerHeight - TAG_PAD - tag.offsetHeight, Math.max(TAG_PAD, a.y));
    tag.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    tag.style.opacity = String(a.alpha);
  }
}

// ---------- hall navigation ----------

function syncHallNav(topicIndex, topicCount) {
  curTopicIndex = topicIndex ?? -1;
  const has = curTopicIndex >= 0;
  if (has && topicNEl) topicNEl.textContent = String(curTopicIndex + 1).padStart(2, "0");
  if (has && topicTotalEl) topicTotalEl.textContent = String(topicCount).padStart(2, "0");
  if (prevBtn) prevBtn.disabled = !has || curTopicIndex <= 0;
  if (nextBtn) nextBtn.disabled = !has || curTopicIndex >= topicCount - 1;
}

function stepTopic(delta) {
  const i = curTopicIndex + delta;
  if (i < 0 || i >= topicBeats.length) return;
  timeline.goTo(topicBeats[i].index);
}

function onPrevClick() {
  stepTopic(-1);
}

function onNextClick() {
  stepTopic(1);
}

function onOpenClick() {
  const b = timeline.beats[timeline.active];
  if (b && b.el.dataset.x3dTopic) openTopic(b.el, { modal: true });
}

function inField(el) {
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

// ---------- topic overlay ----------

// Opened with "Thema" the panel is modal (Tab stays inside, Escape or Schliessen leave it). Opened because
// keyboard focus reached its hidden long text, it is not modal and closes again once focus moves on.
function openTopic(topicEl, { focusHeading = true, modal = false } = {}) {
  if (openTopicEl === topicEl) return;
  if (openTopicEl) closeTopic();

  openTopicEl = topicEl;
  openModal = modal;
  topicEl.classList.add("is-open");
  root.classList.add("x3d-panel-open");

  openLayer = topicEl.closest("[data-x3d-layer]");
  openLayer?.style.setProperty("z-index", "45");

  if (!topicEl.id) {
    topicEl.id = `x3d-topic-${topicEl.dataset.x3dTopic}`;
    addedIds.add(topicEl);
  }
  const heading = topicEl.querySelector("h2, h3");
  if (heading && !heading.id) {
    heading.id = `${topicEl.id}-h`;
    addedIds.add(heading);
  }
  if (heading && !heading.hasAttribute("tabindex")) {
    heading.setAttribute("tabindex", "-1");
    addedTabindex.add(heading);
  }

  openBtn?.setAttribute("aria-expanded", "true");
  openBtn?.setAttribute("aria-controls", topicEl.id);
  if (heading) openBtn?.setAttribute("aria-describedby", heading.id);
  if (closeBtn) closeBtn.hidden = false;

  scrim = document.createElement("div");
  scrim.className = "x3d-scrim";
  scrim.addEventListener("click", closeTopic);
  document.body.append(scrim);

  if (focusHeading && heading) heading.focus();
}

function closeTopic() {
  if (!openTopicEl) return;
  const topicEl = openTopicEl;
  const focusInside = topicEl.contains(document.activeElement) || document.activeElement === closeBtn;

  openTopicEl = null;
  topicEl.classList.remove("is-open");
  root.classList.remove("x3d-panel-open");
  openLayer?.style.removeProperty("z-index");
  openLayer = null;

  openBtn?.setAttribute("aria-expanded", "false");
  if (closeBtn) closeBtn.hidden = true;
  scrim?.remove();
  scrim = null;

  if (focusInside) openBtn?.focus();
}

function focusables(within) {
  const sel = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return [...within.querySelectorAll(sel)].filter((el) => el.getClientRects().length > 0);
}

function trapTab(e) {
  const seq = [...focusables(openTopicEl), closeBtn].filter(Boolean);
  if (!seq.length) return;
  const i = seq.indexOf(document.activeElement);
  e.preventDefault();
  if (e.shiftKey) seq[i <= 0 ? seq.length - 1 : i - 1].focus();
  else seq[i === -1 || i === seq.length - 1 ? 0 : i + 1].focus();
}

function onLongFocus(e) {
  const long = e.target.closest?.("[data-x3d-long]");
  if (!long) return;
  const topic = long.closest("[data-x3d-topic]");
  if (!topic || topic === openTopicEl) return;
  openTopic(topic, { focusHeading: false });
}

function onFocusAway(e) {
  if (!openTopicEl || openModal || !(e.target instanceof Node)) return;
  if (openTopicEl.contains(e.target) || e.target === closeBtn) return;
  closeTopic();
}

function onKeydown(e) {
  if (e.key === "Escape") {
    if (openTopicEl) closeTopic();
    return;
  }
  if (e.key === "Tab" && openTopicEl && openModal) {
    trapTab(e);
    return;
  }
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (openTopicEl || root.dataset.x3dStation !== "hall") return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || inField(document.activeElement)) return;
  e.preventDefault();
  stepTopic(e.key === "ArrowLeft" ? -1 : 1);
}
