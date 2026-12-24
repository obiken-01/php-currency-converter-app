import { afterEach, describe, expect, it, vi } from "vitest";
import { byNewest, isEmptyNote, newItem, newNote, noteText, parseNotes, saveNotes, summary } from "./notes";

const list = { ...newNote("list"), title: "Drone bag", items: [
  { ...newItem("Batteries"), done: true }, newItem("ND filters"), newItem(" "),
] };

afterEach(() => vi.unstubAllGlobals());

describe("notes", () => {
  it("counts only items with text", () => expect(summary(list)).toBe("1 of 2 done"));
  it("copies a checklist as text", () =>
    expect(noteText(list)).toBe("Drone bag\n[x] Batteries\n[ ] ND filters"));
  it("copies a note without a title", () =>
    expect(noteText({ ...newNote("note"), body: "a\nb" })).toBe("a\nb"));
  it("knows an untouched note is empty", () => {
    expect(isEmptyNote(newNote("list"))).toBe(true);
    expect(isEmptyNote(list)).toBe(false);
  });
  it("sorts the last edited first", () =>
    expect(byNewest([{ updatedAt: 1 }, { updatedAt: 3 }, { updatedAt: 2 }]).map((n) => n.updatedAt)).toEqual([3, 2, 1]));
  it("survives broken storage", () => {
    expect(parseNotes("{oops")).toEqual([]);
    expect(parseNotes(null)).toEqual([]);
    expect(parseNotes('[null,{"id":"a"}]')).toMatchObject([{ id: "a", title: "", items: [] }]);
  });
  it("reports a full disk", () => {
    vi.stubGlobal("localStorage", { setItem: () => { throw new Error("quota"); } });
    expect(saveNotes([])).toBe(false);
  });
});
