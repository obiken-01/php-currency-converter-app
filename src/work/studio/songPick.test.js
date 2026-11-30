import { describe, expect, it } from "vitest";
import { ALL_MIN_SEC, loopTarget, maxStart, nearestBeat, pickerWindow, rangeText, snapStart, startFromOffset, stepBeat, usableEnd, windowSec } from "./songPick";

describe("windowSec", () => {
  it("uses the length, the rest of the song for all, or the template", () => {
    expect(windowSec({ length: 30, durationSec: 200, startSec: 10 })).toBe(30);
    expect(windowSec({ length: "all", durationSec: 200, startSec: 50 })).toBe(150);
    expect(windowSec({ length: "all", durationSec: 200 })).toBe(200);
    expect(windowSec({ length: 30, templateSec: 12.5, durationSec: 200 })).toBe(12.5);
  });
  it("is never more than the song", () => {
    expect(windowSec({ length: 30, durationSec: 20 })).toBe(20);
    expect(windowSec({ length: 30, templateSec: 50, durationSec: 20 })).toBe(20);
  });
});

describe("usableEnd / maxStart / startFromOffset", () => {
  it("the usable end is the last beat, else the song's end", () => {
    expect(usableEnd([1, 2, 190], 200)).toBe(190);
    expect(usableEnd([], 200)).toBe(200);
  });
  it("maxStart is never negative", () => {
    expect(maxStart({ length: 30, durationSec: 20 })).toBe(0);
    expect(maxStart({ length: 30, durationSec: 200 })).toBe(170);
  });
  it("clamps the offset into range", () => {
    expect(startFromOffset(5000, 10, 170)).toBe(170);
    expect(startFromOffset(-5, 10, 170)).toBe(0);
    expect(startFromOffset(123.4567, 10, 170)).toBe(12.346);
  });
});

describe("nearestBeat / snapStart", () => {
  it("finds the closest beat, ties to the earlier", () => {
    expect(nearestBeat([0.5, 1, 1.5], 1.2)).toBe(1);
    expect(nearestBeat([0.5, 1, 1.5], 1.25)).toBe(1);
    expect(nearestBeat([], 3.3)).toBe(3.3);
  });
  it("clamps, then snaps, never past the cap", () => {
    expect(snapStart([0.5, 1, 1.5, 2], 1.7, 5)).toBe(1.5);
    expect(snapStart([0.5, 9.9], 9, 5)).toBe(0.5);
    expect(snapStart([0.5, 4.9, 5.2, 9.9], 5.1, 5)).toBe(4.9);
    expect(snapStart([0.5, 4.9, 5.2], 100, 5)).toBe(4.9);
  });
});

describe("rangeText", () => {
  it("shows the window against the song", () => {
    expect(rangeText(42, 30, 238)).toBe("0:42 – 1:12 of 3:58");
  });
});

