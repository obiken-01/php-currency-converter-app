import { Box, Checkbox, FormControlLabel } from "@mui/material";

/** Rows of { id, text, done } that can be ticked in place. */
export default function TickList({ rows, onToggle }) {
  return (
    <Box>
      {rows.map(({ id, text, done }) => (
        <FormControlLabel
          key={id}
          control={<Checkbox checked={done} onChange={() => onToggle(id)} sx={{ pl: 0 }} />}
          label={text}
          sx={{
            display: "flex",
            m: 0,
            minHeight: 44,
            borderBottom: "1px dashed",
            borderColor: "divider",
            "&:last-of-type": { borderBottom: "none" },
            "& .MuiFormControlLabel-label": {
              fontSize: "0.875rem",
              minWidth: 0,
              overflowWrap: "anywhere",
              ...(done && { color: "text.secondary", textDecoration: "line-through" }),
            },
          }}
        />
      ))}
    </Box>
  );
}
