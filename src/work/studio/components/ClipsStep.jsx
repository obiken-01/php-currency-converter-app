import { Box, Checkbox, IconButton, Paper, Stack, Typography } from "@mui/material";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import StepCard from "./StepCard";
import Choice from "./Choice";
import ShotPicture from "./editor/ShotPicture";
import { formatTime } from "../slotEdits";
import { ASPECTS, LOGO, OUTROS, OUTRO_AT, OUTRO_LABELS, clipRows, joinedDuration, joinedList } from "../studioState";

function ClipRow({ file, used, onUse }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: file.fileId });
  // Only up and down: the list never moves sideways.
  const style = { transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition };
  return (
    <Paper ref={setNodeRef} style={style} variant="outlined" sx={{ p: 1, borderRadius: 1.5, position: "relative", zIndex: isDragging ? 1 : "auto" }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
        <Checkbox
          size="small"
          checked={used}
          onChange={(event) => onUse(event.target.checked)}
          slotProps={{ input: { "aria-label": `Use ${file.filename}` } }}
        />
        <ShotPicture
          fileId={file.fileId}
          sec={(file.durationSec ?? 0) / 2}
          number="video"
          dim={!used}
          sx={{ width: 72, flexShrink: 0, border: "1px solid", borderColor: "divider" }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={600} noWrap title={file.filename} color={used ? "text.primary" : "text.secondary"}>
            {file.filename}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatTime(file.durationSec)}
            {used ? "" : " · left out"}
          </Typography>
        </Box>
        <IconButton
          ref={setActivatorNodeRef}
          size="small"
          {...attributes}
          {...listeners}
          aria-label={`Move ${file.filename}`}
          sx={{ cursor: "grab", touchAction: "none", flexShrink: 0 }}
        >
          <DragIndicatorIcon fontSize="small" />
        </IconButton>
      </Stack>
    </Paper>
  );
}

/** Step 2 of "Join clips": which videos, in what order, and how they are finished. */
export default function ClipsStep({ state, actions }) {
  const { clips } = state;
  const rows = clipRows(state);
  const list = joinedList(state);
  const enabled = rows.length > 0;
  const ids = rows.map((r) => r.file.fileId);
  // The handle is the only thing that drags, so a swipe on the list still scrolls the page.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    actions.setClips("order", arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };

  return (
    <StepCard number="2" title="Clips" disabled={!enabled}>
      <Stack spacing={1.5}>
        {enabled ? (
          <>
            <Typography variant="body2" fontWeight={700}>
              {list
                ? `${formatTime(joinedDuration(list))} · ${list.timeline.length} ${list.timeline.length === 1 ? "video" : "videos"}`
                : "No video chosen."}
            </Typography>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                <Stack spacing={1}>
                  {rows.map(({ file, used }) => (
                    <ClipRow key={file.fileId} file={file} used={used} onUse={(on) => actions.includeClip(file.fileId, on)} />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
            {rows.length > 1 && (
              <Typography variant="caption" color="text.secondary">
                Drag to change the order. Untick a video to leave it out.
              </Typography>
            )}
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Upload at least one video first.
          </Typography>
        )}
        <Choice
          label="Aspect"
          value={clips.aspect ?? list?.project.aspect ?? null}
          values={ASPECTS}
          disabled={!enabled}
          onChange={(v) => actions.setClips("aspect", v)}
        />
        <Typography variant="caption" color="text.secondary">
          Follows the first video until you pick one. Videos of another shape get black bars, nothing is cut off.
        </Typography>
        <Choice
          label="Sound"
          value={clips.sound}
          values={[true, false]}
          format={(v) => (v ? "keep" : "mute")}
          disabled={!enabled}
          onChange={(v) => actions.setClips("sound", v)}
        />
        <Choice
          label="Logo"
          value={clips.logo}
          values={LOGO}
          format={(v) => (v ? "on" : "off")}
          disabled={!enabled}
          onChange={(v) => actions.setClips("logo", v)}
        />
        <Choice
          label="Outro"
          value={clips.outro}
          values={OUTROS}
          format={(v) => OUTRO_LABELS[v]}
          disabled={!enabled}
          onChange={(v) => actions.setClips("outro", v)}
        />
        {clips.outro !== "off" && (
          <>
            <Choice
              label="Plays"
              value={clips.outroAt}
              values={OUTRO_AT}
              format={(v) => (v === "after" ? "after the video" : "over the end")}
              disabled={!enabled}
              onChange={(v) => actions.setClips("outroAt", v)}
            />
            <Typography variant="caption" color="text.secondary">
              {clips.outroAt === "after"
                ? "Your video plays to the end, then its last frame freezes behind the outro. Adds 6 silent seconds."
                : "Covers the last 6 seconds of the finished video. The length and the sound stay the same."}
            </Typography>
          </>
        )}
      </Stack>
    </StepCard>
  );
}
