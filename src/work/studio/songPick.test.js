import { describe, expect, it } from "vitest";
import { maxStart, nearestBeat, rangeText, snapStart, startFromOffset, windowSec } from "./songPick";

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
