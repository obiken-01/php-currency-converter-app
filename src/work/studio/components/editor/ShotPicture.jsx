import { Box, Typography } from "@mui/material";
import { useStrip } from "../../strips";
import { isStrip, spriteCover, tileAt } from "../../trim";

/**
 * One frame of a file: the strip tile nearest `sec`, cropped to cover a box of
 * `aspect` (width / height). While the strip loads, when it failed, or when
 * there is no file, a neutral box with `number` instead. Size the box with
 * `sx` (width or height); `aspect` sets the other side.
 */
export default function ShotPicture({ fileId, sec = 0, number = null, aspect = 3 / 2, dim = false, sx, children }) {
  const strip = useStrip(fileId);
  const ready = isStrip(strip);
  const style = ready
    ? { backgroundImage: `url(${strip.url})`, ...spriteCover(strip, tileAt(strip, sec).index, aspect) }
    : undefined;

  return (
    <Box
      sx={{
        position: "relative",
        aspectRatio: String(aspect),
        bgcolor: ready ? "#000" : "background.default",
        backgroundRepeat: "no-repeat",
        overflow: "hidden",
        opacity: dim ? 0.4 : 1,
        ...sx,
      }}
      style={style}
    >
      {!ready && number && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", p: 0.5, textAlign: "center", overflowWrap: "anywhere", lineHeight: 1.2 }}
        >
          {number}
        </Typography>
      )}
      {children}
    </Box>
  );
}
