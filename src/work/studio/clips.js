// "Join clips" mode: finished videos put one after another with their own sound, no song.
// Pure: no React, no requests, no storage.
import { snap } from "./slotEdits";

export const MODES = ["music", "clips"];

export const DEFAULT_CLIPS = {
  order: [], // fileIds as arranged; clips not named here follow in upload order
  left: [], // fileIds left out of the video
  aspect: null, // null: the shape of the first clip
  sound: true,
  logo: false, // a finished video usually has it already
  outro: "footage",
  outroAt: "over", // "over" the last seconds | "after" the last frame, which makes the video longer
};

const FPS = 30;
const SIZES = { "9:16": [1080, 1920], "16:9": [1920, 1080], "4:5": [1080, 1350] };

/** Every video in playing order, as { file, used }. */
export function arrangeClips(videos, clips) {
  const place = new Map(clips.order.map((id, i) => [id, i]));
  const at = (file) => place.get(file.fileId) ?? Infinity;
  const left = new Set(clips.left);
  return videos
    .map((file, i) => ({ file, i }))
    .sort((a, b) => (at(a.file) === at(b.file) ? a.i - b.i : at(a.file) - at(b.file)))
    .map(({ file }) => ({ file, used: !left.has(file.fileId) }));
}

/** The output shape closest to the file's own. */
export function nearestAspect(file) {
  if (!(file?.width > 0) || !(file?.height > 0)) return "9:16";
  const off = (aspect) => Math.abs(Math.log((file.width / file.height) * (SIZES[aspect][1] / SIZES[aspect][0])));
  return Object.keys(SIZES).reduce((best, aspect) => (off(aspect) < off(best) ? aspect : best));
}

/** Whole frames in a clip. A length a hair under a frame (rounded by the server) still counts. */
const framesOf = (file) => Math.floor((file.durationSec ?? 0) * FPS + 0.01);

/** The edit list that plays `files` in full, one after another, or null when there is nothing to play. */
export function clipsEditList(files, clips) {
  const playable = files.filter((f) => framesOf(f) > 0);
  if (playable.length === 0) return null;
  const aspect = clips.aspect ?? nearestAspect(playable[0]);
  const [width, height] = SIZES[aspect];
  let frames = 0;
  const timeline = playable.map((file) => {
    const n = framesOf(file);
    const slotStartSec = snap(frames / FPS);
    frames += n;
    return {
      type: "video",
      slotStartSec,
      durationSec: snap(n / FPS),
      source: { fileId: file.fileId, inSec: 0, outSec: Math.min(snap(n / FPS), file.durationSec) },
      fit: "bars",
      transitionOut: "cut",
    };
  });
  return {
    version: 1,
    project: { aspect, width, height, fps: FPS },
    audioMode: clips.sound ? "clips" : "silent",
    timeline,
    logo: clips.logo,
    outro: clips.outro,
    // Left out by default: a render service from before this option refuses unknown fields.
    ...(clips.outro !== "off" && clips.outroAt === "after" && { outroAt: "after" }),
  };
}
