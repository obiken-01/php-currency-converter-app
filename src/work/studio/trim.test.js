import { describe, expect, it } from "vitest";
import {
  tileAt, maxIn, canTrim, inFromOffset, offsetFromIn, pickableForSlot, applyPending,
} from "./trim";

const strip = { count: 6, interval: 1, tileWidth: 160 };
const list = {
  version: 1,
  timeline: [
    { type: "empty", slotStartSec: 0, durationSec: 1 },
    { type: "empty", slotStartSec: 1, durationSec: 2 },
  ],
};

describe("tileAt", () => {
  it("picks the nearest tile", () => {
    expect(tileAt(strip, 2.6)).toEqual({ index: 3, x: -480 });
  });
  it("clamps to the last tile and to 0", () => {
    expect(tileAt(strip, 99).index).toBe(5);
    expect(tileAt(strip, -4).index).toBe(0);
  });
  it("handles photo strips (interval 0)", () => {
    expect(tileAt({ count: 1, interval: 0, tileWidth: 160 }, 5)).toEqual({ index: 0, x: -0 });
  });
});

describe("trim math", () => {
  it("maxIn / canTrim", () => {
    expect(maxIn(10, 2)).toBe(8);
    expect(maxIn(1, 2)).toBe(0);
    expect(canTrim(2, 2)).toBe(true);
    expect(canTrim(1.5, 2)).toBe(false);
  });
  it("inFromOffset clamps and snaps", () => {
    expect(inFromOffset(-50, 40, 10, 2)).toBe(0);
    expect(inFromOffset(1000, 40, 10, 2)).toBe(8);
    expect(inFromOffset(70, 40, 10, 2)).toBeCloseTo(1.766667, 6);
  });
  it("offsetFromIn", () => {
    expect(offsetFromIn(2, 40)).toBe(80);
  });
});

describe("pickableForSlot", () => {
  it("photos always, videos only when long enough", () => {
    expect(pickableForSlot({ kind: "photo" }, 2)).toBe(true);
    expect(pickableForSlot({ kind: "video", durationSec: 1.5 }, 2)).toBe(false);
    expect(pickableForSlot({ kind: "video", durationSec: 2 }, 2)).toBe(true);
  });
});

describe("applyPending", () => {
  it("returns the same list for null", () => {
    expect(applyPending(list, 1, null)).toBe(list);
  });
  it("fills the slot with a snapped trim", () => {
    const file = { kind: "video", fileId: "f1", durationSec: 10 };
    const out = applyPending(list, 1, { file, inSec: 3.01 });
    expect(out.timeline[1].source.inSec).toBe(3);
    expect(out.timeline[1].source.outSec).toBe(5);
    expect(list.timeline[1].type).toBe("empty");
  });
});
