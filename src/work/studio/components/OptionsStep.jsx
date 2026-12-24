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
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import StepCard from "./StepCard";
import SongPicker from "./SongPicker";
import { ASPECTS, AUDIO_MODES, LENGTHS, LOGO, OUTROS, PACES, VARIETY, canMakeDraft, inputsReady, musicFile } from "../studioState";
import { totalDuration } from "../slotEdits";

/** The song the picker shows: once it is analysed, with a waveform (an older service sends none). */
function pickerSong(state) {
  const song = musicFile(state);
  const a = state.analysis;
  if (!song || !a || a.fileId !== song.fileId || a.status !== "done") return null;
  if (!a.peaks?.length || !(a.durationSec > 0)) return null;
  return { fileId: song.fileId, name: song.filename };
}

const OUTRO_LABELS = { off: "off", footage: "over footage", card: "blue card" };

function Choice({ label, value, values, onChange, disabled, format }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.5, sm: 2 }} alignItems={{ sm: "center" }}>
      <Typography variant="caption" color="text.secondary" sx={{ width: { sm: 72 }, flexShrink: 0, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(_, next) => {
          if (next !== null) onChange(next);
        }}
        sx={{ flexWrap: "wrap" }}
      >
        {values.map((v) => (
          <ToggleButton key={String(v)} value={v} sx={{ px: 1.5 }}>
            {format ? format(v) : String(v)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}

function DeleteTemplateDialog({ open, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Delete template</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mt: 2 }}>
          Delete this template?
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" color="error" onClick={onConfirm}>
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function OptionsStep({ state, templates, localFile, actions }) {
  const [confirming, setConfirming] = useState(false);
  const enabled = inputsReady(state);
  const { options } = state;
  const working = state.drafting === "draft";
  const picker = pickerSong(state);
  const templateSec = options.templateId && state.templateList ? totalDuration(state.templateList) : null;

  return (
    <StepCard number="2" title="Options" disabled={!enabled}>
      <Stack spacing={1.5}>
        {!enabled && (
          <Typography variant="body2" color="text.secondary">
            Upload at least one clip or photo and a song first.
          </Typography>
        )}
        <Choice label="Aspect" value={options.aspect} values={ASPECTS} disabled={!enabled} onChange={(v) => actions.setOption("aspect", v)} />
        <Choice label="Pace" value={options.pace} values={PACES} disabled={!enabled} onChange={(v) => actions.setOption("pace", v)} />
        <Choice label="Length" value={options.length} values={LENGTHS} disabled={!enabled} onChange={(v) => actions.setOption("length", v)} />
        <Choice label="Audio" value={options.audioMode} values={AUDIO_MODES} disabled={!enabled} onChange={(v) => actions.setOption("audioMode", v)} />
        <Choice
          label="Variety"
          value={options.variety}
          values={VARIETY}
          format={(v) => (v ? "on" : "off")}
          disabled={!enabled || Boolean(options.templateId)}
          onChange={(v) => actions.setOption("variety", v)}
        />
        <Choice
          label="Logo"
          value={options.logo}
          values={LOGO}
          format={(v) => (v ? "on" : "off")}
          disabled={!enabled}
          onChange={(v) => actions.setOption("logo", v)}
        />
        <Choice
          label="Outro"
          value={options.outro}
          values={OUTROS}
          format={(v) => OUTRO_LABELS[v]}
          disabled={!enabled}
          onChange={(v) => actions.setOption("outro", v)}
        />
        {options.outro !== "off" && (
          <Typography variant="caption" color="text.secondary">
            Plays over the last 6 seconds. The video length stays the same.
          </Typography>
        )}

        {picker && (
          <Box sx={{ pt: 1 }}>
            <SongPicker
              key={picker.fileId}
              fileId={picker.fileId}
              localFile={localFile}
              name={picker.name}
              analysis={state.analysis}
              length={options.length}
              templateSec={templateSec}
              startSec={options.startSec}
              disabled={!enabled}
              onChange={actions.setStartSec}
            />
          </Box>
        )}

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ minWidth: 0 }}>
            <TextField
              select
              label="Template"
              size="small"
              value={options.templateId ?? ""}
              disabled={!enabled}
              onChange={(event) => actions.chooseTemplate(event.target.value || null)}
              sx={{ width: { xs: "100%", sm: 240 }, minWidth: 0 }}
            >
              <MenuItem value="">none</MenuItem>
              {templates.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
            {options.templateId && (
              <Button
                size="small"
                color="error"
                onClick={() => setConfirming(true)}
                disabled={!enabled}
                sx={{ flexShrink: 0, mt: 0.5 }}
              >
                Delete
              </Button>
            )}
          </Stack>
        </Stack>

        <DeleteTemplateDialog
          open={confirming}
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            if (options.templateId) actions.removeTemplate(options.templateId);
          }}
        />

        <Box>
          <Button
            variant="contained"
            disabled={!canMakeDraft(state)}
            onClick={actions.makeDraft}
            startIcon={working ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            {working ? "Making draft" : "Make draft"}
          </Button>
          {working && (
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
              Working. The first draft after a while can take a minute.
            </Typography>
          )}
        </Box>

        {state.draftError && state.draftErrorFrom === "draft" && <Alert severity="error">{state.draftError}</Alert>}
      </Stack>
    </StepCard>
  );
}
