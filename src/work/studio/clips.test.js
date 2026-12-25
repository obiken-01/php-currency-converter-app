import { describe, expect, it } from "vitest";
import { DEFAULT_CLIPS, arrangeClips, clipsEditList, nearestAspect } from "./clips";
import { canRender, clipRows, clipsArriving, initialState, joinedDuration, joinedList, outroProblem, reducer, renderPayload } from "./studioState";

const video = (fileId, extra = {}) => ({ fileId, kind: "video", filename: `${fileId}.mp4`, size: 1, durationSec: 10, width: 1080, height: 1920, ...extra });
const load = (files) => {
  const s = reducer(initialState, { type: "project/loaded", project: { files, uploads: [], renders: [] } });
  return reducer(s, { type: "mode/changed", mode: "clips" });
};
const run = (state, ...actions) => actions.reduce(reducer, state);

describe("clipsEditList", () => {
  it("plays every clip in full, back to back", () => {
    const list = clipsEditList([video("a", { durationSec: 4.5 }), video("b", { durationSec: 3 })], DEFAULT_CLIPS);
    expect(list).toEqual({
      version: 1,
      project: { aspect: "9:16", width: 1080, height: 1920, fps: 30 },
      audioMode: "clips",
      logo: false,
      outro: "footage",
      timeline: [
        { type: "video", slotStartSec: 0, durationSec: 4.5, source: { fileId: "a", inSec: 0, outSec: 4.5 }, fit: "bars", transitionOut: "cut" },
        { type: "video", slotStartSec: 4.5, durationSec: 3, source: { fileId: "b", inSec: 0, outSec: 3 }, fit: "bars", transitionOut: "cut" },
      ],
    });
  });

  it("never reads past the end of a clip, and keeps a last frame lost to rounding", () => {
    for (const durationSec of [33.366667, 33.366666, 33.38, 10.01, 59.999]) {
      const [seg] = clipsEditList([video("a", { durationSec })], DEFAULT_CLIPS).timeline;
      expect(seg.source.outSec).toBeLessThanOrEqual(durationSec);
      expect(durationSec - seg.durationSec).toBeLessThan(1 / 30);
    }
    expect(clipsEditList([video("a", { durationSec: 33.366666 })], DEFAULT_CLIPS).timeline[0].durationSec).toBe(33.366667);
  });

  it("is null with nothing to play", () => {
    expect(clipsEditList([], DEFAULT_CLIPS)).toBeNull();
    expect(clipsEditList([video("a", { durationSec: 0.01 })], DEFAULT_CLIPS)).toBeNull();
  });

  it("mutes, and takes a chosen shape over the first clip's", () => {
    const list = clipsEditList([video("a")], { ...DEFAULT_CLIPS, sound: false, aspect: "16:9" });
    expect(list.audioMode).toBe("silent");
    expect(list.project).toMatchObject({ width: 1920, height: 1080 });
  });
});

it("nearestAspect", () => {
  expect(nearestAspect({ width: 3840, height: 2160 })).toBe("16:9");
  expect(nearestAspect({ width: 720, height: 1280 })).toBe("9:16");
  expect(nearestAspect({ width: 1080, height: 1350 })).toBe("4:5");
  expect(nearestAspect({ width: 1000, height: 1000 })).toBe("4:5");
  expect(nearestAspect({})).toBe("9:16");
});

it("arrangeClips keeps the chosen order and puts new clips last", () => {
  const ids = (order, left = []) => arrangeClips(["a", "b", "c"].map((id) => video(id)), { order, left }).map((r) => r.file.fileId + (r.used ? "" : "-"));
  expect(ids([])).toEqual(["a", "b", "c"]);
  expect(ids(["b", "gone", "a"], ["a"])).toEqual(["b", "a-", "c"]);
});

describe("join clips on the page", () => {
  it("renders videos only, without a song or a draft", () => {
    const s = load([video("a"), { ...video("p"), kind: "photo", durationSec: null }, { ...video("m"), kind: "audio" }]);
    expect(clipRows(s).map((r) => r.file.fileId)).toEqual(["a"]);
    expect(canRender(s, null)).toBe(true);
    expect(renderPayload(s)).toEqual(joinedList(s));
    expect(canRender(reducer(s, { type: "mode/changed", mode: "music" }), null)).toBe(false);
  });

  it("leaves out unticked clips and takes them back", () => {
    let s = run(load([video("a"), video("b")]), { type: "clips/used", fileId: "a", used: false });
    expect(joinedList(s).timeline.map((x) => x.source.fileId)).toEqual(["b"]);
    s = run(s, { type: "clips/used", fileId: "b", used: false });
    expect(canRender(s, null)).toBe(false);
    s = run(s, { type: "clips/used", fileId: "a", used: true });
    expect(joinedList(s).timeline.map((x) => x.source.fileId)).toEqual(["a"]);
  });

  it("stops an outro longer than the video", () => {
    const s = load([video("a", { durationSec: 5 })]);
    expect(outroProblem(s)).toMatch(/add another clip/);
    expect(canRender(s, null)).toBe(false);
    expect(canRender(run(s, { type: "clips/changed", key: "outro", value: "off" }), null)).toBe(true);
  });

  it("sends the quality only for a smaller file", () => {
    const s = load([video("a")]);
    expect(renderPayload(s)).toEqual(joinedList(s));
    expect(renderPayload(run(s, { type: "options/changed", key: "quality", value: "small" })).quality).toBe("small");
  });

  it("plays the outro after the video, whatever its length", () => {
    const s = load([video("a", { durationSec: 5 })]);
    expect(renderPayload(s)).not.toHaveProperty("outroAt");
    const after = run(s, { type: "clips/changed", key: "outroAt", value: "after" });
    expect(renderPayload(after).outroAt).toBe("after");
    expect(joinedDuration(joinedList(after))).toBe(11);
    expect(outroProblem(after)).toBeNull();
    expect(canRender(after, null)).toBe(true);
    const off = run(after, { type: "clips/changed", key: "outro", value: "off" });
    expect(renderPayload(off)).not.toHaveProperty("outroAt");
    expect(joinedDuration(joinedList(off))).toBe(5);
  });

  it("waits for videos still uploading and for a running render", () => {
    const s = load([video("a")]);
    const sending = { ...s, files: [...s.files, { ...s.files[0], localId: "x", status: "uploading", meta: null }] };
    expect(clipsArriving(sending)).toBe(true);
    expect(canRender(sending, null)).toBe(false);
    expect(canRender(s, { status: "running" })).toBe(false);
  });

  it("stays in the mode, with its settings, after Clear files", () => {
    const s = run(load([video("a")]), { type: "clips/changed", key: "sound", value: false }, { type: "clips/used", fileId: "a", used: false }, { type: "project/cleared" });
    expect(s.mode).toBe("clips");
    expect(s.clips).toEqual({ ...DEFAULT_CLIPS, sound: false });
  });
});
