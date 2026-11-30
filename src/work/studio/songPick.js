// Pure math for the song picker: where a window sits on the song.
import { formatTime } from "./slotEdits";

const round3 = (n) => Math.round(n * 1000) / 1000;

/** For "all", the start can go up to this many seconds before the song's end. */
export const ALL_MIN_SEC = 5;

/**
 * Where the service stops using the song: its last beat (librosa's last beat
 * is often seconds before the song's end), else the song's end.
 */
export function usableEnd(beats, durationSec) {
  return beats && beats.length ? Math.min(beats[beats.length - 1], durationSec) : durationSec;
}

/** Seconds of song the clip uses: the template's length, else Length (or the rest of the usable song for "all"). Never more than the usable song. */
export function windowSec({ length, templateSec, durationSec, beats, startSec }) {
  const end = usableEnd(beats, durationSec);
  let sec;
  if (templateSec) sec = templateSec;
  else if (length === "all") sec = end - (startSec || 0);
  else sec = Number(length);
  return Math.max(0, Math.min(sec, end));
}

/**
 * The latest start the service accepts: a template (or fixed Length) must fit
 * before the last beat; "all" needs at least one beat after the start, so it
 * stops at the second-to-last beat (and ALL_MIN_SEC before the end).
 */
export function maxStart({ length, templateSec, durationSec, beats }) {
  const end = usableEnd(beats, durationSec);
  const secondLast = beats && beats.length >= 2 ? beats[beats.length - 2] : end;
  const all = !templateSec && length === "all";
  const fit = all ? end - Math.min(ALL_MIN_SEC, end) : end - windowSec({ length, templateSec, durationSec, beats });
  return Math.max(0, Math.min(fit, secondLast));
}

const clampStart = (sec, cap) => Math.min(Math.max(sec, 0), cap);

/** Start time for a scroll/drag offset in pixels; cap is the latest start. */
export function startFromOffset(offsetPx, pxPerSec, cap) {
  return round3(clampStart(offsetPx / pxPerSec, cap));
}

/** The beat closest to sec (ties go to the earlier); sec itself when there are no beats. */
export function nearestBeat(beats, sec) {
  if (!beats || beats.length === 0) return sec;
  let best = beats[0];
  for (const b of beats) if (Math.abs(b - sec) < Math.abs(best - sec)) best = b;
  return best;
}

/** The latest beat at or before sec; sec itself when there is none. */
function beatAtOrBefore(beats, sec) {
  let best = null;
  for (const b of beats || []) if (b <= sec + 1e-6 && (best === null || b > best)) best = b;
  return best ?? sec;
}

/** Clamp to the cap first, then snap to the nearest beat, never past the cap. */
export function snapStart(beats, sec, cap) {
  const clamped = clampStart(sec, cap);
  const near = nearestBeat(beats, clamped);
  return round3(near <= cap + 1e-6 ? near : beatAtOrBefore(beats, cap));
}

/** "0:42 – 1:12 of 3:58" */
export function rangeText(startSec, windowLen, durationSec) {
  return `${formatTime(startSec)} – ${formatTime(startSec + windowLen)} of ${formatTime(durationSec)}`;
}

/**
 * The window as the picker shows it. cap is the latest start the service
 * accepts; start is startSec (null = the beginning) kept in range (a start
 * past the cap becomes the last beat at or before it); sec is the window's
 * length from that start.
 */
export function pickerWindow({ length, templateSec, durationSec, beats, startSec }) {
  const cap = maxStart({ length, templateSec, durationSec, beats });
  const raw = startSec ?? 0;
  const start = round3(raw > cap ? beatAtOrBefore(beats, cap) : Math.max(raw, 0));
  return { start, cap, sec: windowSec({ length, templateSec, durationSec, beats, startSec: start }) };
}

/** Arrow keys: the next beat after (dir 1) or before (dir -1) sec, else a second; kept in range. */
export function stepBeat(beats, sec, dir, cap) {
  const list = beats || [];
  const next = dir > 0 ? list.find((b) => b > sec + 1e-3) : [...list].reverse().find((b) => b < sec - 1e-3);
  return round3(clampStart(next ?? sec + dir, cap));
}

/** Where playback should jump to keep looping the window, or null to let it play. */
export function loopTarget(currentSec, startSec, windowLen) {
  if (currentSec >= startSec + windowLen || currentSec < startSec - 0.5) return startSec;
  return null;
}
