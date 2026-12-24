import { describe, expect, it } from "vitest";
import { CATEGORIES, convert, formatAmount } from "./units";

const cat = (id) => CATEGORIES.find((c) => c.id === id);

describe("convert", () => {
  it.each([
    ["area", 1, "ha", "m²", 10_000],
    ["weight", 5, "kg", "lb", 11.0231],
    ["length", 6, "ft", "cm", 182.88],
    ["speed", 10.7, "m/s", "km/h", 38.52],
    ["speed", 1, "kn", "km/h", 1.852],
    ["volume", 1, "gal", "L", 3.785411784],
    ["temperature", 32, "°C", "°F", 89.6],
    ["temperature", -40, "°F", "°C", -40],
    ["temperature", 0, "K", "°C", -273.15],
  ])("%s: %s %s to %s", (id, value, from, to, expected) => {
    expect(convert(cat(id), value, from, to)).toBeCloseTo(expected, 3);
  });

  it("starts every category on a unit it has", () => {
    CATEGORIES.forEach((c) => expect(c.units[c.from]).toBeDefined());
  });
});

describe("formatAmount", () => {
  it.each([[10_000, "10,000"], [11.023113, "11.0231"], [1_234_567.8, "1,234,568"], [0, "0"], [1e-9, "1.0000e-9"], [NaN, "---"]])(
    "%s", (value, text) => expect(formatAmount(value)).toBe(text),
  );
});