describe("pickerWindow", () => {
  it("starts at the beginning when no start is set", () => {
    expect(pickerWindow({ length: 30, durationSec: 200, startSec: null })).toEqual({ start: 0, cap: 170, sec: 30 });
  });
  it("keeps a start past the end of the song in range", () => {
    expect(pickerWindow({ length: 30, durationSec: 200, startSec: 190 })).toEqual({ start: 170, cap: 170, sec: 30 });
    expect(pickerWindow({ length: 15, templateSec: 12.5, durationSec: 100, startSec: 99 })).toEqual({ start: 87.5, cap: 87.5, sec: 12.5 });
  });
  it("for all, runs to the end and the start can go up to ALL_MIN_SEC before it", () => {
    expect(pickerWindow({ length: "all", durationSec: 200, startSec: 50 })).toEqual({ start: 50, cap: 200 - ALL_MIN_SEC, sec: 150 });
    expect(pickerWindow({ length: "all", durationSec: 200, startSec: 199 })).toEqual({ start: 195, cap: 195, sec: 5 });
    expect(pickerWindow({ length: "all", durationSec: 3, startSec: 2 })).toEqual({ start: 0, cap: 0, sec: 3 });
  });
  it("a template's length wins over all", () => {
    expect(pickerWindow({ length: "all", templateSec: 20, durationSec: 200, startSec: 10 })).toEqual({ start: 10, cap: 180, sec: 20 });
  });

  // librosa's last beat is 10 s before the song's end; beats every 0.5 s from 0.
  const beats = Array.from({ length: 381 }, (_, i) => i * 0.5); // 0 .. 190
  const base = { durationSec: 200, beats };
  it("a template must fit before the last beat", () => {
    const w = pickerWindow({ ...base, length: 30, templateSec: 20, startSec: 195 });
    expect(w).toEqual({ start: 170, cap: 170, sec: 20 });
  });
  it("all stops at the second-to-last beat, not the song's end", () => {
    const w = pickerWindow({ ...base, length: "all", startSec: 199 });
    expect(w.cap).toBe(185); // ALL_MIN_SEC before the last beat is stricter than the second-to-last beat (189.5)
    expect(w.start).toBe(185);
    expect(w.sec).toBe(5);
    const sparse = pickerWindow({ durationSec: 200, beats: [0, 100, 102, 104], length: "all", startSec: 150 });
    expect(sparse.cap).toBe(99); // 104 - 5; the second-to-last beat is 102
    expect(sparse.start).toBe(0); // the last beat at or before 99
  });
  it("all caps at the second-to-last beat when that is stricter", () => {
    const w = pickerWindow({ durationSec: 100, beats: [0, 40, 80, 83], length: "all", startSec: 95 });
    expect(w.cap).toBe(78); // end 83 - 5
    expect(w.start).toBe(40);
    const tight = pickerWindow({ durationSec: 100, beats: [0, 20, 82, 83], length: "all", startSec: 95 });
    expect(tight.start).toBe(20);
    expect(tight.sec).toBe(63);
  });
  it("a fixed length fits before the last beat", () => {
    const w = pickerWindow({ ...base, length: 30, startSec: 199 });
    expect(w).toEqual({ start: 160, cap: 160, sec: 30 });
  });
  it("a start past the cap lands on a beat at or before it, and the End key path (snap of cap) agrees", () => {
    const odd = [0, 3, 7, 11, 15, 19.5];
    const w = pickerWindow({ durationSec: 30, beats: odd, length: 15, startSec: 20 });
    expect(w.cap).toBe(4.5);
    expect(w.start).toBe(3);
    expect(snapStart(odd, w.cap, w.cap)).toBe(3); // nearest beat to 4.5 is 3 (tie to earlier); never 7
    expect(snapStart([0, 3, 5, 11], 4.9, 4.9)).toBe(3);
  });
});

describe("stepBeat", () => {
  const beats = [0.5, 1, 1.5, 2];
  it("moves to the next or previous beat", () => {
    expect(stepBeat(beats, 1, 1, 5)).toBe(1.5);
    expect(stepBeat(beats, 1, -1, 5)).toBe(0.5);
    expect(stepBeat(beats, 1.2, -1, 5)).toBe(1);
  });
  it("moves a second when there is no beat that way, and stays in range", () => {
    expect(stepBeat(beats, 2, 1, 5)).toBe(3);
    expect(stepBeat([], 4.5, 1, 5)).toBe(5);
    expect(stepBeat(beats, 0.5, -1, 5)).toBe(0);
  });
});

describe("loopTarget", () => {
  it("jumps back to the start once past the window or well before it", () => {
    expect(loopTarget(10, 10, 5)).toBeNull();
    expect(loopTarget(14.9, 10, 5)).toBeNull();
    expect(loopTarget(15, 10, 5)).toBe(10);
    expect(loopTarget(9.8, 10, 5)).toBeNull();
    expect(loopTarget(3, 10, 5)).toBe(10);
  });
});
