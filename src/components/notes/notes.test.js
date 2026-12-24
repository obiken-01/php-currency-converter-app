import { afterEach, describe, expect, it, vi } from "vitest";
import { byNewest, homeNote, isEmptyNote, newItem, newNote, noteText, parseNotes, saveNotes, summary, togglePin } from "./notes";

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
  it("pins one note at a time", () => {
    const pinned = (notes) => notes.filter((n) => n.pinned).map((n) => n.id);
    const first = togglePin([{ id: "a" }, { id: "b" }], "a");
    expect(pinned(first)).toEqual(["a"]);
    expect(pinned(togglePin(first, "b"))).toEqual(["b"]);
    expect(pinned(togglePin(first, "a"))).toEqual([]);
  });
  it("shows the pinned note at home, or else the last edited", () => {
    const old = { ...list, id: "old", updatedAt: 1 };
    const recent = { ...list, id: "new", updatedAt: 2 };
    const blank = { ...newNote("note"), updatedAt: 3 };
    expect(homeNote([old, recent, blank]).id).toBe("new");
    expect(homeNote([{ ...old, pinned: true }, recent]).id).toBe("old");
    expect(homeNote([blank])).toBeUndefined();
  });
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
