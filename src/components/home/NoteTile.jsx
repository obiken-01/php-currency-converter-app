import { useState } from "react";
import { Link as MuiLink, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import { useToast } from "../../work/context/toastContext";
import { NOTES_KEY, homeNote, loadNotes, saveNotes } from "../notes/notes";
import HomeTile from "./HomeTile";
import TickList from "./TickList";
import { pickRows } from "./home";
import useStored from "./useStored";

const toRows = (note) => note.items.filter((i) => i.text.trim());

function Checklist({ note, onToggle }) {
  const rows = toRows(note);
  const [picked] = useState(() => pickRows(rows));
  const shown = rows.filter((r) => picked.includes(r.id));
  return (
    <>
      <TickList rows={shown} onToggle={onToggle} />
      {rows.length > shown.length && (
        <Typography variant="caption" color="text.secondary">and {rows.length - shown.length} more</Typography>
      )}
    </>
  );
}

export default function NoteTile() {
  const [notes, setNotes] = useStored(NOTES_KEY, loadNotes);
  const toast = useToast();
  // Kept by id: ticking a row must not swap the tile to another note.
  const [noteId] = useState(() => homeNote(notes)?.id);
  const note = notes.find((n) => n.id === noteId) ?? homeNote(notes);

  const toggle = (id) => {
    const next = loadNotes().map((n) => (n.id === note.id
      ? { ...n, items: n.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)), updatedAt: Date.now() }
      : n));
    if (saveNotes(next)) setNotes(next);
    else toast.error("This device's storage is full, so that isn't saved.");
  };

  return (
    <HomeTile title={note?.pinned ? "Pinned note" : "Latest note"} to="/notes" linkText="All notes">
      {note ? (
        <>
          <MuiLink
            component={Link}
            to={`/notes?note=${note.id}`}
            color="text.primary"
            underline="hover"
            sx={{ fontSize: "1.125rem", fontWeight: 700, overflowWrap: "anywhere" }}
          >
            {note.title.trim() || "Untitled"}
          </MuiLink>
          {note.kind === "list" ? (
            <Checklist key={note.id} note={note} onToggle={toggle} />
          ) : (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                whiteSpace: "pre-line", overflowWrap: "anywhere", overflow: "hidden",
                display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 7,
              }}
            >
              {note.body.trim()}
            </Typography>
          )}
          {!note.pinned && (
            <Typography variant="caption" color="text.secondary">Open a note and press the pin to keep it here.</Typography>
          )}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">No notes yet.</Typography>
      )}
    </HomeTile>
  );
}
