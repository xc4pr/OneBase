// Synthesised sound for the 3D scene. Everything is built from oscillators, filters, gains, a
// generated noise buffer and a generated convolver impulse response, no audio files, no network.
// Sound is off by default. main.js calls enable() from a user gesture and disable() when the user
// turns sound off or leaves 3D mode. Both can be called repeatedly and never throw.
import { on } from "./bus.js";

const FADE_IN = 1.2;
const FADE_OUT = 0.5;
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const MORPH_ROOT = 220;

// per station: lowpass cutoff (Hz), drone bed gain, wind gain, shimmer gain, extra detune on the
// second drone voice (cents) and the gain of a third, higher drone voice (a ninth above the root)
const STATIONS = {
  hero: { cutoff: 1100, drone: 0.07, wind: 0.03, shimmer: 0.016, detune: 5, third: 0 },
  problem: { cutoff: 460, drone: 0.085, wind: 0.036, shimmer: 0.01, detune: 34, third: 0 },
  solution: { cutoff: 1700, drone: 0.065, wind: 0.03, shimmer: 0.032, detune: 4, third: 0.007 },
  hall: { cutoff: 2000, drone: 0.055, wind: 0.02, shimmer: 0.07, detune: 3, third: 0.01 },
  preview: { cutoff: 1300, drone: 0.06, wind: 0.023, shimmer: 0.04, detune: 4, third: 0.007 },
  closing: { cutoff: 2600, drone: 0.07, wind: 0.03, shimmer: 0.06, detune: 0, third: 0.036 },
};

