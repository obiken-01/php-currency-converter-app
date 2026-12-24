import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import { FULL_FRAME, isValidShape, turnCorners } from "./straighten";
import { turnPhoto } from "./photo";

const NAMES = ["Top left", "Top right", "Bottom right", "Bottom left"];
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const clamp = (v) => Math.min(1, Math.max(0, v));

/** Drag the four corners onto the paper's corners. */
export default function CornerEditor({ page, onSave, onClose }) {
  const [photo, setPhoto] = useState(page.photo);
  const [corners, setCorners] = useState(page.corners);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(null);
  const frameRef = useRef(null);
  const dragging = useRef(null);

  useEffect(() => {
    const next = URL.createObjectURL(photo);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo]);

  const move = (index, x, y) =>
    setCorners((all) => all.map((c, i) => (i === index ? { x: clamp(x), y: clamp(y) } : c)));

  const drag = (e) => {
    if (dragging.current === null) return;
    const box = frameRef.current.getBoundingClientRect();
    move(dragging.current, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  };
  const nudge = (index) => (e) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    move(index, corners[index].x + step[0] * 0.005, corners[index].y + step[1] * 0.005);
  };

  const turn = async () => {
    setBusy(true);
    try {
      setPhoto(await turnPhoto(photo));
      setCorners(turnCorners(corners));
    } finally {
      setBusy(false);
    }
  };

  const valid = isValidShape(corners);
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Straighten the page</DialogTitle>
      <DialogContent sx={{ px: 3 }}>
        <Stack spacing={1.5} sx={{ pt: 2 }} alignItems="center">
          <Typography variant="body2" color="text.secondary">Drag the corners onto the corners of the paper.</Typography>
          {!valid && <Alert severity="warning">The corners cross each other. Move them apart.</Alert>}
          <Box ref={frameRef} sx={{ position: "relative", lineHeight: 0, userSelect: "none" }}>
            {url && <Box component="img" src={url} alt="" draggable={false} sx={{ maxWidth: "100%", maxHeight: "55vh" }} />}
            <Box
              component="svg"
              viewBox="0 0 1 1"
              preserveAspectRatio="none"
              sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", color: valid ? "primary.main" : "warning.main" }}
            >
              <polygon
                points={corners.map((c) => `${c.x},${c.y}`).join(" ")}
                fill="currentColor"
                fillOpacity="0.12"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </Box>
            {corners.map((c, i) => (
              <Box
                key={NAMES[i]}
                role="button"
                tabIndex={0}
                aria-label={`${NAMES[i]} corner. Use the arrow keys to move it.`}
                onKeyDown={nudge(i)}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragging.current = i;
                }}
                onPointerMove={drag}
                onPointerUp={() => { dragging.current = null; }}
                onPointerCancel={() => { dragging.current = null; }}
                sx={{
                  position: "absolute", left: `${c.x * 100}%`, top: `${c.y * 100}%`,
                  width: 44, height: 44, ml: "-22px", mt: "-22px",
                  display: "grid", placeItems: "center", cursor: "grab", touchAction: "none",
                  "&::after": {
                    content: '""', width: 18, height: 18, borderRadius: "50%",
                    bgcolor: "primary.main", border: "3px solid #000", outline: "1px solid", outlineColor: "primary.main",
                  },
                }}
              />
            ))}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button onClick={turn} disabled={busy}>Turn</Button>
            <Button onClick={() => setCorners(FULL_FRAME)}>Use whole photo</Button>
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || busy} onClick={() => onSave({ photo, corners })}>Done</Button>
      </DialogActions>
    </Dialog>
  );
}
