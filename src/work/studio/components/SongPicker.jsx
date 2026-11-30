import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, CircularProgress, IconButton, Stack, Typography } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import { studioApi } from "../studioApi";
import { loopTarget, pickerWindow, rangeText, snapStart, startFromOffset, stepBeat } from "../songPick";

const WAVE_HEIGHT = 56;
const TICK_HEIGHT = 6;

/** Width of `el` (a callback ref in state), kept current with ResizeObserver. */
function useWidth(el) {
  const [width, setWidth] = useState(0);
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

/** The bars and beat ticks, stretched to the box. Drawn once per song. */
function Wave({ peaks, beats, durationSec }) {
  return useMemo(() => {
    const n = peaks.length;
    const waveH = WAVE_HEIGHT - TICK_HEIGHT;
    return (
      <svg viewBox={`0 0 ${n} ${WAVE_HEIGHT}`} preserveAspectRatio="none" width="100%" height={WAVE_HEIGHT} style={{ display: "block" }}>
        {peaks.map((p, i) => {
          const h = Math.max(1, p * waveH);
          return <rect key={i} x={i + 0.15} width={0.7} y={(waveH - h) / 2} height={h} fill="currentColor" />;
        })}
        {beats.map((b, i) => {
          const x = (b / durationSec) * n;
          return (
            <line key={`b${i}`} x1={x} x2={x} y1={WAVE_HEIGHT - TICK_HEIGHT + 1} y2={WAVE_HEIGHT} stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          );
        })}
      </svg>
    );
  }, [peaks, beats, durationSec]);
}

/**
 * Plays [start, start + sec) of the song on a loop. The song is fetched once
 * (on the first ▶) as a blob, or taken from the page's own File when it still holds it; it is stopped and released on unmount, which a
 * song change (the picker is keyed by fileId) and Clear files cause.
 */
function useLoopPlayer(fileId, localFile, start, sec) {
  const audioRef = useRef(null);
  const urlRef = useRef(null);
  const alive = useRef(true);
  const range = useRef({ start, sec });
  useEffect(() => {
    range.current = { start, sec };
  });
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    alive.current = true;
    const audio = audioRef.current;
    return () => {
      alive.current = false;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [fileId]);

  const playFrom = (from) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = from;
    audio.play().catch(() => {
      if (alive.current) setPlaying(false);
    });
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || loading) return;
    if (playing) {
      audio.pause();
      return;
    }
    if (urlRef.current) {
      playFrom(range.current.start);
      return;
    }
    setLoading(true);
    setError(null);
    const held = localFile ? localFile(fileId) : null;
    const source = held ? Promise.resolve(held) : studioApi.audio(fileId);
    source.then(
      (blob) => {
        if (!alive.current) return;
        urlRef.current = URL.createObjectURL(blob);
        audio.src = urlRef.current;
        setLoading(false);
        playFrom(range.current.start);
      },
      () => {
        if (!alive.current) return;
        setLoading(false);
        setError("Could not load the song to play it.");
      },
    );
  };

  /** After the start moved: play on from the new start when playing. */
  const restart = (next) => {
    // Set now, not after the render, so a timeupdate in between loops the new window.
    range.current = next;
    if (playing) playFrom(next.start);
  };

  const audioProps = {
    ref: audioRef,
    preload: "none",
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onTimeUpdate: (event) => {
      const target = loopTarget(event.currentTarget.currentTime, range.current.start, range.current.sec);
      if (target !== null) event.currentTarget.currentTime = target;
    },
    onEnded: () => playFrom(range.current.start),
  };

  return { audioProps, toggle, restart, loading, playing, error };
}

/**
 * The song's waveform with the part the edit uses highlighted. Dragging
 * anywhere moves that window; on release it snaps to the nearest beat and
 * becomes options.startSec. ▶ plays the window on a loop.
 */