export function createAudio() {
  let ctx = null;
  let graph = null;
  let enabled = false;
  let offs = [];
  let suspendTimer = null;
  let lastFrame = 0;
  let smoothSpeed = 0;
  let state = STATIONS.hero;

  function makeNoiseBuffer(seconds) {
    const len = Math.max(1, Math.round(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function makeImpulse(seconds, decay) {
    const len = Math.max(1, Math.round(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function build() {
    // signal flow: every source feeds the compressor, which feeds the master fader, which fades
    // in and out and is the only node that ever reaches the destination. That keeps the loudest
    // mix moments (a cue landing on top of the hall ambience) pinned near -20 dBFS, never louder.
    const master = ctx.createGain();
    master.gain.value = 0;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 4;
    compressor.ratio.value = 2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.2;
    compressor.connect(master);
    master.connect(ctx.destination);

    // low drone: two slightly detuned oscillators through a shared lowpass with a slow LFO
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = STATIONS.hero.cutoff;
    droneFilter.Q.value = 0.6;
    const droneGain = ctx.createGain();
    droneGain.gain.value = STATIONS.hero.drone;
    droneFilter.connect(droneGain);
    droneGain.connect(compressor);

    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = 82.5;
    osc2.detune.value = STATIONS.hero.detune;
    osc1.connect(droneFilter);
    osc2.connect(droneFilter);

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    // a third, higher drone voice (root + fifth + ninth), mostly silent, lifted for the closing chord
    const thirdOsc = ctx.createOscillator();
    thirdOsc.type = "triangle";
    thirdOsc.frequency.value = 123.47;
    const thirdGain = ctx.createGain();
    thirdGain.gain.value = STATIONS.hero.third;
    thirdOsc.connect(thirdGain);
    thirdGain.connect(compressor);

    // airy wind: band-passed noise
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = makeNoiseBuffer(4);
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.5;
    const windGain = ctx.createGain();
    windGain.gain.value = STATIONS.hero.wind;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(compressor);

    // very quiet high shimmer, louder in the hall
    const shimmerSrc = ctx.createBufferSource();
    shimmerSrc.buffer = makeNoiseBuffer(4);
    shimmerSrc.loop = true;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = "bandpass";
    shimmerFilter.frequency.value = 5400;
    shimmerFilter.Q.value = 0.8;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = STATIONS.hero.shimmer;
    shimmerSrc.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(compressor);

    // reverb send used by the one-shot cues, a generated impulse response feeds a convolver
    const convolver = ctx.createConvolver();
    convolver.normalize = true;
    convolver.buffer = makeImpulse(2.4, 2.6);
    const sendGain = ctx.createGain();
    sendGain.gain.value = 0.35;
    const cueBus = ctx.createGain();
    cueBus.gain.value = 1;
    cueBus.connect(compressor);
    cueBus.connect(sendGain);
    sendGain.connect(convolver);
    convolver.connect(compressor);

    osc1.start();
    osc2.start();
    lfo.start();
    thirdOsc.start();
    windSrc.start();
    shimmerSrc.start();

    return { master, compressor, droneFilter, droneGain, osc2, thirdGain, windGain, shimmerGain, cueBus };
  }

  function onBeat(detail) {
    if (!graph) return;
    const s = STATIONS[detail.station] || STATIONS.hero;
    state = s;
    const now = ctx.currentTime;
    const t = 0.5;
    graph.droneFilter.frequency.setTargetAtTime(s.cutoff, now, t);
    graph.droneGain.gain.setTargetAtTime(s.drone, now, t);
    graph.windGain.gain.setTargetAtTime(s.wind, now, t);
    graph.shimmerGain.gain.setTargetAtTime(s.shimmer, now, t);
    graph.osc2.detune.setTargetAtTime(s.detune, now, t);
    graph.thirdGain.gain.setTargetAtTime(s.third, now, t);
  }

  function onFrame(detail) {
    if (!graph) return;
    const now = ctx.currentTime;
    if (now - lastFrame < 1 / 15) return;
    lastFrame = now;
    const speed = typeof detail.speed === "number" ? detail.speed : 0;
    smoothSpeed += (speed - smoothSpeed) * 0.25;
    const wind = Math.min(0.09, state.wind + smoothSpeed * 0.028);
    const cutoff = Math.min(6000, state.cutoff + smoothSpeed * 700);
    graph.windGain.gain.setTargetAtTime(wind, now, 0.2);
    graph.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.2);
  }

  function onCue(detail) {
    if (!graph) return;
    if (detail.name === "portal") playPortal();
    else if (detail.name === "morph") playMorph();
    else if (detail.name === "rise") playRise();
  }

  function playPortal() {
    const now = ctx.currentTime;
    const dur = 1.1;
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + dur * 0.85);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(graph.cueBus);
    noise.start(now);
    noise.stop(now + dur + 0.05);

    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.5);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.055, now + 0.05);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    sub.connect(subGain);
    subGain.connect(graph.cueBus);
    sub.start(now);
    sub.stop(now + 0.65);
  }

  function playMorph() {
    const now = ctx.currentTime;
    const step = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
    const freq = MORPH_ROOT * Math.pow(2, step / 12);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const partial = ctx.createOscillator();
    partial.type = "triangle";
    partial.frequency.value = freq * 2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(gain);
    partial.connect(gain);
    gain.connect(graph.cueBus);
    osc.start(now);
    partial.start(now);
    osc.stop(now + 0.55);
    partial.stop(now + 0.55);
  }

  function playRise() {
    const now = ctx.currentTime;
    const dur = 1.4;
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + dur * 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.2);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(graph.cueBus);
    noise.start(now);
    noise.stop(now + dur + 0.3);

    const dGain = graph.droneGain.gain;
    const tGain = graph.thirdGain.gain;
    const baseD = state.drone;
    const baseT = state.third;
    dGain.cancelScheduledValues(now);
    dGain.setValueAtTime(dGain.value, now);
    dGain.linearRampToValueAtTime(baseD + 0.03, now + dur * 0.6);
    dGain.linearRampToValueAtTime(baseD, now + dur + 0.4);
    tGain.cancelScheduledValues(now);
    tGain.setValueAtTime(tGain.value, now);
    tGain.linearRampToValueAtTime(Math.max(baseT, 0.02) + 0.02, now + dur * 0.6);
    tGain.linearRampToValueAtTime(baseT, now + dur + 0.4);
  }

  function playTick() {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.03);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(graph.compressor);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function onClick(e) {
    if (!graph) return;
    if (e.target instanceof Element && e.target.closest(".x3d-btn")) playTick();
  }

  function onVisibility() {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (enabled) ctx.resume().catch(() => {});
  }

  function enable() {
    if (enabled) return true;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
      }
      if (!graph) graph = build();
      ctx.resume().catch(() => {});
      clearTimeout(suspendTimer);
      const now = ctx.currentTime;
      graph.master.gain.cancelScheduledValues(now);
      graph.master.gain.setValueAtTime(graph.master.gain.value, now);
      graph.master.gain.linearRampToValueAtTime(1, now + FADE_IN);
      document.addEventListener("click", onClick);
      document.addEventListener("visibilitychange", onVisibility);
      offs.push(on("beat", onBeat), on("frame", onFrame), on("cue", onCue));
      onBeat({ station: document.documentElement.dataset.x3dStation });
      enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  function disable() {
    if (!enabled) return;
    enabled = false;
    document.removeEventListener("click", onClick);
    document.removeEventListener("visibilitychange", onVisibility);
    for (const off of offs) off();
    offs = [];
    if (ctx && graph) {
      const now = ctx.currentTime;
      graph.master.gain.cancelScheduledValues(now);
      graph.master.gain.setValueAtTime(graph.master.gain.value, now);
      graph.master.gain.linearRampToValueAtTime(0, now + FADE_OUT);
    }
    clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => {
      if (ctx) ctx.suspend().catch(() => {});
    }, FADE_OUT * 1000 + 80);
  }

  return {
    enable,
    disable,
    get on() {
      return enabled;
    },
  };
}
