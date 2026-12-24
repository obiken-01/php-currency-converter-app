/** Notes live in this browser only. */
export const NOTES_KEY = "ralphy-notes";

const newId = () => crypto.randomUUID();

export const newItem = (text = "") => ({ id: newId(), text, done: false });

/** @param {"note"|"list"} kind */
export const newNote = (kind) => ({
  id: newId(),
  kind,
  title: "",
  body: "",
  items: kind === "list" ? [newItem()] : [],
  updatedAt: Date.now(),
});

export function parseNotes(json) {
  try {
    const value = JSON.parse(json);
    if (!Array.isArray(value)) return [];
    return value
      .filter((n) => n && typeof n.id === "string")
      .map((n) => ({ kind: "note", title: "", body: "", updatedAt: 0, ...n, items: Array.isArray(n.items) ? n.items : [] }));
  } catch {
    return [];
  }
}

export const loadNotes = () => parseNotes(localStorage.getItem(NOTES_KEY));

/** False when the browser refused, so the page can say so instead of losing work quietly. */
export function saveNotes(notes) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export const isEmptyNote = (n) =>
  !n.title.trim() && !n.body.trim() && n.items.every((i) => !i.text.trim());

export const byNewest = (notes) => [...notes].sort((a, b) => b.updatedAt - a.updatedAt);

/** Pins a note to the home page, or unpins it. Only one is pinned at a time. */
export const togglePin = (notes, id) =>
  notes.map((n) => ({ ...n, pinned: n.id === id && !n.pinned }));

/** The note the home page shows: the pinned one, or the last edited. */
export function homeNote(notes) {
  const shown = byNewest(notes.filter((n) => !isEmptyNote(n)));
  return shown.find((n) => n.pinned) ?? shown[0];
}

/** One line under the title in the list of notes. */
export function summary(note) {
  if (note.kind === "note") return note.body.trim().split("\n")[0] || "Empty note";
  const items = note.items.filter((i) => i.text.trim());
  return items.length ? `${items.filter((i) => i.done).length} of ${items.length} done` : "Empty checklist";
}

export function noteText(note) {
  const lines = note.kind === "note"
    ? [note.body]
    : note.items.filter((i) => i.text.trim()).map((i) => `[${i.done ? "x" : " "}] ${i.text}`);
  return [note.title, ...lines].filter(Boolean).join("\n");
}
