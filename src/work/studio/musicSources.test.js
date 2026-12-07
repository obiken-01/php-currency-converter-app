import { describe, expect, it } from "vitest";
import { MUSIC_SOURCES } from "./musicSources";

describe("MUSIC_SOURCES", () => {
  const sites = MUSIC_SOURCES.flatMap((g) => g.sites);

  it("links every site over https", () => {
    for (const site of sites) expect(new URL(site.url).protocol).toBe("https:");
  });

  it("lists each site once", () => {
    const names = sites.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("gives every site a note", () => {
    for (const site of sites) {
      expect(site.goodFor).toBeTruthy();
      expect(site.watch).toBeTruthy();
    }
  });
});
