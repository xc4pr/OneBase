// Tiny event hub between the scroll timeline, the 3D world, the HUD and the sound.
//
// Events (detail shape):
//   "beat"  { index, prev, station, topicIndex, topicCount, el }  active beat changed (raw scroll)
//   "frame" { anchors: [{ name, x, y, alpha }], speed, time }     after every rendered frame, x/y in CSS px
//   "cue"   { name }                                               one-shot moments: "portal", "morph", "rise"
//   "live"  { on }                                                 3D experience started (after "Eintreten") or stopped
export const bus = new EventTarget();

export const emit = (type, detail = {}) => bus.dispatchEvent(new CustomEvent(type, { detail }));

export function on(type, fn) {
  const handler = (e) => fn(e.detail);
  bus.addEventListener(type, handler);
  return () => bus.removeEventListener(type, handler);
}
