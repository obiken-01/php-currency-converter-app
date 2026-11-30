import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import { FrameStage } from "./BigFrame";
import { useStrip } from "../../strips";
import {
  canTrim, formatTenths, inFromOffset, isStrip, offsetFromIn, spriteCover, trimScale,
} from "../../trim";
import { formatTime } from "../../slotEdits";
import { problemText } from "../../studioState";

const STRIP_HEIGHT = 64;
// Stand-in tile scale while the strip loads or when it failed: dragging still works.
const PLAIN_TILES = { interval: 1, tileWidth: 96, tileHeight: 64 };
const DEFAULT_VIEW_WIDTH = 360;
const LOAD_TIMEOUT_MS = 4000;
const KEY_STEP_SEC = 0.1;
// timeupdate fires a few times a second; a little slack before the window start.
const LOOP_SLACK_SEC = 0.05;

/**
 * Plays the held file's window [inSec, inSec + slotSec] on loop in `videoRef`.
 * Only when the browser says it can play the type and the video loads within
 * 4 s; otherwise (or on any error) it stays off and the frame shows instead.
 * The object URL lives as long as the sheet and is revoked when it closes.
 * `video` is the element itself (a callback ref in state): the dialog's portal
 * mounts its children after the first passive effects, so a plain ref is still
 * null when they run.
 */
function useWindowPlayer(video, held, inSec, slotSec) {
  const [status, setStatus] = useState("waiting"); // "waiting" | "ready" | "failed"
  const range = useRef({ inSec, slotSec });

  useEffect(() => {
    range.current = { inSec, slotSec };
  }, [inSec, slotSec]);

  useEffect(() => {
    if (!video || !held || !held.type || !video.canPlayType(held.type)) return undefined;
    const url = URL.createObjectURL(held);
    let loaded = false;
    const stop = () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
    const fail = () => {
      clearTimeout(timer);
      stop();
      setStatus("failed");
    };
    const timer = setTimeout(() => {
      if (!loaded) fail();
    }, LOAD_TIMEOUT_MS);
    const onLoaded = () => {
      if (loaded) return;
      loaded = true;
      clearTimeout(timer);
      video.currentTime = range.current.inSec;
      const playing = video.play();
      if (playing && playing.catch) playing.catch(() => {});
      setStatus("ready");
    };
    const onTime = () => {
      const { inSec: start, slotSec: length } = range.current;
      if (video.currentTime < start - LOOP_SLACK_SEC || video.currentTime >= start + length) {
        video.currentTime = start;
      }
    };
    video.addEventListener("loadeddata", onLoaded);
    video.addEventListener("error", fail);
    video.addEventListener("timeupdate", onTime);
    // React sets the `muted` property from the prop, which muted play() needs.
    video.setAttribute("src", url);
    return () => {
      clearTimeout(timer);
      video.removeEventListener("loadeddata", onLoaded);
      video.removeEventListener("error", fail);
      video.removeEventListener("timeupdate", onTime);
      stop();
      URL.revokeObjectURL(url);
    };
  }, [video, held]);

  // A new in-point: jump the player there, at most once a frame while dragging.
  useEffect(() => {
    if (status !== "ready" || !video) return undefined;
    const frame = requestAnimationFrame(() => {
      video.currentTime = inSec;
    });
    return () => cancelAnimationFrame(frame);
  }, [video, status, inSec]);

  return status === "ready";
}

/** Width of `el` (a callback ref in state), kept current with ResizeObserver. */
function useWidth(el, initial) {
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return width;
}

/**
 * The clip's frames laid end to end at `pxPerSec`. Tile i is centred on
 * i * interval (as tileAt rounds), so it spans half a tile either side.
 * Neutral boxes, one per second from 0, while the strip is missing.
 */
function StripTiles({ strip, pxPerSec, clipSec }) {
  return useMemo(() => {
    const source = strip ?? PLAIN_TILES;
    const tilePx = source.interval * pxPerSec;
    const count = strip ? strip.count : Math.max(1, Math.ceil(clipSec / source.interval));
    const shift = strip ? tilePx / 2 : 0;
    const tiles = [];
    for (let i = 0; i < count; i += 1) {
      const style = strip
        ? { backgroundImage: `url(${strip.url})`, ...spriteCover(strip, i, tilePx / STRIP_HEIGHT) }
        : undefined;
      tiles.push(
        <Box
          key={i}
          style={{ left: i * tilePx - shift, width: tilePx, ...style }}
          sx={{
            position: "absolute",
            top: 0,
            height: STRIP_HEIGHT,
            backgroundRepeat: "no-repeat",
            bgcolor: strip ? "#000" : "background.default",
            borderRight: strip ? 0 : 1,
            borderColor: "divider",
          }}
        >
          {!strip && tilePx >= 36 && (
            <Typography component="span" sx={{ fontSize: "0.6rem", color: "text.secondary", pl: 0.5 }}>
              {formatTime(i * source.interval)}
            </Typography>
          )}
        </Box>,
      );
    }
    return (
      <Box sx={{ position: "relative", width: clipSec * pxPerSec, height: STRIP_HEIGHT, overflow: "hidden" }}>
        {tiles}
      </Box>
    );
  }, [strip, pxPerSec, clipSec]);
}

/**
 * Full-screen (phones) trim sheet: the clip's frame strip slides under a fixed
 * window as long as the shot; dragging it moves the in-point. ✕ keeps the slot
 * as it was; ✓ calls `onApply(inSec)` (snapped, clamped inside the clip).
 */
