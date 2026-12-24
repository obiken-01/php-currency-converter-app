import { useEffect, useRef, useState } from "react";
import {
  Alert, Button, Checkbox, IconButton, List, ListItemButton, ListItemText, Snackbar, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { useSearchParams } from "react-router-dom";
import ToolCard from "../common/ToolCard";
import { useToast } from "../../work/context/toastContext";
import { formatShortDate } from "../../work/utils/dates";
import { NOTES_KEY, byNewest, isEmptyNote, loadNotes, newItem, newNote, noteText, saveNotes, summary, togglePin } from "./notes";

function Checklist({ items, onChange }) {
  const focusId = useRef(null);
  const patch = (id, change) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
  const addAfter = (index) => {
    const item = newItem();
    focusId.current = item.id;
    onChange([...items.slice(0, index + 1), item, ...items.slice(index + 1)]);
  };

  return (
    <Stack spacing={1}>
      {items.map((item, index) => (
        <Stack key={item.id} direction="row" alignItems="center" spacing={0.5}>
          <Checkbox
            checked={item.done}
            onChange={(e) => patch(item.id, { done: e.target.checked })}
            sx={{ flexShrink: 0 }}
            slotProps={{ input: { "aria-label": `Done: ${item.text || "new item"}` } }}
          />
          <TextField
            size="small"
            fullWidth
            placeholder="Item"
            value={item.text}
            onChange={(e) => patch(item.id, { text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              addAfter(index);
            }}
            inputRef={(el) => {
              if (el && focusId.current === item.id) {
                focusId.current = null;
                el.focus();
              }
            }}
            slotProps={{ htmlInput: { "aria-label": `Item ${index + 1}` } }}
            sx={{ "& input": item.done ? { textDecoration: "line-through", color: "text.secondary" } : {} }}
          />
          <IconButton aria-label={`Remove item ${index + 1}`} onClick={() => onChange(items.filter((i) => i.id !== item.id))}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      ))}
      <Stack direction="row" justifyContent="space-between">
        <Button startIcon={<AddIcon />} onClick={() => addAfter(items.length - 1)}>Add item</Button>
        {items.some((i) => i.done) && (
          <Button color="inherit" onClick={() => onChange(items.map((i) => ({ ...i, done: false })))}>Untick all</Button>
        )}
      </Stack>
    </Stack>
  );
}

export default function NotesPage() {
  const [notes, setNotes] = useState(loadNotes);
  const [saved, setSaved] = useState(true);
  const [deleted, setDeleted] = useState(null);
  // The open note is in the address, so the phone's Back button returns to the list.
  const [params, setParams] = useSearchParams();
  const open = notes.find((n) => n.id === params.get("note"));
  const toast = useToast();

  // Another tab may have changed the notes; without this the next edit here would undo it.
  useEffect(() => {
    const refresh = (e) => e.key === NOTES_KEY && setNotes(loadNotes());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  const commit = (next) => {
    setNotes(next);
    setSaved(saveNotes(next));
  };
  const edit = (change) =>
    commit(notes.map((n) => (n.id === open.id ? { ...n, ...change, updatedAt: Date.now() } : n)));
  const create = (kind) => {
    const note = newNote(kind);
    commit([note, ...notes.filter((n) => !isEmptyNote(n))]);
    setParams({ note: note.id });
  };
  const remove = () => {
    commit(notes.filter((n) => n.id !== open.id));
    setDeleted(isEmptyNote(open) ? null : open);
    setParams({}, { replace: true });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(noteText(open));
      toast.success("Copied.");
    } catch {
      toast.error("Couldn't copy.");
    }
  };

  const warning = !saved && (
    <Alert severity="error">This device&apos;s storage is full, so your last change isn&apos;t saved.</Alert>
  );
  const undo = (
    <Snackbar
      open={Boolean(deleted)}
      autoHideDuration={8000}
      onClose={(_, reason) => reason !== "clickaway" && setDeleted(null)}
      message={`Deleted "${deleted?.title || "Untitled"}"`}
      action={<Button size="small" onClick={() => { commit([deleted, ...notes]); setDeleted(null); }}>Undo</Button>}
      sx={{ mb: { xs: 8, sm: 0 } }}
    />
  );

  if (open) {
    return (
      <ToolCard
        title={open.kind === "list" ? "Checklist" : "Note"}
        action={
          <>
            <Tooltip title={open.pinned ? "Unpin from Home" : "Pin to Home"}>
              <IconButton
                aria-label="Pin to Home"
                aria-pressed={Boolean(open.pinned)}
                color={open.pinned ? "primary" : "default"}
                onClick={() => commit(togglePin(notes, open.id))}
              >
                {open.pinned ? <PushPinIcon fontSize="small" /> : <PushPinOutlinedIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Copy as text"><IconButton aria-label="Copy as text" onClick={copy}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
            <Tooltip title="Delete"><IconButton aria-label="Delete" color="error" onClick={remove}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          </>
        }
      >
        <Button startIcon={<ArrowBackIcon />} onClick={() => setParams({}, { replace: true })} sx={{ alignSelf: "flex-start" }}>
          All notes
        </Button>
        {warning}
        <TextField label="Title" value={open.title} onChange={(e) => edit({ title: e.target.value })} fullWidth />
        {open.kind === "list"
          ? <Checklist items={open.items} onChange={(items) => edit({ items })} />
          : <TextField label="Note" value={open.body} onChange={(e) => edit({ body: e.target.value })} multiline minRows={8} fullWidth />}
      </ToolCard>
    );
  }

  const shown = byNewest(notes.filter((n) => !isEmptyNote(n)));
  return (
    <>
      <ToolCard title="Notes and checklists">
        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" fullWidth onClick={() => create("note")}>New note</Button>
          <Button variant="outlined" fullWidth onClick={() => create("list")}>New checklist</Button>
        </Stack>
        {warning}
        {shown.length > 0 && (
          <List disablePadding>
            {shown.map((n) => (
              <ListItemButton key={n.id} divider onClick={() => setParams({ note: n.id })} sx={{ px: 1 }}>
                <ListItemText
                  primary={n.title || "Untitled"}
                  secondary={summary(n)}
                  slotProps={{ primary: { noWrap: true, fontWeight: 700 }, secondary: { noWrap: true } }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ pl: 1.5, flexShrink: 0 }}>
                  {formatShortDate(new Date(n.updatedAt))}
                </Typography>
              </ListItemButton>
            ))}
          </List>
        )}
        <Typography variant="caption" color="text.secondary">
          Notes stay in this browser. Clearing its site data deletes them.
        </Typography>
      </ToolCard>
      {undo}
    </>
  );
}
