import { describe, expect, it } from "vitest";
import { createLocalMedia } from "./localMedia";

describe("createLocalMedia", () => {
  it("remembers and returns a file by id, null when unknown", () => {
    const media = createLocalMedia();
    const file = { name: "a.mp4" };
    media.remember("f1", file);
    expect(media.get("f1")).toBe(file);
    expect(media.get("nope")).toBeNull();
  });

  it("forgets one file", () => {
    const media = createLocalMedia();
    media.remember("f1", {});
    media.remember("f2", {});
    media.forget("f1");
    expect(media.get("f1")).toBeNull();
    expect(media.get("f2")).not.toBeNull();
  });

  it("clears everything", () => {
    const media = createLocalMedia();
    media.remember("f1", {});
    media.clear();
    expect(media.get("f1")).toBeNull();
  });
});
