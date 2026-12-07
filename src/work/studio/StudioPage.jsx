import { useState } from "react";
import { Box, Button, CircularProgress, Stack, Typography } from "@mui/material";
import LibraryMusicIcon from "@mui/icons-material/LibraryMusic";
import { useStudioSession } from "./useStudioSession";
import { useStudio } from "./useStudio";
import UploadStep from "./components/UploadStep";
import OptionsStep from "./components/OptionsStep";
import DraftStep from "./components/DraftStep";
import RenderStep from "./components/RenderStep";
import MusicSourcesDialog from "./components/MusicSourcesDialog";

/** The four steps. Mounted only for an allowed user, so nothing loads otherwise. */
function Studio() {
  const { state, job, templates, downloading, localFile, actions } = useStudio();
  const [musicOpen, setMusicOpen] = useState(false);

  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="overline" color="primary.main" fontWeight={700} component="h1" sx={{ letterSpacing: "0.08em", display: "block" }}>
          Studio
        </Typography>
        <Button size="small" variant="outlined" startIcon={<LibraryMusicIcon />} onClick={() => setMusicOpen(true)}>
          Free music
        </Button>
      </Stack>
      <MusicSourcesDialog open={musicOpen} onClose={() => setMusicOpen(false)} />
      <Stack spacing={2}>
        <UploadStep state={state} actions={actions} />
        <OptionsStep state={state} templates={templates} localFile={localFile} actions={actions} />
        <DraftStep state={state} templates={templates} localFile={localFile} actions={actions} />
        <RenderStep state={state} job={job} downloading={downloading} actions={actions} />
      </Stack>
    </Box>
  );
}

export default function StudioPage() {
  const { status, isFetching, retry } = useStudioSession();

  if (status === "loading") return null;

  if (status === "unreachable") {
    return (
      <Box sx={{ p: 2 }}>
        <Stack spacing={1.5} alignItems="flex-start">
          <Typography variant="body2" color="text.secondary">
            Can't reach Studio. Check your connection.
          </Typography>
          <Button
            variant="outlined"
            size="small"
            onClick={retry}
            disabled={isFetching}
            startIcon={isFetching ? <CircularProgress size={14} color="inherit" /> : null}
          >
            Try again
          </Button>
        </Stack>
      </Box>
    );
  }

  if (status !== "allowed") {
    return (
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Studio is private.
        </Typography>
      </Box>
    );
  }

  return <Studio />;
}
