import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, FormControlLabel, IconButton, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteIcon from "@mui/icons-material/Delete";
import ToolCard from "../common/ToolCard";
import { downloadBlob } from "../../work/utils/download";
import CornerEditor from "./CornerEditor";
import { buildPdf, pdfName } from "./pdf";
import { makePage, preparePhoto } from "./photo";
import { FULL_FRAME } from "./straighten";

const canShareFiles = () =>
  Boolean(navigator.canShare?.({ files: [new File([""], "scan.pdf", { type: "application/pdf" })] }));

function PageRow({ page, number, count, busy, onMove, onAdjust, onRemove }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          component="img"
          src={page.url}
          alt={`Page ${number}`}
          sx={{ width: 84, height: 108, objectFit: "contain", bgcolor: "#000", flexShrink: 0 }}
        />
        <Stack sx={{ flexGrow: 1, minWidth: 0 }} alignItems="flex-start" spacing={0.5}>
          <Typography variant="body2" fontWeight={700}>Page {number}</Typography>
          <Button size="small" onClick={onAdjust} disabled={busy} sx={{ px: 0 }}>Straighten</Button>
        </Stack>
        <IconButton aria-label={`Move page ${number} up`} disabled={busy || number === 1} onClick={() => onMove(-1)}><ArrowUpwardIcon fontSize="small" /></IconButton>
        <IconButton aria-label={`Move page ${number} down`} disabled={busy || number === count} onClick={() => onMove(1)}><ArrowDownwardIcon fontSize="small" /></IconButton>
        <IconButton aria-label={`Remove page ${number}`} color="error" disabled={busy} onClick={onRemove}><DeleteIcon fontSize="small" /></IconButton>
      </Stack>
    </Paper>
  );
}

/** { id, photo, corners } plus the finished picture and an address to show it. */
async function finish({ id, photo, corners }, clean) {
  const made = await makePage(photo, corners, clean);
  return { id, photo, corners, ...made, url: URL.createObjectURL(made.blob) };
}

export default function ScanPage() {
  const [pages, setPages] = useState([]);
  const [clean, setClean] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const latest = useRef(pages);

  useEffect(() => {
    latest.current = pages;
  }, [pages]);
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const run = async (work, failure) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch {
      setError(failure);
    }
    setBusy(false);
  };

  const addPhotos = (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    run(async () => {
      let failed = 0;
      // One at a time: a phone can't hold many full-size photos at once.
      for (const file of files) {
        try {
          const photo = await preparePhoto(file);
          const page = await finish({ id: crypto.randomUUID(), photo, corners: FULL_FRAME }, clean);
          setPages((all) => [...all, page]);
        } catch {
          failed++;
        }
      }
      if (failed) setError(`Couldn't open ${failed} of ${files.length} photos. JPG and PNG files work best.`);
    });
  };

  const adjust = (id, change) => {
    setEditing(null);
    run(async () => {
      const old = pages.find((p) => p.id === id);
      const next = await finish({ id, ...change }, clean);
      setPages((all) => all.map((p) => (p.id === id ? next : p)));
      URL.revokeObjectURL(old.url);
    }, "Couldn't straighten that page. Try again.");
  };

  const changeClean = (_, next) =>
    run(async () => {
      const made = [];
      for (const page of pages) made.push(await finish(page, next));
      setClean(next);
      setPages(made);
      pages.forEach((p) => URL.revokeObjectURL(p.url));
    }, "Couldn't change the pages. Try again.");

  const move = (index, by) => {
    const next = [...pages];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setPages(next);
  };
  const remove = (page) => {
    URL.revokeObjectURL(page.url);
    setPages(pages.filter((p) => p !== page));
  };

  const makePdf = async () =>
    buildPdf(await Promise.all(pages.map(async ({ blob, width, height }) => ({
      jpeg: new Uint8Array(await blob.arrayBuffer()), width, height,
    }))));
  const save = () => run(async () => downloadBlob(await makePdf(), pdfName(name)), "Couldn't make the PDF. Try with fewer pages.");
  const share = () =>
    run(async () => {
      const file = new File([await makePdf()], pdfName(name), { type: "application/pdf" });
      try {
        await navigator.share({ files: [file] });
      } catch (e) {
        if (e.name !== "AbortError") throw e; // closing the share sheet is not a failure
      }
    }, "Couldn't share the PDF. Save it instead.");

  return (
    <ToolCard title={pages.length ? `Photos to PDF — ${pages.length} ${pages.length === 1 ? "page" : "pages"}` : "Photos to PDF"}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <Button variant="outlined" component="label" fullWidth disabled={busy}>
          Take a photo
          <input type="file" accept="image/*" capture="environment" hidden onChange={addPhotos} />
        </Button>
        <Button variant="outlined" component="label" fullWidth disabled={busy}>
          Choose photos
          <input type="file" accept="image/*" multiple hidden onChange={addPhotos} />
        </Button>
      </Stack>

      {busy && <Typography role="status" variant="body2" color="text.secondary">working on it…</Typography>}
      {error && <Alert severity="warning">{error}</Alert>}

      {pages.length > 0 && (
        <>
          <FormControlLabel
            control={<Switch checked={clean} onChange={changeClean} disabled={busy} />}
            label="Black and white, without shadows"
          />
          <Stack spacing={1.5}>
            {pages.map((page, i) => (
              <PageRow
                key={page.id}
                page={page}
                number={i + 1}
                count={pages.length}
                busy={busy}
                onMove={(by) => move(i, by)}
                onAdjust={() => setEditing(page)}
                onRemove={() => remove(page)}
              />
            ))}
          </Stack>
          <TextField label="File name" placeholder="scan" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <Button variant="contained" fullWidth onClick={save} disabled={busy}>Save PDF</Button>
            {canShareFiles() && <Button variant="outlined" fullWidth onClick={share} disabled={busy}>Share PDF</Button>}
          </Stack>
        </>
      )}

      <Typography variant="caption" color="text.secondary">
        Your photos stay on this device. The pages are gone when you leave this screen, so save the PDF first.
      </Typography>

      {editing && <CornerEditor page={editing} onClose={() => setEditing(null)} onSave={(change) => adjust(editing.id, change)} />}
    </ToolCard>
  );
}
