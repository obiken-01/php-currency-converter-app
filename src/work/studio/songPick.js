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