export default function TrimSheet({ file, held, slotSec, initialIn, number, onCancel, onApply }) {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"), { noSsr: true });
  const clipSec = file.durationSec;
  const trimmable = canTrim(clipSec, slotSec);
  const [inSec, setInSec] = useState(() => inFromOffset(initialIn, 1, clipSec, slotSec));

  const value = useStrip(file.fileId);
  const strip = isStrip(value) && value.interval > 0 ? value : null;

  const [viewEl, setViewEl] = useState(null);
  const viewW = useWidth(viewEl, DEFAULT_VIEW_WIDTH);
  const pxPerSec = trimScale(strip ?? PLAIN_TILES, slotSec, viewW);
  const winW = slotSec * pxPerSec;
  const winLeft = (viewW - winW) / 2;
  const stripX = trimmable ? winLeft - offsetFromIn(inSec, pxPerSec) : 0;

  const [videoEl, setVideoEl] = useState(null);
  const playing = useWindowPlayer(videoEl, held, inSec, slotSec);

  const drag = useRef(null);
  const onPointerDown = (event) => {
    if (!trimmable) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, in: inSec };
  };
  // From the in-point at pointer-down, at today's scale (it can change mid-drag when the strip loads).
  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    setInSec(inFromOffset(offsetFromIn(d.in, pxPerSec) - (event.clientX - d.x), pxPerSec, clipSec, slotSec));
  };
  const endDrag = (event) => {
    if (drag.current && drag.current.id === event.pointerId) drag.current = null;
  };
  const onKeyDown = (event) => {
    if (!trimmable) return;
    const step = event.key === "ArrowLeft" ? -KEY_STEP_SEC : event.key === "ArrowRight" ? KEY_STEP_SEC : 0;
    if (!step) return;
    event.preventDefault();
    setInSec(inFromOffset((inSec + step) * pxPerSec, pxPerSec, clipSec, slotSec));
  };

  return (
    <Dialog open onClose={onCancel} fullScreen={narrow} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, px: 1, py: 1 }}>
        <IconButton aria-label="Cancel" onClick={onCancel} sx={{ color: "text.secondary" }}>
          <CloseIcon />
        </IconButton>
        <Box component="span" sx={{ flexGrow: 1, textAlign: "center" }}>
          Trim {number} · {slotSec.toFixed(1)} s
        </Box>
        <IconButton aria-label="Apply" color="primary" onClick={() => onApply(inSec)} disabled={!trimmable}>
          <CheckIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 0, sm: 2 }, pt: "16px !important" }}>
        <Stack spacing={1.5}>
          <Box sx={{ px: { xs: 2, sm: 0 } }}>
            <FrameStage fileId={file.fileId} sec={inSec} number={number}>
              <Box
                component="video"
                ref={setVideoEl}
                muted
                playsInline
                loop
                preload="auto"
                aria-hidden={!playing}
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  bgcolor: "#000",
                  opacity: playing ? 1 : 0,
                  pointerEvents: "none",
                }}
              />
            </FrameStage>
          </Box>

          <Stack alignItems="center" spacing={0.25}>
            <Typography variant="h6" component="div" color="primary.main" sx={{ fontVariantNumeric: "tabular-nums" }}>
              {formatTenths(inSec)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              to {formatTenths(Math.min(clipSec, inSec + slotSec))} of {formatTime(clipSec)}
            </Typography>
          </Stack>

          <Box
            ref={setViewEl}
            role="slider"
            tabIndex={trimmable ? 0 : -1}
            aria-label="Start of the shot"
            aria-valuemin={0}
            aria-valuemax={Math.max(0, clipSec - slotSec)}
            aria-valuenow={inSec}
            aria-valuetext={formatTenths(inSec)}
            aria-disabled={!trimmable || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onKeyDown={onKeyDown}
            sx={{
              position: "relative",
              height: STRIP_HEIGHT + 16,
              overflow: "hidden",
              touchAction: "none",
              userSelect: "none",
              cursor: trimmable ? "grab" : "default",
              "&:active": { cursor: trimmable ? "grabbing" : "default" },
              "&:focus-visible": { outline: "1px solid", outlineColor: "primary.main" },
            }}
          >
            <Box sx={{ position: "absolute", top: 8, left: 0, transform: `translateX(${stripX}px)`, willChange: "transform" }}>
              <StripTiles strip={strip} pxPerSec={pxPerSec} clipSec={clipSec} />
            </Box>
            {trimmable && (
              <>
                <Box sx={{ position: "absolute", top: 0, bottom: 0, left: 0, width: Math.max(0, winLeft), bgcolor: "rgba(0,0,0,0.6)", pointerEvents: "none" }} />
                <Box sx={{ position: "absolute", top: 0, bottom: 0, left: winLeft + winW, right: 0, bgcolor: "rgba(0,0,0,0.6)", pointerEvents: "none" }} />
                <Box
                  sx={{
                    position: "absolute",
                    top: 4,
                    bottom: 4,
                    left: winLeft,
                    width: winW,
                    border: 2,
                    borderColor: "primary.main",
                    borderRadius: 0.5,
                    pointerEvents: "none",
                  }}
                />
              </>
            )}
          </Box>

          <Typography variant="caption" color={trimmable ? "text.secondary" : "warning.main"} sx={{ px: 2, textAlign: "center" }}>
            {trimmable ? "Drag the strip to pick where the shot starts." : problemText("clip_too_short")}
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
