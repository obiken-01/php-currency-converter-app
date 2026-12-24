import { describe, expect, it } from "vitest";
import { buildPdf, pdfName } from "./pdf";
import { FULL_FRAME, cleanUp, isFullFrame, isValidShape, outputSize, squareToQuad, straighten, turnCorners } from "./straighten";

const picture = (width, height, colour) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...colour(x, y), 255], (y * width + x) * 4);
  return { data, width, height };
};
const apply = (m, u, v) => {
  const w = m.g * u + m.h * v + 1;
  return [(m.a * u + m.b * v + m.c) / w, (m.d * u + m.e * v + m.f) / w];
};

describe("straighten", () => {
  const quad = [{ x: 12, y: 8 }, { x: 90, y: 20 }, { x: 80, y: 95 }, { x: 5, y: 70 }];

  it("maps each corner of the page onto the marked corner", () => {
    const m = squareToQuad(quad);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => {
      const [x, y] = apply(m, u, v);
      expect(x).toBeCloseTo(quad[i].x);
      expect(y).toBeCloseTo(quad[i].y);
    });
  });
  it("leaves a whole frame as it was", () => {
    const source = picture(9, 7, (x, y) => [x * 20, y * 30, 5]);
    const out = straighten(source, [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 7 }, { x: 0, y: 7 }]);
    expect([out.width, out.height]).toEqual([9, 7]);
    expect([...out.data]).toEqual([...source.data]);
  });
  it("keeps only what is inside the corners", () => {
    const source = picture(100, 100, (x, y) => (x >= 20 && x < 70 && y >= 30 && y < 90 ? [255, 255, 255] : [200, 0, 0]));
    const out = straighten(source, [{ x: 20, y: 30 }, { x: 70, y: 30 }, { x: 70, y: 90 }, { x: 20, y: 90 }]);
    expect(outputSize([{ x: 20, y: 30 }, { x: 70, y: 30 }, { x: 70, y: 90 }, { x: 20, y: 90 }])).toEqual({ width: 50, height: 60 });
    expect(out.data.every((v) => v === 255)).toBe(true);
  });
});

describe("corners", () => {
  it("turns with the photo", () => {
    expect(turnCorners(FULL_FRAME)).toEqual(FULL_FRAME);
    const marked = [{ x: 0.1, y: 0.2 }, ...FULL_FRAME.slice(1)];
    expect(turnCorners(marked)[1]).toEqual({ x: 0.8, y: 0.1 });
  });
  it("refuses crossed shapes", () => {
    expect(isValidShape(FULL_FRAME)).toBe(true);
    expect(isValidShape([FULL_FRAME[1], FULL_FRAME[0], FULL_FRAME[2], FULL_FRAME[3]])).toBe(false);
  });
  it("knows the untouched frame", () => expect(isFullFrame(FULL_FRAME)).toBe(true));
});

describe("cleanUp", () => {
  it("turns shaded paper white and keeps ink black", () => {
    // Paper fades from bright to dim, with a dark line every 16 pixels.
    const page = picture(320, 64, (x) => {
      const light = 230 - x * 0.35;
      return Array(3).fill(x % 16 < 2 ? light * 0.2 : light);
    });
    cleanUp(page);
    for (let x = 0; x < 320; x++) {
      const value = page.data[(32 * 320 + x) * 4];
      if (x % 16 < 2) expect(value).toBeLessThan(20);
      else expect(value).toBeGreaterThan(235);
    }
  });
});

describe("buildPdf", () => {
  it("points every entry of its index at the right object", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const bytes = await buildPdf([{ jpeg, width: 100, height: 200 }, { jpeg, width: 300, height: 100 }]).arrayBuffer();
    const text = new TextDecoder("latin1").decode(bytes);
    const xref = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    const entries = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
    expect(entries).toHaveLength(8);
    entries.forEach((at, i) => expect(text.slice(at, at + 8)).toContain(`${i + 1} 0 obj`));
    expect(text).toContain("/MediaBox [0 0 595 842]");
    expect(text).toContain("/MediaBox [0 0 842 595]");
  });
  it.each([["", "scan.pdf"], ["Request form", "Request form.pdf"], ["a/b.PDF", "a-b.pdf"], ["..  ", "...pdf"]])(
    "names %j as %j", (typed, name) => expect(pdfName(typed)).toBe(name));
});
