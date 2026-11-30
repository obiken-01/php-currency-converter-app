import { useEffect, useRef } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import ShotPicture from "./ShotPicture";
import { shotLength } from "../../trim";

const TILE_HEIGHT = 64;
const TILE_ASPECT = 3 / 2;

const label = {
  position: "absolute",
  px: 0.5,
  lineHeight: 1.4,
  fontSize: "0.68rem",
  bgcolor: "rgba(0,0,0,0.65)",
  color: "text.primary",
  pointerEvents: "none",
};

/**
 * The shots side by side, scrolling sideways. The selected one is kept in the
 * middle: after a tap, and after the selection moves on its own (Skip clamps it).
 * Only the strip scrolls, never the page.
 */
export default function Filmstrip({ items, selected, onSelect }) {
  const scroller = useRef(null);

  useEffect(() => {
    const box = scroller.current;
    const tile = box?.querySelector(`[data-index="${selected}"]`);
    if (box && tile) {
      box.scrollTo({ left: tile.offsetLeft - (box.clientWidth - tile.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [selected, items.length]);

  return (
    <Box
      ref={scroller}
      role="group"
      aria-label="Shots"
      sx={{
        position: "relative",
        display: "flex",
        gap: 0.75,
        overflowX: "auto",
        overscrollBehaviorX: "contain",
        py: 0.75,
        px: 0.25,
        scrollbarWidth: "thin",
      }}
    >
      {items.map((item) => {
        const isSelected = item.index === selected;
        const fileId = item.segment.type === "empty" ? null : item.segment.source?.fileId ?? null;
        const sec = item.segment.type === "video" ? item.segment.source.inSec : 0;
        let outline = "divider";
        if (item.problem) outline = "warning.main";
        if (isSelected) outline = "primary.main";
        return (
          <ButtonBase
            key={item.index}
            data-index={item.index}
            aria-pressed={isSelected}
            aria-label={`Shot ${item.number}, ${shotLength(item.segment.durationSec)}${item.problem ? ", needs a fix" : ""}`}
            onClick={() => onSelect(item.index)}
            sx={{
              flexShrink: 0,
              display: "block",
              outline: "2px solid",
              outlineColor: outline,
              outlineOffset: -2,
              borderRadius: 0.5,
              overflow: "hidden",
            }}
          >
            {/* The corner label carries the number, so the neutral box needs none of its own. */}
            <ShotPicture fileId={fileId} sec={sec} aspect={TILE_ASPECT} sx={{ height: TILE_HEIGHT }}>
              <Typography component="span" sx={{ ...label, top: 2, left: 2 }}>
                {shotLength(item.segment.durationSec)}
              </Typography>
              <Typography
                component="span"
                sx={{ ...label, bottom: 2, right: 2, color: item.problem ? "warning.main" : "text.secondary" }}
              >
                {item.problem ? `!${item.number}` : item.number}
              </Typography>
            </ShotPicture>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
