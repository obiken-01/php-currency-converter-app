// Pure trim and strip-tile math for the Studio draft editor. No React.
import { snap, fillSlot } from "./slotEdits";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Strip tile showing time `sec`: index and CSS background-position-x. */
export function tileAt(strip, sec) {
  const raw = strip.interval > 0 ? Math.round(sec / strip.interval) : 0;
  const index = clamp(raw, 0, Math.max(0, strip.count - 1));
  return { index, x: -index * strip.tileWidth };
}

/** Largest in-point that still leaves a full slot of footage. */
export function maxIn(clipSec, slotSec) {
  return snap(Math.max(0, clipSec - slotSec));
}

export function canTrim(clipSec, slotSec) {
  return clipSec >= slotSec;
}

/** Pixel drag offset -> snapped in-point, clamped to the clip. */
export function inFromOffset(offsetPx, pxPerSec, clipSec, slotSec) {
  return snap(clamp(offsetPx / pxPerSec, 0, maxIn(clipSec, slotSec)));
}

export function offsetFromIn(inSec, pxPerSec) {
  return inSec * pxPerSec;
}

/** Photos fit any slot; videos only when long enough to fill it. */
export function pickableForSlot(file, slotSec) {
  return file.kind === "video" ? canTrim(file.durationSec, slotSec) : true;
}

/** Apply a pending { file, inSec } to slot `index`; null (cancel) is a no-op. */
export function applyPending(editList, index, pending) {
  if (pending == null) return editList;
  return fillSlot(editList, index, pending.file, pending.inSec);
}
