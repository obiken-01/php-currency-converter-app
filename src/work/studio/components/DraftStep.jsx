import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import StepCard from "./StepCard";
import BigFrame from "./editor/BigFrame";
import Filmstrip from "./editor/Filmstrip";
import ShotTools from "./editor/ShotTools";
import ReplaceSheet from "./editor/ReplaceSheet";
import TrimSheet from "./editor/TrimSheet";
import { canTrim, clampIndex } from "../trim";
import {
  DRAFT_NOT_KEPT,
  STALE_DRAFT,
  canMakeDraft,
  draftHeader,
  draftStale,
  inputsReady,
  slotRows,
  visualFiles,
  warningLines,
} from "../studioState";

/**
 * DJI Fly style editor: the selected shot big, every shot in a sideways
 * filmstrip, and Replace / Trim / Skip for the selected one. Replace + Trim is
 * one pending edit: nothing is dispatched until ✓ in the trim sheet.
 * Both sheets remember the edit list they were opened on; when a Reshuffle or
 * Auto-fill replaces it meanwhile, the sheet closes and its edit is dropped.
 */
function Editor({ rows, clips, localFile, actions }) {
  const [selected, setSelected] = useState(0);
  const [replaceOn, setReplaceOn] = useState(null); // the edit list the Replace sheet was opened on
  const [pending, setPending] = useState(null); // { editList, index, file, inSec } while the trim sheet is open

  const { editList, items } = rows;
  const count = items.length;
  if (count === 0) return null;

  const replacing = replaceOn !== null && replaceOn === editList;
  const trim = pending && pending.editList === editList ? pending : null;
  const byId = Object.fromEntries(clips.map((f) => [f.fileId, f]));
  const current = clampIndex(selected, count);
  const item = items[current];
  const { segment } = item;
  const slotSec = segment.durationSec;
  const isVideo = segment.type === "video";
  const videoFile = isVideo ? byId[segment.source.fileId] : undefined;

  const openTrim = () => {
    if (videoFile) setPending({ editList, index: current, file: videoFile, inSec: segment.source.inSec });
  };
  const pick = (file) => {
    setReplaceOn(null);
    if (file.kind === "video") setPending({ editList, index: current, file, inSec: 0 });
    else actions.fillSlot(current, file, 0);
  };
  const apply = (inSec) => {
    if (trim) actions.fillSlot(trim.index, trim.file, inSec);
    setPending(null);
  };

  return (
    <Stack spacing={1.5}>
      <Box sx={{ width: "100%", maxWidth: 720, mx: "auto" }}>
        <BigFrame item={item} />
      </Box>
      <Filmstrip items={items} selected={current} onSelect={setSelected} />
      <ShotTools
        preview={rows.preview}
        isVideo={isVideo}
        canTrimShot={Boolean(videoFile) && canTrim(videoFile.durationSec, slotSec)}
        canSkip={count > 1}
        onReplace={() => setReplaceOn(editList)}
        onTrim={openTrim}
        onSkip={() => actions.skipSlot(current)}
      />
      {replacing && (
        <ReplaceSheet number={item.number} files={clips} slotSec={slotSec} onClose={() => setReplaceOn(null)} onPick={pick} />
      )}
      {trim && (
        <TrimSheet
          key={`${trim.index}:${trim.file.fileId}`}
          file={trim.file}
          held={localFile ? localFile(trim.file.fileId) : null}
          slotSec={items[trim.index].segment.durationSec}
          initialIn={trim.inSec}
          number={items[trim.index].number}
          onCancel={() => setPending(null)}
          onApply={apply}
        />
      )}
    </Stack>
  );
}

function SaveTemplateDialog({ open, onClose, onSave }) {
  const [name, setName] = useState("");
  const close = () => {
    setName("");
    onClose();
  };
  const save = () => {
    if (onSave(name.trim())) close();
  };
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
      <DialogTitle>Save as template</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && name.trim()) save();
          }}
          sx={{ mt: 2 }}
        />
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
          The cut timing is kept on this device. The clips are not.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={!name.trim()}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function DraftStep({ state, templates, localFile, actions }) {
  const [saving, setSaving] = useState(false);
  const rows = slotRows(state);
  const clips = visualFiles(state);
  const reshuffling = state.drafting === "reshuffle";
  const filling = state.drafting === "autofill";
  const enabled = Boolean(rows) || inputsReady(state);
  const template = templates.find((t) => t.id === state.options.templateId);

  let action = null;
  if (rows && !rows.preview) {
    action = (
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button
          variant="outlined"
          size="small"
          onClick={actions.reshuffle}
          disabled={!canMakeDraft(state)}
          startIcon={reshuffling ? <CircularProgress size={14} color="inherit" /> : null}
        >
          {reshuffling ? "Reshuffling" : "Reshuffle"}
        </Button>
        <Button variant="outlined" size="small" onClick={() => setSaving(true)} disabled={state.drafting !== null}>
          Save as template
        </Button>
      </Stack>
    );
  } else if (rows && rows.preview) {
    action = (
      <Button
        variant="outlined"
        size="small"
        onClick={actions.autofill}
        disabled={!canMakeDraft(state)}
        startIcon={filling ? <CircularProgress size={14} color="inherit" /> : null}
      >
        {filling ? "Filling" : "Auto-fill"}
      </Button>
    );
  }

  return (
    <StepCard number="3" title="Draft" disabled={!enabled} action={action}>
      {!rows ? (
        <Typography variant="body2" color="text.secondary">
          {state.restored ? DRAFT_NOT_KEPT : "No draft yet."}
        </Typography>
      ) : (
        <Stack spacing={1}>
          <Typography variant="body2" fontWeight={700}>
            {rows.preview && template ? `${template.name}: ` : ""}
            {draftHeader(rows.editList)}
          </Typography>
          {rows.preview && (
            <Typography variant="caption" color="text.secondary">
              Auto-fill picks clips for these slots. Skip a slot to give its time to the one before.
            </Typography>
          )}
          {(reshuffling || filling) && (
            <Typography variant="caption" color="text.secondary">
              Working. The first draft after a while can take a minute.
            </Typography>
          )}
          {!rows.preview && draftStale(state) && <Alert severity="info">{STALE_DRAFT}</Alert>}
          {state.draftError && (state.draftErrorFrom === "reshuffle" || state.draftErrorFrom === "autofill") && <Alert severity="error">{state.draftError}</Alert>}
          {!rows.preview &&
            warningLines(state.draft.warnings).map((line) => (
              <Alert key={line} severity="warning">
                {line}
              </Alert>
            ))}
          <Editor rows={rows} clips={clips} localFile={localFile} actions={actions} />
        </Stack>
      )}
      <SaveTemplateDialog open={saving} onClose={() => setSaving(false)} onSave={actions.saveAsTemplate} />
    </StepCard>
  );
}
