import { describe, expect, it } from "vitest";
import {
  tileAt, maxIn, canTrim, inFromOffset, offsetFromIn, pickableForSlot, applyPending,
  trimScale, clampIndex, formatTenths, shotTitle, shotLength, spriteCover, isStrip,
} from "./trim";
import { fillSlot } from "./slotEdits";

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
  it("maxIn floors to the 1/30 grid so the slot never passes the clip end", () => {
    expect(maxIn(10.02, 2)).toBe(8);
    expect(maxIn(7.53, 2)).toBe(5.5);
    expect(maxIn(2, 2)).toBe(0);
  });
  it("inFromOffset clamps to the floored maximum and fillSlot stays inside the clip", () => {
    const inSec = inFromOffset(1e9, 40, 10.02, 2);
    expect(inSec).toBe(8);
    const editList = { timeline: [{ type: "photo", slotStartSec: 0, durationSec: 2 }] };
    const file = { kind: "video", fileId: "f1", durationSec: 10.02 };
    const out = fillSlot(editList, 0, file, inSec).timeline[0].source.outSec;
    expect(out).toBeLessThanOrEqual(10.02);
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

describe("trimScale", () => {
  const sprite = { interval: 1, tileWidth: 160 };
  it("uses the native tile scale when it fits the rules", () => {
    // 160 px/s would show 2.25 tiles in 360 px; capped to 3 tiles -> 120 px/s.
    expect(trimScale(sprite, 1, 360)).toBe(120);
    expect(trimScale({ interval: 2, tileWidth: 100 }, 2, 360)).toBe(50);
  });
  it("keeps the window at least 80 px wide", () => {
    expect(trimScale({ interval: 2, tileWidth: 20 }, 1, 360)).toBe(80);
    expect(trimScale({ interval: 1, tileWidth: 10 }, 0.5, 360) * 0.5).toBe(80);
  });
  it("keeps a long window inside the view", () => {
    // 10 s slot: window capped at 80% of 360 px.
    expect(trimScale(sprite, 10, 360) * 10).toBeCloseTo(288, 6);
  });
  it("prefers the 80 px window when the rules collide", () => {
    expect(trimScale(sprite, 1, 60)).toBe(80);
  });
  it("handles an interval of 0", () => {
    expect(trimScale({ interval: 0, tileWidth: 160 }, 1, 360)).toBe(160);
  });
});

describe("clampIndex", () => {
  it("keeps the selection inside the timeline", () => {
    expect(clampIndex(5, 3)).toBe(2);
    expect(clampIndex(-1, 3)).toBe(0);
    expect(clampIndex(1, 3)).toBe(1);
    expect(clampIndex(4, 0)).toBe(0);
  });
});

describe("labels", () => {
  it("formatTenths floors to tenths", () => {
    expect(formatTenths(17.36)).toBe("0:17.3");
    expect(formatTenths(0)).toBe("0:00.0");
    expect(formatTenths(65.1)).toBe("1:05.1");
    expect(formatTenths(0.3)).toBe("0:00.3");
    expect(formatTenths(-2)).toBe("0:00.0");
  });
  it("shotTitle and shotLength", () => {
    const item = { number: "03", range: "2.0–3.0", segment: { durationSec: 1 } };
    expect(shotTitle(item)).toBe("03 · 2.0–3.0 · 1.0 s");
    expect(shotLength(2.25)).toBe("2.3s");
  });
});

describe("spriteCover", () => {
  const sheet = { count: 6, interval: 1, tileWidth: 160, tileHeight: 90 };
  it("matches the tile when the box has the tile's shape", () => {
    expect(spriteCover(sheet, 0, 160 / 90)).toEqual({ backgroundSize: "600% 100%", backgroundPosition: "0% 50%" });
    expect(spriteCover(sheet, 3, 160 / 90)).toEqual({ backgroundSize: "600% 100%", backgroundPosition: "60% 50%" });
    expect(spriteCover(sheet, 5, 160 / 90).backgroundPosition).toBe("100% 50%");
  });
  it("crops a narrower box to the tile's centre", () => {
    // Square box: tile scaled to box height, 160/90 box widths wide.
    const { backgroundSize, backgroundPosition } = spriteCover(sheet, 0, 1);
    const w = 160 / 90;
    expect(backgroundSize).toBe(`${(6 * w * 100).toFixed(4).replace(/\.?0+$/, "")}% 100%`);
    const off = (1 - w) / 2;
    const pct = (off / (1 - 6 * w)) * 100;
    expect(parseFloat(backgroundPosition)).toBeCloseTo(pct, 3);
  });
  it("handles a single tile", () => {
    expect(spriteCover({ count: 1, interval: 0, tileWidth: 160, tileHeight: 90 }, 0, 160 / 90))
      .toEqual({ backgroundSize: "100% 100%", backgroundPosition: "50% 50%" });
  });
});

describe("isStrip", () => {
  it("is true only for a loaded strip", () => {
    expect(isStrip(sheetLike())).toBe(true);
    expect(isStrip("loading")).toBe(false);
    expect(isStrip("failed")).toBe(false);
    expect(isStrip(null)).toBe(false);
  });
});

function sheetLike() {
  return { url: "blob:x", count: 1, interval: 0, tileWidth: 160, tileHeight: 90 };
}
