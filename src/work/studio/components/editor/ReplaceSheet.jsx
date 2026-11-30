import { Box, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import ShotPicture from "./ShotPicture";
import { pickableForSlot } from "../../trim";
import { formatTime } from "../../slotEdits";

/**
 * Every picture and video as a grid of first frames. Videos shorter than the
 * shot are dimmed ("too short") and can't be picked. `onPick(file)` decides
 * what happens next (a photo fills the slot, a video opens Trim).
 */
export default function ReplaceSheet({ number, files, slotSec, onClose, onPick }) {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"), { noSsr: true });

  return (
    <Dialog open onClose={onClose} fullScreen={narrow} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pr: 1 }}>
        <Box component="span" sx={{ flexGrow: 1 }}>
          Replace shot {number}
        </Box>
        <IconButton aria-label="Close" onClick={onClose} size="small" sx={{ color: "text.secondary" }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "16px !important" }}>
        {files.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No clips uploaded.
          </Typography>
        ) : (
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 1 }}>
            {files.map((file) => {
              const pickable = pickableForSlot(file, slotSec);
              const isVideo = file.kind === "video";
              return (
                <ButtonBase
                  key={file.fileId}
                  disabled={!pickable}
                  onClick={() => onPick(file)}
                  aria-label={`${file.filename}${pickable ? "" : ", too short"}`}
                  sx={{
                    display: "block",
                    textAlign: "left",
                    minWidth: 0,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 0.5,
                    overflow: "hidden",
                    "&:hover": { borderColor: "primary.dark" },
                    "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
                  }}
                >
                  <Box sx={{ position: "relative" }}>
                    <ShotPicture fileId={file.fileId} sec={0} number={file.filename} dim={!pickable} sx={{ width: "100%" }} />
                    {!pickable && (
                      <Typography
                        variant="caption"
                        color="warning.main"
                        sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontWeight: 700 }}
                      >
                        too short
                      </Typography>
                    )}
                  </Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ px: 0.5, py: 0.25, opacity: pickable ? 1 : 0.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      {isVideo ? formatTime(file.durationSec) : ""}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {file.kind}
                    </Typography>
                  </Stack>
                </ButtonBase>
              );
            })}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
