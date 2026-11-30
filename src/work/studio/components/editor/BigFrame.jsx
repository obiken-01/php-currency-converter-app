import { Box, Stack, Typography } from "@mui/material";
import { useStrip } from "../../strips";
import { isStrip, shotTitle, spriteCover, tileAt } from "../../trim";
import { problemText } from "../../studioState";

const STAGE_ASPECT = 16 / 9;

/**
 * A 16:9 black stage showing the strip tile nearest `sec`, at the tile's own
 * shape (filling the width for landscape footage). `empty` shows "Empty";
 * a loading or failed strip shows the shot number. `children` sit on top.
 */
export function FrameStage({ fileId, sec = 0, number = null, empty = false, children }) {
  const strip = useStrip(empty ? null : fileId);
  const ready = isStrip(strip);
  const tileAspect = ready && strip.tileHeight > 0 ? strip.tileWidth / strip.tileHeight : STAGE_ASPECT;
  // Wider than the stage: fill its width; taller: fill its height.
  const fit = tileAspect >= STAGE_ASPECT ? { width: "100%" } : { height: "100%" };

  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        aspectRatio: String(STAGE_ASPECT),
        bgcolor: "#000",
        border: 1,
        borderColor: "divider",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {ready ? (
        <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Box
            sx={{ ...fit, aspectRatio: String(tileAspect), backgroundRepeat: "no-repeat" }}
            style={{ backgroundImage: `url(${strip.url})`, ...spriteCover(strip, tileAt(strip, sec).index, tileAspect) }}
          />
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {empty ? "Empty" : number}
        </Typography>
      )}
      {children}
    </Box>
  );
}

/** The selected shot, big: its in-point frame, title line, file label and any problem. */
export default function BigFrame({ item }) {
  const { segment } = item;
  const empty = segment.type === "empty";
  const fileId = empty ? null : segment.source?.fileId ?? null;
  const sec = segment.type === "video" ? segment.source.inSec : 0;

  return (
    <Stack spacing={0.75}>
      <FrameStage fileId={fileId} sec={sec} number={item.number} empty={empty} />
      <Stack direction="row" spacing={1.5} alignItems="baseline" sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} sx={{ flexShrink: 0 }}>
          {shotTitle(item)}
        </Typography>
        {!empty && (
          <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
            {item.label}
          </Typography>
        )}
      </Stack>
      {item.problem && (
        <Typography variant="caption" color="warning.main" component="div">
          {problemText(item.problem)}
        </Typography>
      )}
    </Stack>
  );
}
