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
  // Floor to the 1/30 s grid: rounding to nearest can land past the clip end.
  const frames = Math.floor((clipSec - slotSec) * 30 + 1e-6);
  return Math.round((Math.max(0, frames) / 30) * 1e6) / 1e6;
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

// ---- editor layout ----------------------------------------------------------

/** True when a useStrip value is a loaded strip (not "loading", "failed" or null). */
export const isStrip = (strip) => Boolean(strip) && typeof strip === "object";

export const TRIM_MIN_WINDOW_PX = 80;
const TRIM_MIN_TILES = 3;
const TRIM_MAX_WINDOW_SHARE = 0.8;

/**
 * Pixels per second for the trim strip. Starts at the strip's own scale
 * (tileWidth / interval), then: at least TRIM_MIN_TILES tiles across the view,
 * the window no wider than 80% of the view, and never narrower than 80 px
 * (that last rule wins when they collide).
 */
export function trimScale({ interval, tileWidth }, slotSec, viewWidth) {
  const base = interval > 0 ? tileWidth / interval : tileWidth;
  const lo = TRIM_MIN_WINDOW_PX / slotSec;
  const hiTiles = interval > 0 ? viewWidth / (TRIM_MIN_TILES * interval) : Infinity;
  const hiWindow = (viewWidth * TRIM_MAX_WINDOW_SHARE) / slotSec;
  return Math.max(lo, Math.min(base, hiTiles, hiWindow));
}

/** Selected shot index kept inside a timeline of `length` shots. */
export function clampIndex(index, length) {
  return length > 0 ? clamp(index, 0, length - 1) : 0;
}

/** m:ss.t (floored to tenths), e.g. "0:17.3". */
export function formatTenths(sec) {
  const tenths = Number.isFinite(sec) && sec > 0 ? Math.floor(sec * 10 + 1e-6) : 0;
  const m = Math.floor(tenths / 600);
  const rest = tenths - m * 600;
  return `${m}:${String(Math.floor(rest / 10)).padStart(2, "0")}.${rest % 10}`;
}

/** "03 · 2.0–3.0 · 1.0 s" for a slotRows item. */
export const shotTitle = (item) => `${item.number} · ${item.range} · ${item.segment.durationSec.toFixed(1)} s`;

/** Filmstrip length label, e.g. "1.0s". */
export const shotLength = (sec) => `${sec.toFixed(1)}s`;

const pct = (n) => `${Number(n.toFixed(4))}%`;

/**
 * CSS background-size / -position (percentages) drawing tile `index` of a
 * sprite strip to cover a box of aspect `boxAspect` (width / height), cropped
 * to the tile's centre. Percentages keep it right at any box size.
 */
export function spriteCover(strip, index, boxAspect) {
  const { count, tileWidth: tw, tileHeight: th } = strip;
  // Box is 1 wide and 1/boxAspect tall; scale the sprite so one tile covers it.
  const s = Math.max(1 / tw, 1 / (boxAspect * th));
  const imageW = count * tw * s;
  const imageH = th * s;
  const offsetX = -index * tw * s + (1 - tw * s) / 2;
  const free = 1 - imageW;
  const posX = Math.abs(free) < 1e-9 ? 50 : (offsetX / free) * 100;
  return {
    backgroundSize: `${pct(imageW * 100)} ${pct(imageH * boxAspect * 100)}`,
    backgroundPosition: `${pct(posX)} 50%`,
  };
}
