// Pure math for the song picker: where a window sits on the song.
import { formatTime } from "./slotEdits";

const round3 = (n) => Math.round(n * 1000) / 1000;

/** Seconds of song the clip uses: the template's length, else Length (or the rest of the song for "all"). Never more than the song. */
export function windowSec({ length, templateSec, durationSec, startSec }) {
  let sec;
  if (templateSec) sec = templateSec;
  else if (length === "all") sec = durationSec - (startSec || 0);
  else sec = Number(length);
  return Math.max(0, Math.min(sec, durationSec));
}

/** The latest the window can start and still fit in the song. */
export function maxStart(durationSec, windowLen) {
  return Math.max(0, durationSec - windowLen);
}

const clampStart = (sec, durationSec, windowLen) => Math.min(Math.max(sec, 0), maxStart(durationSec, windowLen));

/** Start time for a scroll/drag offset in pixels. */
export function startFromOffset(offsetPx, pxPerSec, durationSec, windowLen) {
  return round3(clampStart(offsetPx / pxPerSec, durationSec, windowLen));
}

/** The beat closest to sec (ties go to the earlier); sec itself when there are no beats. */
export function nearestBeat(beats, sec) {
  if (!beats || beats.length === 0) return sec;
  let best = beats[0];
  for (const b of beats) if (Math.abs(b - sec) < Math.abs(best - sec)) best = b;
  return best;
}

/** Snap to the nearest beat, then keep the window inside the song. */
export function snapStart(beats, sec, durationSec, windowLen) {
  return round3(clampStart(nearestBeat(beats, sec), durationSec, windowLen));
}

/** "0:42 – 1:12 of 3:58" */
export function rangeText(startSec, windowLen, durationSec) {
  return `${formatTime(startSec)} – ${formatTime(startSec + windowLen)} of ${formatTime(durationSec)}`;
}

/** For "all", the start can go up to this many seconds before the song's end. */
export const ALL_MIN_SEC = 5;

/**
 * The window as the picker shows it. dragSec is the length the start is
 * clamped with (for "all" the window runs to the end, so the start may go up
 * to ALL_MIN_SEC before it); start is startSec (null = the beginning) kept in range;
 * sec is the window's length from that start.
 */
export function pickerWindow({ length, templateSec, durationSec, startSec }) {
  const dragSec = !templateSec && length === "all" ? Math.min(ALL_MIN_SEC, durationSec) : windowSec({ length, templateSec, durationSec });
  const start = round3(clampStart(startSec ?? 0, durationSec, dragSec));
  return { start, dragSec, sec: windowSec({ length, templateSec, durationSec, startSec: start }) };
}

/** Arrow keys: the next beat after (dir 1) or before (dir -1) sec, else a second; kept in range. */
export function stepBeat(beats, sec, dir, durationSec, windowLen) {
  const list = beats || [];
  const next = dir > 0 ? list.find((b) => b > sec + 1e-3) : [...list].reverse().find((b) => b < sec - 1e-3);
  return round3(clampStart(next ?? sec + dir, durationSec, windowLen));
}

/** Where playback should jump to keep looping the window, or null to let it play. */
export function loopTarget(currentSec, startSec, windowLen) {
  if (currentSec >= startSec + windowLen || currentSec < startSec - 0.5) return startSec;
  return null;
}
