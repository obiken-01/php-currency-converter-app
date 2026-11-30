import { describe, expect, it } from "vitest";
import { ALL_MIN_SEC, loopTarget, maxStart, nearestBeat, pickerWindow, rangeText, snapStart, startFromOffset, stepBeat, windowSec } from "./songPick";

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

describe("maxStart / startFromOffset", () => {
  it("maxStart is never negative", () => {
    expect(maxStart(20, 20)).toBe(0);
    expect(maxStart(10, 20)).toBe(0);
    expect(maxStart(200, 30)).toBe(170);
  });
  it("clamps the offset into range", () => {
    expect(startFromOffset(5000, 10, 200, 30)).toBe(170);
    expect(startFromOffset(-5, 10, 200, 30)).toBe(0);
    expect(startFromOffset(123.4567, 10, 200, 30)).toBe(12.346);
  });
});

describe("nearestBeat / snapStart", () => {
  it("finds the closest beat, ties to the earlier", () => {
    expect(nearestBeat([0.5, 1, 1.5], 1.2)).toBe(1);
    expect(nearestBeat([0.5, 1, 1.5], 1.25)).toBe(1);
    expect(nearestBeat([], 3.3)).toBe(3.3);
  });
  it("snaps then clamps", () => {
    expect(snapStart([0.5, 1, 1.5, 2], 1.7, 10, 5)).toBe(1.5);
    expect(snapStart([0.5, 9.9], 9, 10, 5)).toBe(5);
  });
});

describe("rangeText", () => {
  it("shows the window against the song", () => {
    expect(rangeText(42, 30, 238)).toBe("0:42 – 1:12 of 3:58");
  });
});

describe("pickerWindow", () => {
  it("starts at the beginning when no start is set", () => {
    expect(pickerWindow({ length: 30, durationSec: 200, startSec: null })).toEqual({ start: 0, dragSec: 30, sec: 30 });
  });
  it("keeps a start past the end of the song in range", () => {
    expect(pickerWindow({ length: 30, durationSec: 200, startSec: 190 })).toEqual({ start: 170, dragSec: 30, sec: 30 });
    expect(pickerWindow({ length: 15, templateSec: 12.5, durationSec: 100, startSec: 99 })).toEqual({ start: 87.5, dragSec: 12.5, sec: 12.5 });
  });
  it("for all, runs to the end and the start can go up to ALL_MIN_SEC before it", () => {
    expect(pickerWindow({ length: "all", durationSec: 200, startSec: 50 })).toEqual({ start: 50, dragSec: ALL_MIN_SEC, sec: 150 });
    expect(pickerWindow({ length: "all", durationSec: 200, startSec: 199 })).toEqual({ start: 195, dragSec: ALL_MIN_SEC, sec: 5 });
    expect(pickerWindow({ length: "all", durationSec: 3, startSec: 2 })).toEqual({ start: 0, dragSec: 3, sec: 3 });
  });
  it("a template's length wins over all", () => {
    expect(pickerWindow({ length: "all", templateSec: 20, durationSec: 200, startSec: 10 })).toEqual({ start: 10, dragSec: 20, sec: 20 });
  });
});

describe("stepBeat", () => {
  const beats = [0.5, 1, 1.5, 2];
  it("moves to the next or previous beat", () => {
    expect(stepBeat(beats, 1, 1, 10, 5)).toBe(1.5);
    expect(stepBeat(beats, 1, -1, 10, 5)).toBe(0.5);
    expect(stepBeat(beats, 1.2, -1, 10, 5)).toBe(1);
  });
  it("moves a second when there is no beat that way, and stays in range", () => {
    expect(stepBeat(beats, 2, 1, 10, 5)).toBe(3);
    expect(stepBeat([], 4.5, 1, 10, 5)).toBe(5);
    expect(stepBeat(beats, 0.5, -1, 10, 5)).toBe(0);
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
