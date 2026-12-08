(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  const notice = $(".notice");
  const hud = $("#hud");
  const menu = $("#menu");
  const menuBtn = $("#menu-btn");
  const scrim = $(".scrim");
  const live = $("#q-live");
  const toastBox = $(".toasts");
  const hero = $("#start");
  const endEl = $('[data-level="ende"]');
  const stations = $$("[data-station]");
  const levels = {};
  for (const el of $$("[data-level]")) {
    const n = Number(el.dataset.level);
    if (n >= 1 && n <= 5) levels[n] = { n, el, result: $(".result", el), skip: $(".skip", el), finished: false };
  }

  const NAMES = { 1: "Datenlecks", 2: "Systemumbau", 3: "Wer braucht Schutz?", 4: "Rollen-Check", 5: "Bussen-Meter" };
  const state = { best: {}, run: {}, badge: {}, status: {}, slow: false, sound: false, anim: true, current: hero, left: null };

  const quest = () => root.classList.contains("quest");
  const short = matchMedia("(max-width: 39.99em), (max-height: 29.99em)");
  const calm = () => reduce.matches || state.slow;
  const motion = () => (calm() ? "instant" : "smooth");
  const levelOf = (el) => Number(el.closest("[data-level]").dataset.level);

  let said = [];

  function say(text) {
    if (!said.length) queueMicrotask(flush);
    said.push(text);
  }

  function flush() {
    const text = said.join(" ");
    said = [];
    live.textContent = live.textContent === text ? `${text} ` : text;
  }

  const gain = (pts, badge) => (pts ? `+${pts} Punkte${badge ? ` · Abzeichen ${badge}` : ""}.` : "Keine Punkte in diesem Level.");

  const onScreen = (el) => {
    const r = el.getClientRects()[0];
    return Boolean(r) && r.bottom > 0 && r.top < innerHeight;
  };

  const headOf = (el) => $$('[tabindex="-1"]', el).find(onScreen);

  function toast(text, bad) {
    if (!quest()) return;
    const t = document.createElement("p");
    t.className = bad ? "toast is-bad" : "toast";
    t.textContent = text;
    toastBox.replaceChildren(t);
    setTimeout(() => t.remove(), short.matches ? 1600 : 2400);
  }

  function flash(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 600);
  }

  let audio = null;
  const TUNES = {
    on: [[784, 0, 0.12]],
    catch: [[660, 0, 0.07], [990, 0.06, 0.09]],
    leak: [[196, 0, 0.28, 98]],
    good: [[523, 0, 0.12], [784, 0.1, 0.2]],
    bad: [[233, 0, 0.32, 147]],
    step: [[440, 0, 0.12, 660]],
    done: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.32]],
  };

  function sfx(name) {
    if (!state.sound || !audio) return;
    const t = audio.currentTime;
    for (const [f, at, d, to] of TUNES[name]) {
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + at);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + at + d);
      amp.gain.setValueAtTime(0.0001, t + at);
      amp.gain.exponentialRampToValueAtTime(0.09, t + at + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
      osc.connect(amp).connect(audio.destination);
      osc.start(t + at);
      osc.stop(t + at + d + 0.05);
    }
  }

  function toggleSound() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    state.sound = Boolean(Ctx) && !state.sound;
    for (const b of $$('[data-act="sound"]')) b.setAttribute("aria-pressed", String(state.sound));
    if (!Ctx) {
      say("Ton wird von diesem Browser nicht unterstützt.");
      return;
    }
    if (state.sound) {
      audio = audio || new Ctx();
      audio.resume();
      sfx("on");
    }
    say(state.sound ? "Ton an." : "Ton aus.");
  }

  function measure() {
    const n = notice.getBoundingClientRect().height;
    const h = quest() ? hud.getBoundingClientRect().height : 0;
    root.style.setProperty("--notice-h", `${n.toFixed(2)}px`);
    root.style.setProperty("--bar-h", `${(n + h).toFixed(2)}px`);
    const c = chipBox.offsetHeight;
    const loose = c > (innerHeight - n - h) / 3;
    chipBox.classList.toggle("is-loose", loose);
    root.style.setProperty("--chips-h", `${loose || chipBox.classList.contains("is-done") ? 0 : c.toFixed(2)}px`);
  }

  const total = () => [1, 2, 3, 4, 5].reduce((sum, n) => sum + Math.max(state.best[n] || 0, state.run[n] || 0), 0);

  const hudLevel = $("#hud-level");
  const hudScore = $("#hud-score");
  const hudBadges = $(".hud__badges");
  const hudBadgesText = $("#hud-badges");
  const hudCount = $("#hud-count");
  const hexes = $$(".hud__hex");

  function renderHud() {
    const sum = total();
    const earned = Object.keys(state.badge).length;
    hudScore.textContent = String(sum);
    hexes.forEach((h, i) => h.classList.toggle("is-on", Boolean(state.badge[i + 1])));
    hudBadges.classList.toggle("has-any", earned > 0);
    hudBadgesText.textContent = `${earned} von 5 Abzeichen`;
    hudCount.textContent = `${earned}/5`;
    for (let n = 1; n <= 5; n++) {
      const s = state.status[n];
      $(`[data-status="${n}"]`).textContent = s === "done" ? `${state.best[n] || 0} Punkte` : s === "skipped" ? "übersprungen" : "offen";
    }
    const rank = sum >= 800 ? "Gold" : sum >= 500 ? "Silber" : sum > 0 ? "Bronze" : "noch keiner";
    const all = [1, 2, 3, 4, 5].every((n) => state.status[n]);
    $("#sum-title").textContent = all ? "Mission abgeschlossen" : "Zwischenstand";
    $("#sum-score").textContent = String(sum);
    $("#sum-rank").textContent = rank;
    for (const b of $$(".badge")) {
      const on = Boolean(state.badge[b.dataset.badge]);
      b.classList.toggle("is-on", on);
      $(".badge__state", b).textContent = on ? ", erhalten" : ", noch offen";
    }
  }

  function showResult(n, title, text, skipped) {
    const L = levels[n];
    const head = $(".result__title", L.result);
    const cta = $(".result__cta", L.result);
    head.textContent = title;
    $(".result__text", L.result).textContent = text;
    L.result.classList.toggle("is-skipped", skipped);
    L.result.hidden = false;
    L.skip.hidden = true;
    toastBox.replaceChildren();
    renderHud();
    cta.inert = true;
    clearTimeout(L.wait);
    L.wait = setTimeout(() => {
      cta.inert = false;
    }, 700);
    L.result.scrollIntoView({ block: "nearest", behavior: motion() });
    head.focus({ preventScroll: true });
    say(`${title}. ${text}`);
  }

  function finishLevel(n, pts, badge, title, text) {
    const L = levels[n];
    L.finished = true;
    state.best[n] = Math.max(state.best[n] || 0, pts);
    state.run[n] = 0;
    if (badge) state.badge[n] = true;
    state.status[n] = "done";
    sfx("done");
    showResult(n, title, text, false);
  }

  function skipLevel(n) {
    if (n === 1) {
      stopGame();
      idle.hidden = true;
    }
    state.run[n] = 0;
    if (!state.status[n]) state.status[n] = "skipped";
    showResult(n, "Level übersprungen", "Kein Problem: Alle Inhalte bleiben lesbar.", true);
  }

  function go(el) {
    closeMenu(false);
    el.scrollIntoView({ block: "start", behavior: motion() });
    const h = $$('[tabindex="-1"]', el).find((e) => e.getClientRects().length);
    if (h) h.focus({ preventScroll: true });
  }

  function setQuest(on) {
    if (on === quest()) return;
    const here = on ? state.left || hero : state.current;
    if (!on) {
      state.left = state.current;
      closeMenu(false);
      if (game.on) {
        stopGame();
        idle.hidden = false;
        state.run[1] = 0;
        renderHud();
      }
    }
    root.classList.toggle("quest", on);
    measure();
    syncDemo();
    here.scrollIntoView({ block: "start", behavior: "instant" });
    const h = headOf(here) || [$(on ? '.hud [data-act="read"]' : ".readbar__btn")].find(onScreen);
    if (h) h.focus({ preventScroll: true });
    say(on ? "Spielmodus an." : "Spielmodus aus. Alle Inhalte sind ohne Spiel lesbar. Zurück ins Spiel geht es oben mit «Als Spiel erleben».");
  }

  function applyCalm() {
    root.classList.toggle("calm", calm());
    for (const b of $$('[data-act="calm"]')) b.setAttribute("aria-pressed", String(calm()));
    $("#l1-idle").textContent = calm() ? "6 Pakete, ohne Zeitdruck." : "12 Pakete, rund 12 Sekunden.";
    demo.live = false;
    demoStop();
    syncDemo();
  }

  function openMenu() {
    menu.hidden = false;
    scrim.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    hold();
  }

  function closeMenu(focusButton) {
    if (menu.hidden) return;
    menu.hidden = true;
    scrim.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    if (focusButton) menuBtn.focus();
    hold();
  }

  for (const el of [menu, menuBtn]) {
    el.addEventListener("focusout", (e) => {
      const to = e.relatedTarget;
      if (to && to !== menuBtn && !menu.contains(to)) closeMenu(false);
    });
  }

  const seen = new Map();
  const stationWatch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      seen.set(e.target, e.isIntersecting ? e.intersectionRect.height : 0);
      e.target.classList.toggle("is-off", !e.isIntersecting);
    }
    let best = -1;
    for (const [el, h] of seen) {
      if (h > best) {
        best = h;
        state.current = el;
      }
    }
    hudLevel.textContent = state.current.dataset.station;
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });
  stations.forEach((s) => stationWatch.observe(s));

  const arena = $("#arena");
  const field = $(".arena__field", arena);
  const lanes = $$(".lane", arena);
  const gates = $$(".gate", arena);
  const timeBar = $(".arena__time", arena);
  const idle = $(".arena__idle", arena);
  const playBtn = $('[data-act="play"]', arena);
  const stamps = $$("#problem .stamp");
  const LANE = ["KI-Tool", "Cloud im Ausland", "Tabellen"];
  const LABELS = ["Kundendaten", "Lohnliste", "Dossier", "Rechnung", "Belege", "Bewerbung"];
  const game = { on: false, calm: false, paused: false, grace: 0, items: [], plan: [], next: 0, caught: 0, leaks: [0, 0, 0], held: 0, travel: 0, raf: 0, timers: [] };
  const per = () => (game.calm ? 50 : 25);

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function makePlan(slow) {
    const groups = slow ? 2 : 4;
    return [...Array(groups)].flatMap(() => shuffle([0, 1, 2])).map((lane, i) => ({
      lane,
      label: LABELS[i % LABELS.length],
      at: 400 + i * 880 - i * i * 12,
      dur: 3300 - i * 70,
    }));
  }

  function later(fn, ms) {
    game.timers.push(setTimeout(fn, ms));
  }

  function play() {
    const L = levels[1];
    stopGame();
    L.result.hidden = true;
    L.skip.hidden = false;
    L.finished = false;
    Object.assign(game, { on: true, calm: calm(), paused: false, items: [], next: 0, caught: 0, leaks: [0, 0, 0], held: 0, travel: 0 });
    game.plan = makePlan(game.calm);
    const last = game.plan[game.plan.length - 1];
    game.length = last.at + last.dur;
    idle.hidden = true;
    stamps.forEach((s) => {
      s.hidden = true;
    });
    arena.classList.add("is-on");
    syncScenes();
    arena.scrollIntoView({ block: "nearest", behavior: motion() });
    gates[0].focus({ preventScroll: true });
    state.run[1] = 0;
    renderHud();
    timeBar.style.transform = "scaleX(1)";
    if (game.calm) {
      say("Level 1 ohne Zeitdruck: 6 Pakete. Abfangen mit den Knöpfen KI-Tool, Cloud im Ausland und Tabellen oder mit den Tasten 1 bis 3.");
      spawn(game.plan[game.next++]);
      return;
    }
    say("Level 1 läuft: 12 Pakete. Pakete antippen oder anklicken, die Knöpfe darunter drücken oder die Tasten 1 bis 3 nutzen.");
    game.t0 = performance.now();
    if (blocked()) {
      game.paused = true;
      game.pausedAt = game.t0;
      arena.classList.add("is-paused");
      hold();
    } else {
      game.raf = requestAnimationFrame(frame);
    }
  }

  function spawn(p) {
    const el = document.createElement("span");
    el.className = game.calm ? "pk is-calm" : "pk";
    el.textContent = p.label;
    lanes[p.lane].append(el);
    game.items.push({ ...p, el, prog: 0, done: false });
    if (game.calm) say(`Paket ${p.label} unterwegs zu: ${LANE[p.lane]}.`);
  }

  function frame(now) {
    game.raf = 0;
    if (!game.on || game.paused) return;
    const t = now - game.t0 - game.held;
    while (game.next < game.plan.length && game.plan[game.next].at <= t) spawn(game.plan[game.next++]);
    for (const it of game.items) {
      if (it.done) continue;
      if (!game.travel) game.travel = Math.max(0, lanes[0].clientHeight - it.el.offsetHeight);
      it.prog = (t - it.at) / it.dur;
      if (it.prog >= 1) leak(it);
      else {
        it.el.style.transform = `translate3d(0, ${(Math.max(0, it.prog) * game.travel).toFixed(1)}px, 0)`;
        it.el.classList.toggle("is-hot", it.prog > 0.7);
      }
    }
    timeBar.style.transform = `scaleX(${Math.max(0, 1 - t / game.length).toFixed(3)})`;
    if (game.next === game.plan.length && game.items.every((it) => it.done)) {
      later(() => game.on && end(), 450);
      return;
    }
    game.raf = requestAnimationFrame(frame);
  }

  function grab(it) {
    if (!game.on || game.paused || !it || it.done) return;
    it.done = true;
    game.caught += 1;
    it.el.textContent = `+${per()}`;
    it.el.classList.add("is-caught");
    const el = it.el;
    later(() => el.remove(), 400);
    flash(gates[it.lane], "is-block");
    sfx("catch");
    state.run[1] = game.caught * per();
    renderHud();
    if (!game.calm) return;
    timeBar.style.transform = `scaleX(${(1 - game.caught / game.plan.length).toFixed(3)})`;
    if (game.next < game.plan.length) {
      say(`Abgefangen: ${it.label}. ${game.caught} von ${game.plan.length}.`);
      later(() => game.on && spawn(game.plan[game.next++]), 450);
    } else {
      later(() => game.on && end(), 450);
    }
  }

  function grabLane(lane) {
    if (!game.on || game.paused) return;
    let best = null;
    for (const it of game.items) if (!it.done && it.lane === lane && (!best || it.prog > best.prog)) best = it;
    if (best) grab(best);
    else {
      flash(gates[lane], "is-miss");
      if (game.calm) say(`Vor ${LANE[lane]} ist gerade kein Paket.`);
    }
  }

  function leak(it) {
    it.done = true;
    game.leaks[it.lane] += 1;
    it.el.textContent = "Leck!";
    it.el.classList.add("is-leak");
    const el = it.el;
    later(() => el.remove(), 400);
    flash(gates[it.lane], "is-hit");
    sfx("leak");
  }

  function stopGame() {
    cancelAnimationFrame(game.raf);
    game.raf = 0;
    clearTimeout(game.grace);
    game.grace = 0;
    game.timers.forEach(clearTimeout);
    game.timers = [];
    game.on = false;
    game.paused = false;
    game.items.forEach((it) => it.el.remove());
    game.items = [];
    arena.classList.remove("is-on", "is-paused");
    timeBar.style.transform = "scaleX(1)";
    syncScenes();
  }

  function end() {
    const n = game.plan.length;
    const caught = game.caught;
    const leaks = game.leaks.slice();
    const pts = caught * per();
    stopGame();
    idle.hidden = true;
    const badge = caught >= Math.ceil(n * 0.75);
    stamps.forEach((s, i) => {
      s.hidden = false;
      s.textContent = leaks[i] ? `${leaks[i]}× Leck` : "Abgedichtet";
      s.classList.toggle("is-leak", leaks[i] > 0);
    });
    finishLevel(1, pts, badge, badge ? "Level geschafft" : "Level beendet", `${caught} von ${n} Paketen abgefangen. ${gain(pts, badge && "Leck-Stopper")}`);
  }

  function blocked() {
    if (document.hidden || !menu.hidden) return true;
    const r = arena.getBoundingClientRect();
    const lid = hud.getBoundingClientRect().bottom;
    const seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, lid);
    return seen < 0.9 * Math.min(r.height, innerHeight - lid);
  }

  function hold() {
    if (!game.on || game.calm) return;
    if (blocked()) {
      clearTimeout(game.grace);
      game.grace = 0;
      if (game.paused) return;
      game.paused = true;
      arena.classList.add("is-paused");
      cancelAnimationFrame(game.raf);
      game.raf = 0;
      game.pausedAt = performance.now();
      return;
    }
    if (!game.paused || game.grace) return;
    game.grace = setTimeout(() => {
      game.grace = 0;
      if (!game.on || !game.paused || blocked()) return;
      game.paused = false;
      arena.classList.remove("is-paused");
      game.held += performance.now() - game.pausedAt;
      game.raf = requestAnimationFrame(frame);
    }, 800);
  }

  addEventListener("scroll", hold, { passive: true });

  document.addEventListener("visibilitychange", () => {
    root.classList.toggle("is-hidden", document.hidden);
    hold();
    syncDemo();
  });

  addEventListener("resize", () => {
    game.travel = 0;
    measure();
    hold();
  });

  field.addEventListener("pointerdown", (e) => {
    if (!game.on) return;
    if (!arena.contains(document.activeElement)) gates[Math.max(0, lanes.indexOf(e.target.closest(".lane")))].focus({ preventScroll: true });
    const el = e.target.closest(".pk");
    if (el) grab(game.items.find((it) => it.el === el));
  });

  for (const g of gates) {
    g.addEventListener("pointerdown", () => {
      if (!arena.contains(document.activeElement)) g.focus({ preventScroll: true });
    });
  }

  field.addEventListener("mousedown", (e) => e.preventDefault());

  const minis = $$(".mw");
  const miniSeen = new Set();

  function syncScenes() {
    for (const w of minis) {
      w.classList.toggle("is-static", !state.anim);
      w.classList.toggle("is-still", game.on || !miniSeen.has(w));
    }
  }

  const miniWatch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) miniSeen.add(e.target);
      else miniSeen.delete(e.target);
    }
    syncScenes();
  });
  minis.forEach((w) => miniWatch.observe(w));

  const rigs = $$(".rig");
  const switches = $$(".switch");
  const solutionCards = $$("#loesung .card");
  const SW_ON = ["Hosting: Schweiz", "Zugriff: nur Befugte", "Werkzeuge: 1 System mit KI"];
  const SW_OFF = ["Hosting: Ausland", "Zugriff: alle", "Werkzeuge: 5 Systeme"];
  const SW_CLAIM = ["Ihre Daten verlassen die Schweiz nie.", "Jede Person sieht nur, was sie braucht.", "Ein System statt fünf, KI übernimmt Routinearbeit."];
  const sw = { on: [false, false, false], ever: [false, false, false] };

  function setSwitch(i, on) {
    sw.on[i] = on;
    switches[i].setAttribute("aria-pressed", String(on));
    rigs[i].classList.toggle("is-on", on);
    solutionCards[i].classList.toggle("is-lit", on);
  }

  function flip(i) {
    setSwitch(i, !sw.on[i]);
    const count = sw.on.filter(Boolean).length;
    if (sw.on[i] && !sw.ever[i]) {
      sw.ever[i] = true;
      state.run[2] = sw.ever.filter(Boolean).length * 50;
      renderHud();
    }
    sfx(sw.on[i] ? "step" : "bad");
    if (count === 3 && !levels[2].finished) {
      finishLevel(2, 150, true, "Level geschafft", `Hosting in der Schweiz, Zugriff nur für Befugte, ein System statt fünf. ${gain(150, "Schweizer Tresor")}`);
      return;
    }
    if (sw.on[i]) {
      say(`${SW_ON[i]}. ${count} von 3 Schaltern umgelegt.`);
      toast(SW_CLAIM[i]);
    } else {
      say(`${SW_OFF[i]}. ${count} von 3 Schaltern umgelegt.`);
      toastBox.replaceChildren();
    }
  }

  const l3 = levels[3].el;
  const chips = $$(".chip", l3);
  const chipBox = $(".chips", l3);
  const SLOT_NAME = { arzt: "Arztpraxen", treuhand: "Treuhand", kanzlei: "Kanzleien", hr: "HR-Abteilungen" };
  const match = { pick: null, wrong: 0, got: 0 };

  function choose(chip) {
    if (chip.classList.contains("is-used")) {
      say(`Die Datenkarte «${chip.textContent}» ist schon zugeordnet.`);
      return;
    }
    const on = match.pick !== chip;
    match.pick = on ? chip : null;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(on && c === chip)));
    l3.classList.toggle("is-picking", on);
    say(on ? `Datenkarte «${chip.textContent}» gewählt. Wählen Sie jetzt bei der passenden Zielgruppe «Zuordnen».` : "Auswahl aufgehoben.");
  }

  function place(slot) {
    const item = slot.closest(".audience-item");
    const name = SLOT_NAME[slot.dataset.slot];
    if (slot.classList.contains("is-done")) {
      say(`Bei ${name} ist schon eine Datenkarte zugeordnet.`);
      return;
    }
    const chip = match.pick;
    if (!chip) {
      say("Wählen Sie zuerst oben eine Datenkarte.");
      toast("Zuerst eine Datenkarte wählen", true);
      flash(chipBox, "is-wrong");
      return;
    }
    match.pick = null;
    l3.classList.remove("is-picking");
    chip.setAttribute("aria-pressed", "false");
    if (chip.dataset.chip !== slot.dataset.slot) {
      match.wrong += 1;
      flash(item, "is-wrong");
      sfx("bad");
      say(`Passt nicht: «${chip.textContent}» gehört nicht zu ${name}. Tipp: Das Wort steht in einer der Beschreibungen.`);
      toast(`Passt nicht zu ${name}`, true);
      chip.focus({ preventScroll: true });
      return;
    }
    chip.classList.add("is-used");
    chip.setAttribute("aria-label", `${chip.textContent}, zugeordnet`);
    slot.classList.add("is-done");
    $(".slot__do", slot).hidden = true;
    const got = $(".slot__got", slot);
    got.textContent = `Zugeordnet: ${chip.textContent}`;
    got.hidden = false;
    item.classList.add("is-done");
    match.got += 1;
    state.run[3] = match.got * 50;
    renderHud();
    sfx("good");
    if (match.got === 4) {
      chipBox.classList.add("is-done");
      measure();
      finishLevel(3, 200, match.wrong === 0, "Level geschafft", `Alle vier Datenkarten richtig zugeordnet. ${gain(200, match.wrong === 0 && "Volltreffer")}`);
      return;
    }
    say(`Richtig: «${chip.textContent}» gehört zu ${name}. ${match.got} von 4 zugeordnet.`);
    toast(`Richtig: ${name}`);
    const nextChip = chips.find((c) => !c.classList.contains("is-used"));
    if (nextChip) nextChip.focus({ preventScroll: true });
  }

  const l4 = levels[4].el;
  const AREAS = { suche: "Suche", pendenzen: "Pendenzen", mandate: "Mandate", dateien: "Dateien", ki: "KI-Assistent", kyc: "KYC", crm: "CRM", portal: "Kundenportal", absenz: "Absenz & Übernahme", lohn: "Lohndaten" };
  const ROLES = {
    lead: ["Mandatsleitung", ["suche", "pendenzen", "mandate", "dateien", "ki", "kyc", "crm", "portal", "absenz"]],
    hr: ["HR", ["suche", "pendenzen", "dateien", "ki", "absenz", "lohn"]],
    desk: ["Empfang", ["suche", "pendenzen", "portal", "absenz"]],
  };
  const areaEls = $$("[data-area]", l4).filter((el) => el.tagName !== "BUTTON");
  const hits = $$("button[data-area]", l4);
  const roleBtns = $$(".role", l4);
  const roleName = $("#role-name");
  const logList = $("#log");
  const logEmpty = $(".log__empty", logList);
  const START = 9 * 60 + 12;
  const rc = { role: "lead", denied: 0, clock: START, last: "", lastAt: 0, played: false };

  function setRole(role, quiet) {
    rc.role = role;
    const [name, can] = ROLES[role];
    roleBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.role === role)));
    roleName.textContent = name;
    for (const el of areaEls) el.classList.toggle("is-shut", !can.includes(el.dataset.area));
    for (const b of hits) b.setAttribute("aria-label", `${AREAS[b.dataset.area]} öffnen${can.includes(b.dataset.area) ? "" : ", gesperrt"}`);
    if (quiet) return;
    rc.played = true;
    const shut = Object.keys(AREAS).filter((a) => !can.includes(a)).map((a) => AREAS[a]);
    say(`Rolle ${name}. Gesperrt: ${shut.join(", ")}.`);
    toast(`Rolle: ${name}`);
    sfx("step");
  }

  function log(text, ok) {
    logEmpty.remove();
    const li = document.createElement("li");
    const time = document.createElement("time");
    const what = document.createElement("span");
    const res = document.createElement("strong");
    const m = rc.clock % 1440;
    rc.clock += 1;
    time.textContent = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    what.textContent = text;
    res.className = ok ? "is-yes" : "is-no";
    res.textContent = ok ? "erlaubt" : "verweigert";
    li.append(time, what, res);
    logList.prepend(li);
    while (logList.children.length > 4) logList.lastElementChild.remove();
  }

  function openArea(btn) {
    const area = btn.dataset.area;
    const [name, can] = ROLES[rc.role];
    const ok = can.includes(area);
    const key = `${rc.role}/${area}`;
    const now = performance.now();
    if (!ok && key === rc.last && now - rc.lastAt < 1000) return;
    if (!ok) {
      rc.last = key;
      rc.lastAt = now;
    }
    rc.played = true;
    log(`${name} öffnet ${AREAS[area]}`, ok);
    flash(btn.parentElement, ok ? "is-open" : "is-denied");
    if (!ok) {
      rc.denied += 1;
      sfx("bad");
      say(`Verweigert und protokolliert: Die Rolle ${name} hat keinen Zugriff auf ${AREAS[area]}.`);
      toast(`Verweigert: ${AREAS[area]}`, true);
      return;
    }
    if (area !== "lohn" || levels[4].finished) {
      sfx("good");
      say(`${AREAS[area]} geöffnet. Zugriff protokolliert.`);
      return;
    }
    const pts = Math.max(50, 200 - 50 * rc.denied);
    const badge = rc.denied <= 1;
    finishLevel(4, pts, badge, "Level geschafft", `Nur HR sieht die Lohndaten. ${gain(pts, badge && "Rechte-Wächter")}`);
  }

  const app = $(".app", l4);
  const crowd = $(".crowd", l4);
  const curs = {};
  for (const el of $$(".cur", crowd)) curs[el.dataset.who] = { el, x: 0, y: 0, seq: 0, busy: false, at: null };
  const PLAN = [["desk", "lohn"], ["hr", "lohn"], ["lead", "kyc"], ["desk", "kyc"], ["hr", "mandate"], ["lead", "mandate"], ["desk", "portal"], ["lead", "lohn"], ["hr", "dateien"]];
  const AIM = [0.12, 0.15];
  const narrow = matchMedia("(max-width: 39.99em)");
  const demo = { seen: false, hold: false, live: false, i: 0, timers: [], idle: 0 };

  function demoLater(fn, ms) {
    demo.timers.push(setTimeout(fn, ms));
  }

  function band() {
    const box = crowd.getBoundingClientRect();
    const top = Math.max(0, hud.getBoundingClientRect().bottom - box.top);
    return { box, top, bottom: Math.max(top + 80, Math.min(box.height, innerHeight - box.top)) };
  }

  function moveCur(c, x, y) {
    const { box } = band();
    c.x = Math.max(6, Math.min(x, box.width - c.el.offsetWidth - 8));
    c.y = Math.max(6, Math.min(y, box.height - 40));
    c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
  }

  function inView(el) {
    const r = el.getBoundingClientRect();
    const mid = r.top + r.height / 2;
    return mid > hud.getBoundingClientRect().bottom + 40 && mid < innerHeight - 60;
  }

  function nextTry(near) {
    for (let k = 0; k < PLAN.length; k++) {
      const [who, area] = PLAN[(demo.i + k) % PLAN.length];
      const found = areaEls.filter((a) => a.dataset.area === area && a.getClientRects().length);
      const el = found.find((a) => a.classList.contains("tile")) || found[0];
      if (el && (!near || inView(el))) {
        demo.i = (demo.i + k + 1) % PLAN.length;
        return { who, area, el };
      }
    }
    return null;
  }

  function spotOf(el) {
    const box = crowd.getBoundingClientRect();
    const r = (el.querySelector(".tile__icon") || el).getBoundingClientRect();
    return [r.left - box.left + r.width * AIM[0], r.top - box.top + r.height * AIM[1]];
  }

  function park(c) {
    const taken = Object.values(curs).filter((k) => k !== c).map((k) => k.at);
    const free = areaEls.filter((el) => el.classList.contains("tile") && el.getClientRects().length && inView(el) && !taken.includes(el));
    if (!free.length) return;
    c.at = free[Math.floor(Math.random() * free.length)];
    moveCur(c, ...spotOf(c.at));
  }

  function aimAt(t, only) {
    const c = curs[t.who];
    const [name, can] = ROLES[t.who];
    const ok = can.includes(t.area);
    const [x, y] = spotOf(t.el);
    c.at = t.el;
    c.seq += 1;
    for (const k of Object.values(curs)) {
      k.el.classList.remove("is-fx");
      if (only && k !== c) k.el.classList.remove("is-on");
    }
    c.el.classList.add("is-on");
    moveCur(c, x, y);
    const hit = (manual) => {
      c.el.classList.toggle("is-no", !ok);
      c.el.classList.add("is-fx");
      flash(c.el, "is-tap");
      flash(t.el, ok ? "is-open" : "is-denied");
      if (manual || !rc.played) log(`${name} öffnet ${AREAS[t.area]}`, ok);
    };
    return { c, ok, name, hit, x, y, seq: c.seq };
  }

  function wander(skip) {
    const idle = Object.entries(curs).filter(([who, c]) => who !== skip && !c.busy);
    if (!idle.length) return;
    park(idle[Math.floor(Math.random() * idle.length)][1]);
  }

  function demoTick() {
    const t = nextTry(true);
    if (t) {
      const a = aimAt(t, narrow.matches);
      a.c.busy = true;
      demoLater(a.hit, 950);
      demoLater(() => {
        if (a.c.seq !== a.seq) return;
        a.c.busy = false;
        a.c.el.classList.remove("is-fx");
        park(a.c);
      }, 2500);
    }
    if (!narrow.matches) wander(t && t.who);
    demoLater(demoTick, 2100);
  }

  function demoStart() {
    const { box, top, bottom } = band();
    const h = bottom - top;
    const spots = { lead: [0.6, 0.3], hr: [0.18, 0.5], desk: [0.42, 0.72] };
    for (const [who, c] of Object.entries(curs)) {
      c.busy = false;
      c.el.classList.add("is-jump");
      moveCur(c, box.width * spots[who][0], top + h * spots[who][1]);
      void c.el.offsetWidth;
      c.el.classList.remove("is-jump");
      if (!narrow.matches || who === "lead") c.el.classList.add("is-on");
    }
    demoLater(demoTick, 600);
  }

  function demoStop() {
    demo.timers.forEach(clearTimeout);
    demo.timers = [];
    for (const c of Object.values(curs)) c.el.classList.remove("is-on", "is-fx", "is-tap");
    for (const el of areaEls) el.classList.remove("is-open", "is-denied");
  }

  function syncDemo() {
    const run = quest() && !calm() && state.anim && demo.seen && !demo.hold && !document.hidden;
    if (run === demo.live) return;
    demo.live = run;
    if (run) demoStart();
    else demoStop();
  }

  function holdDemo() {
    demo.hold = true;
    clearTimeout(demo.idle);
    demo.idle = setTimeout(() => {
      demo.hold = false;
      syncDemo();
    }, 12000);
    syncDemo();
  }

  const feats = $$(".feat", l4);
  const featLine = $("#feat-line");
  const FEAT = {
    roles: "Rollen und Rechte pro Abteilung.",
    log: "Jeder Zugriff wird protokolliert.",
    ai: "Belege erfassen, Entwürfe schreiben, Fristen überwachen. Sie prüfen und entscheiden.",
    ch: "Server, Backups und KI laufen in Rechenzentren in der Schweiz.",
  };

  function spot(b) {
    const key = app.dataset.spot === b.dataset.feat ? "" : b.dataset.feat;
    app.dataset.spot = key;
    feats.forEach((f) => f.setAttribute("aria-pressed", String(f.dataset.feat === key)));
    featLine.textContent = FEAT[key] || "";
    featLine.hidden = !key;
    if (key) say(FEAT[key]);
  }

  function tryOne() {
    const t = nextTry(true) || nextTry(false);
    if (!t) return;
    const a = aimAt(t, !demo.live);
    a.hit(true);
    say(`${a.name} öffnet ${AREAS[t.area]}: ${a.ok ? "erlaubt" : "verweigert"}.`);
  }

  new IntersectionObserver((entries) => {
    demo.seen = entries[entries.length - 1].isIntersecting;
    syncDemo();
  }, { rootMargin: "-25% 0px -25% 0px" }).observe(app);

  l4.addEventListener("click", (e) => {
    if (!e.target.closest('[data-act="anim"]')) holdDemo();
  });

  l4.addEventListener("focusin", (e) => {
    if (e.target.matches('button:not([data-act="anim"])')) holdDemo();
  });

  const quiz = $("#quiz");
  const steps = $$(".quiz__step", quiz);
  const meter = $(".meter", quiz);
  const meterNum = $("#meter-num");
  const qz = { right: 0, lock: 0, open: 0 };

  function bring(first, last) {
    const lid = hud.getBoundingClientRect().bottom + 12;
    const floor = innerHeight - 12;
    const top = first.getBoundingClientRect().top;
    const bottom = last.getBoundingClientRect().bottom;
    let dy = 0;
    if (bottom - top > floor - lid || bottom > floor) dy = bottom - floor;
    else if (top < lid) dy = top - lid;
    if (Math.abs(dy) >= 1) scrollBy({ top: dy, behavior: motion() });
  }

  function answer(opt) {
    if (performance.now() < qz.open) return;
    const step = opt.closest(".quiz__step");
    if (step.classList.contains("is-answered")) {
      say("Diese Frage ist schon beantwortet.");
      return;
    }
    step.classList.add("is-answered");
    const i = steps.indexOf(step);
    const ok = opt.dataset.ok === "1";
    for (const o of $$(".opt", step)) {
      const right = o.dataset.ok === "1";
      o.classList.add(right ? "is-right" : "is-wrong");
      $(".opt__mark", o).textContent = right ? "richtig" : "falsch";
    }
    opt.classList.add("is-chosen");
    const verdict = $(".quiz__verdict", step);
    verdict.textContent = i === 1 ? (ok ? "Richtig. So steht es im Text oben." : "Der Satz stimmt. So steht es im Text oben.") : ok ? "Richtig." : "Die richtige Antwort ist markiert.";
    verdict.classList.toggle("is-yes", ok);
    verdict.classList.toggle("is-no", !ok);
    const fb = $(".quiz__fb", step);
    fb.hidden = false;
    if (ok) qz.right += 1;
    state.run[5] = qz.right * 50;
    renderHud();
    sfx(ok ? "good" : "bad");
    if (i === 0) {
      meter.classList.add("is-full");
      meterNum.textContent = "CHF 250’000";
    }
    const quote = $(".quiz__quote", step);
    say(quote ? `${verdict.textContent} ${quote.textContent}` : verdict.textContent);
    if (i < steps.length - 1) {
      const next = $(".quiz__next", step);
      next.hidden = false;
      qz.lock = performance.now() + 600;
      bring(i === 0 ? meter : fb, fb);
      next.focus({ preventScroll: true });
      return;
    }
    const pts = qz.right * 50;
    const all = qz.right === 3;
    finishLevel(5, pts, all, all ? "Level geschafft" : "Level beendet", `${qz.right} von 3 Antworten richtig. ${gain(pts, all && "Paragrafen-Fuchs")}`);
  }

  function nextQuestion(b) {
    const step = b.closest(".quiz__step");
    const next = steps[steps.indexOf(step) + 1];
    if (performance.now() < qz.lock || !next || !step.classList.contains("is-answered")) return;
    b.hidden = true;
    next.hidden = false;
    qz.open = performance.now() + 600;
    next.scrollIntoView({ block: "start", behavior: motion() });
    $(".opt", next).focus({ preventScroll: true });
  }

  function resetLevel(n) {
    const L = levels[n];
    L.finished = false;
    state.run[n] = 0;
    L.result.hidden = true;
    L.skip.hidden = false;
    if (n === 1) {
      stopGame();
      idle.hidden = false;
      stamps.forEach((s) => {
        s.hidden = true;
      });
    }
    if (n === 2) {
      [0, 1, 2].forEach((i) => setSwitch(i, false));
      sw.ever = [false, false, false];
    }
    if (n === 3) {
      Object.assign(match, { pick: null, wrong: 0, got: 0 });
      l3.classList.remove("is-picking");
      chipBox.classList.remove("is-done");
      measure();
      chips.forEach((c) => {
        c.classList.remove("is-used");
        c.removeAttribute("aria-label");
        c.setAttribute("aria-pressed", "false");
      });
      for (const item of $$(".audience-item", l3)) {
        const slot = $(".slot", item);
        item.classList.remove("is-done", "is-wrong");
        slot.classList.remove("is-done");
        $(".slot__do", slot).hidden = false;
        $(".slot__got", slot).hidden = true;
      }
    }
    if (n === 4) {
      rc.denied = 0;
      rc.clock = START;
      rc.last = "";
      rc.played = false;
      setRole("lead", true);
      logList.replaceChildren(logEmpty);
      areaEls.forEach((el) => el.classList.remove("is-open", "is-denied"));
    }
    if (n === 5) {
      qz.right = 0;
      qz.lock = 0;
      qz.open = 0;
      meter.classList.remove("is-full");
      meterNum.textContent = "?";
      steps.forEach((step, i) => {
        step.hidden = i > 0;
        step.classList.remove("is-answered");
        $(".quiz__fb", step).hidden = true;
        $$(".quiz__next", step).forEach((b) => {
          b.hidden = false;
        });
        for (const o of $$(".opt", step)) {
          o.classList.remove("is-right", "is-wrong", "is-chosen");
          $(".opt__mark", o).textContent = "";
        }
      });
    }
  }

  const FIRST = { 1: () => playBtn, 2: () => switches[0], 3: () => chips[0], 4: () => roleBtns[0], 5: () => $(".opt", steps[0]) };

  function replay(n) {
    resetLevel(n);
    renderHud();
    const first = FIRST[n]();
    first.focus({ preventScroll: true });
    first.scrollIntoView({ block: "nearest", behavior: motion() });
    say(`Level ${n} von vorn: ${NAMES[n]}.`);
  }

  function resetAll() {
    for (let n = 1; n <= 5; n++) resetLevel(n);
    Object.assign(state, { best: {}, run: {}, badge: {}, status: {} });
    renderHud();
  }

  const acts = {
    start() {
      if (!quest()) setQuest(true);
      go(levels[1].el);
      say("Mission gestartet. Level 1 von 5: Datenlecks.");
    },
    read() {
      setQuest(false);
    },
    quest() {
      setQuest(true);
    },
    play() {
      play();
    },
    skip(b) {
      skipLevel(levelOf(b));
    },
    next(b) {
      const n = levelOf(b);
      go(n < 5 ? levels[n + 1].el : endEl);
    },
    replay(b) {
      replay(levelOf(b));
    },
    again() {
      resetAll();
      go(levels[1].el);
      say("Neue Mission. Level 1 von 5: Datenlecks.");
    },
    calm() {
      closeMenu(true);
      if (reduce.matches) {
        applyCalm();
        say("Ohne Zeitdruck bleibt an, weil Ihr Gerät reduzierte Bewegung verlangt.");
        return;
      }
      state.slow = !state.slow;
      say(state.slow ? "Ohne Zeitdruck: an." : "Ohne Zeitdruck: aus.");
      applyCalm();
      if (game.on) play();
    },
    calmplay() {
      if (!calm()) {
        state.slow = true;
        say("Ohne Zeitdruck: an.");
        applyCalm();
      }
      play();
    },
    sound() {
      toggleSound();
    },
    anim() {
      state.anim = !state.anim;
      root.classList.toggle("no-anim", !state.anim);
      for (const b of $$('[data-act="anim"]')) b.setAttribute("aria-pressed", String(state.anim));
      syncScenes();
      demo.hold = false;
      clearTimeout(demo.idle);
      syncDemo();
      say(state.anim ? "Animation an." : "Animation aus.");
    },
    nextq(b) {
      nextQuestion(b);
    },
    attempt() {
      tryOne();
    },
  };

  document.addEventListener("click", (e) => {
    if (!menu.hidden && !e.target.closest("#menu, #menu-btn")) closeMenu(false);
    const b = e.target.closest("button, a");
    if (!b) return;
    if (b === menuBtn) {
      if (menu.hidden) openMenu();
      else closeMenu(false);
      return;
    }
    if (b.matches('a[href="#vorschau"]') && quest()) {
      e.preventDefault();
      go(levels[4].el);
      return;
    }
    if (b.dataset.act) acts[b.dataset.act](b);
    else if (b.dataset.go) go(document.getElementById(b.dataset.go));
    else if (b.dataset.lane) grabLane(Number(b.dataset.lane));
    else if (b.dataset.sw) flip(Number(b.dataset.sw));
    else if (b.dataset.chip) choose(b);
    else if (b.dataset.slot) place(b);
    else if (b.dataset.role) setRole(b.dataset.role);
    else if (b.dataset.area) openArea(b);
    else if (b.dataset.feat) spot(b);
    else if (b.classList.contains("opt")) answer(b);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      closeMenu(menu.contains(document.activeElement));
      return;
    }
    if (!game.on || game.paused || e.altKey || e.ctrlKey || e.metaKey || !/^[123]$/.test(e.key) || !arena.contains(document.activeElement)) return;
    e.preventDefault();
    grabLane(Number(e.key) - 1);
  });

  reduce.addEventListener("change", applyCalm);
  narrow.addEventListener("change", () => {
    demo.live = false;
    demoStop();
    syncDemo();
  });
  const sizer = new ResizeObserver(measure);
  sizer.observe(notice);
  sizer.observe(hud);
  sizer.observe(chipBox);

  root.classList.add("q-ready");
  applyCalm();
  measure();
  setRole("lead", true);
  renderHud();
})();
