import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import StepCard from "./StepCard";
import Choice from "./Choice";
import { slotProblems } from "../slotEdits";
import { studioApi } from "../studioApi";
import { QUALITIES, QUALITY_LABELS, canRender, clipsArriving, filesById, joinedList, outroProblem, problemSummary, renderLine, ttlLine } from "../studioState";

/** "9:16" -> "9 / 16"; anything else falls back to a portrait box. */
function aspectRatio(aspect) {
  const m = /^(\d+):(\d+)$/.exec(aspect ?? "");
  return m ? `${m[1]} / ${m[2]}` : "9 / 16";
}

/** Plays the rendered edit. One link per job; a failed load fetches a fresh one, once; if that fails too the player hides. Keyed by job. */
function Preview({ jobId, aspect }) {
  const [src, setSrc] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    studioApi
      .previewLink(jobId)
      .then((url) => live && setSrc(url))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [jobId, attempt]);

  if (!src) return null;
  return (
    <Box sx={{ display: "flex", justifyContent: "center" }}>
      <Box
        component="video"
        key={src}
        src={src}
        controls
        playsInline
        preload="metadata"
        aria-label="Preview of the rendered video"
        onError={() => (attempt === 0 ? setAttempt(1) : setSrc(null))}
        sx={{ aspectRatio: aspectRatio(aspect), maxHeight: "60vh", maxWidth: "100%", bgcolor: "common.black", borderRadius: 1 }}
      />
    </Box>
  );
}

function JobStatus({ aspect, job, retryDisabled, onRetry, onCheckAgain, onDownload, downloading }) {
  if (!job) return null;
  const retry = (
    <Button color="inherit" size="small" onClick={onRetry} disabled={retryDisabled}>
      Retry
    </Button>
  );

  return (
    <Stack spacing={1}>
      {job.status === "running" && (
        <Box>
          <Typography variant="body2">{renderLine(job)}</Typography>
          <LinearProgress variant="determinate" value={job.percent ?? 0} sx={{ mt: 0.5, height: 8 }} />
        </Box>
      )}
      {job.status === "queued" && (
        <Box>
          <Typography variant="body2">{renderLine(job)}</Typography>
          <LinearProgress sx={{ mt: 0.5, height: 8 }} />
        </Box>
      )}
      {job.status === "failed" && (
        <Alert severity="error" action={retry}>
          {renderLine(job)}
        </Alert>
      )}
      {job.status === "lost" && (
        <Alert severity="warning" action={retry}>
          {renderLine(job)}
        </Alert>
      )}
      {job.pollError && job.status !== "lost" && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={onCheckAgain}>
              Check again
            </Button>
          }
        >
          {job.pollError}
        </Alert>
      )}
      {job.status === "done" && <Preview key={job.jobId} jobId={job.jobId} aspect={aspect} />}
      {job.status === "done" && (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
          <Typography variant="body2" color="primary.main" fontWeight={700}>
            {renderLine(job)}
          </Typography>
          <Button
            variant="contained"
            onClick={onDownload}
            disabled={downloading}
            startIcon={downloading ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            Download
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

function ClearDialog({ open, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Clear files</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mt: 2 }}>
          Delete all uploaded files and renders?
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

export default function RenderStep({ state, job, downloading, actions }) {
  const [confirming, setConfirming] = useState(false);
  const joining = state.mode === "clips";
  const ready = joining ? joinedList(state) !== null : Boolean(state.draft);
  const enabled = Boolean(ready || job);
  const problems = !joining && state.draft ? slotProblems(state.draft.editList, filesById(state)) : [];
  const summary = problemSummary(problems);
  const outroWarning = outroProblem(state);
  const allowed = canRender(state, job);
  const { clearing } = state;

  const footer = (
    <Box sx={{ mt: 1.5, pt: 1, borderTop: "1px solid", borderColor: "divider" }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
        <Typography variant="caption" color="text.secondary">
          {ttlLine(state.limits)}
        </Typography>
        <Button
          variant="outlined"
          color="error"
          size="small"
          onClick={() => setConfirming(true)}
          disabled={clearing || state.phase !== "ready"}
          startIcon={clearing ? <CircularProgress size={14} color="inherit" /> : null}
        >
          Clear files
        </Button>
      </Stack>
    </Box>
  );

  return (
    <StepCard number={joining ? "3" : "4"} title="Render" disabled={!enabled} footer={footer}>
      <Stack spacing={1.5}>
        {!enabled && (
          <Typography variant="body2" color="text.secondary">
            {joining ? "Choose at least one video first." : "Make a draft first."}
          </Typography>
        )}
        {summary && <Alert severity="warning">{summary}</Alert>}
        {joining && ready && clipsArriving(state) && (
          <Typography variant="body2" color="text.secondary">
            Wait until every video is uploaded.
          </Typography>
        )}
        {outroWarning && <Alert severity="warning">{outroWarning}</Alert>}

        <Choice
          label="Quality"
          value={state.options.quality}
          values={QUALITIES}
          format={(v) => QUALITY_LABELS[v]}
          disabled={!enabled}
          onChange={(v) => actions.setOption("quality", v)}
        />
        {state.options.quality === "small" && (
          <Typography variant="caption" color="text.secondary">
            About half the size, with slightly less fine detail. Quicker to upload and send.
          </Typography>
        )}

        <Box>
          <Button
            variant="contained"
            onClick={actions.render}
            disabled={!allowed}
            startIcon={state.rendering ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            Render
          </Button>
        </Box>

        {state.renderError && <Alert severity="error">{state.renderError}</Alert>}

        <JobStatus
          aspect={job?.aspect ?? state.draft?.editList?.project?.aspect ?? state.options.aspect}
          job={job}
          retryDisabled={!allowed}
          onRetry={actions.render}
          onCheckAgain={actions.checkAgain}
          onDownload={actions.download}
          downloading={downloading || state.clearing}
        />
      </Stack>

      <ClearDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          actions.clearAll();
        }}
      />
    </StepCard>
  );
}
