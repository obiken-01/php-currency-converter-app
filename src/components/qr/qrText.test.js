import { describe, expect, it } from "vitest";
import jsQR from "jsqr";
import { encode } from "uqr";
import { parseWifi, webLink, wifiText } from "./qrText";

/** Draws a code the way the page does and reads it back. */
function scan(text) {
  const { size, data } = encode(text, { ecc: "M", border: 4 });
  const scale = 4;
  const side = size * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    if (data[Math.floor(y / scale)][Math.floor(x / scale)]) pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
  }
  return jsQR(pixels, side, side)?.data;
}

const tricky = { ssid: 'My;Wi:Fi, "2G"', password: "p\\a;ss:1", security: "WPA" };

describe("Wi-Fi codes", () => {
  it("writes the standard format", () =>
    expect(wifiText({ ssid: "Home", password: "abc12345", security: "WPA" })).toBe("WIFI:T:WPA;S:Home;P:abc12345;;"));
  it("leaves the password out of an open network", () =>
    expect(wifiText({ ssid: "Cafe", password: "old", security: "nopass" })).toBe("WIFI:T:nopass;S:Cafe;;"));
  it("round-trips punctuation", () =>
    expect(parseWifi(wifiText(tricky))).toEqual({ ssid: tricky.ssid, password: tricky.password }));
  it("ignores other text", () => expect(parseWifi("https://example.com")).toBeNull());
});

describe("webLink", () => {
  it("accepts web addresses only", () => {
    expect(webLink("https://example.com/a")).toBe("https://example.com/a");
    expect(webLink("javascript:alert(1)")).toBeNull();
    expect(webLink("hello")).toBeNull();
  });
});

describe("a generated code", () => {
  it.each(["https://example.com/a?b=1", wifiText(tricky), "Piña ₱100"])("scans back: %s", (text) =>
    expect(scan(text)).toBe(text));
});