export default function SongPicker({ fileId, localFile, name, analysis, length, templateSec, startSec, disabled, onChange }) {
  const { peaks, beats, durationSec } = analysis;
  const [boxEl, setBoxEl] = useState(null);
  const width = useWidth(boxEl);
  const pxPerSec = width > 0 ? width / durationSec : 0;

  // The start while dragging; null when not dragging.
  const [dragStart, setDragStart] = useState(null);
  const drag = useRef(null);
  const settled = pickerWindow({ length, templateSec, durationSec, beats, startSec });
  const shown = dragStart === null ? settled : pickerWindow({ length, templateSec, durationSec, beats, startSec: dragStart });
  const { cap } = settled;

  const player = useLoopPlayer(fileId, localFile, settled.start, settled.sec);

  const commit = (sec) => {
    const snapped = snapStart(beats, sec, cap);
    onChange(snapped);
    player.restart(pickerWindow({ length, templateSec, durationSec, beats, startSec: snapped }));
  };

  const onPointerDown = (event) => {
    if (disabled || pxPerSec <= 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, start: settled.start, moved: false, last: settled.start };
  };
  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 2) return;
    d.moved = true;
    d.last = startFromOffset(d.start * pxPerSec + dx, pxPerSec, cap);
    setDragStart(d.last);
  };
  // pointerup and lostpointercapture both end a drag; the first one commits.
  const endDrag = (event) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (d.moved) commit(d.last);
    setDragStart(null);
  };
  const fromBeginning = () => {
    onChange(null);
    player.restart(pickerWindow({ length, templateSec, durationSec, beats, startSec: null }));
  };
  const onKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "Home") {
      event.preventDefault();
      fromBeginning();
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      commit(cap);
      return;
    }
    const dir = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!dir) return;
    event.preventDefault();
    commit(stepBeat(beats, settled.start, dir, cap));
  };

  const left = (shown.start / durationSec) * 100;
  const right = Math.max(0, 100 - ((shown.start + shown.sec) / durationSec) * 100);
  const text = rangeText(shown.start, shown.sec, durationSec);

  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, textTransform: "uppercase", letterSpacing: "0.06em" }}>
          Song
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
          {name}
        </Typography>
      </Stack>

      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
        <IconButton
          size="small"
          color="primary"
          aria-label={player.playing ? "Pause" : "Play the chosen part"}
          onClick={player.toggle}
          disabled={disabled && !player.playing}
          sx={{ flexShrink: 0, border: 1, borderColor: "divider", borderRadius: 1 }}
        >
          {player.loading ? <CircularProgress size={18} color="inherit" /> : player.playing ? <PauseIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
        </IconButton>
        <Box
          ref={setBoxEl}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Part of the song"
          aria-valuemin={0}
          aria-valuemax={cap}
          aria-valuenow={shown.start}
          aria-valuetext={text}
          aria-disabled={disabled || undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onKeyDown={onKeyDown}
          sx={{
            position: "relative",
            flexGrow: 1,
            minWidth: 0,
            height: WAVE_HEIGHT,
            touchAction: "pan-y",
            userSelect: "none",
            cursor: disabled ? "default" : "grab",
            "&:active": { cursor: disabled ? "default" : "grabbing" },
            "&:focus-visible": { outline: "1px solid", outlineColor: "primary.main" },
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <Box sx={{ color: "text.disabled" }}>
            <Wave peaks={peaks} beats={beats} durationSec={durationSec} />
          </Box>
          {/* The same bars in the primary colour, clipped to the window. */}
          <Box sx={{ position: "absolute", inset: 0, color: "primary.main", pointerEvents: "none" }} style={{ clipPath: `inset(0 ${right}% 0 ${left}%)` }}>
            <Wave peaks={peaks} beats={beats} durationSec={durationSec} />
          </Box>
          <Box
            sx={{
              position: "absolute",
              top: 0,
              bottom: 0,
              border: 1,
              borderColor: "primary.main",
              borderRadius: 0.5,
              bgcolor: "rgba(255,255,255,0.04)",
              pointerEvents: "none",
            }}
            style={{ left: `${left}%`, right: `${right}%` }}
          />
        </Box>
      </Stack>

      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ minHeight: 30 }}>
        <Typography variant="caption" color={dragStart === null ? "text.secondary" : "primary.main"} sx={{ fontVariantNumeric: "tabular-nums" }}>
          {text}
        </Typography>
        {startSec != null && (
          <Button size="small" color="inherit" onClick={fromBeginning} disabled={disabled} sx={{ color: "text.secondary", flexShrink: 0 }}>
            From the beginning
          </Button>
        )}
      </Stack>
      {player.error && (
        <Typography variant="caption" color="error.main">
          {player.error}
        </Typography>
      )}
      <audio {...player.audioProps} />
    </Stack>
  );
}
