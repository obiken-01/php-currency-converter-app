import { Button, Stack } from "@mui/material";

/**
 * Tools for the selected shot. In the template preview only Skip is offered.
 * Trim is for video shots only and is disabled when the clip can't be trimmed.
 */
export default function ShotTools({ preview, isVideo, canTrimShot, canSkip, onReplace, onTrim, onSkip }) {
  return (
    <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap>
      {!preview && (
        <Button variant="outlined" size="small" onClick={onReplace}>
          Replace
        </Button>
      )}
      {!preview && isVideo && (
        <Button variant="outlined" size="small" onClick={onTrim} disabled={!canTrimShot}>
          Trim
        </Button>
      )}
      <Button variant="outlined" size="small" color="inherit" onClick={onSkip} disabled={!canSkip}>
        Skip
      </Button>
    </Stack>
  );
}
