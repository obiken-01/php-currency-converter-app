import { Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";

/** A labelled row of buttons, one of which is chosen. */
export default function Choice({ label, value, values, onChange, disabled, format }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.5, sm: 2 }} alignItems={{ sm: "center" }}>
      <Typography variant="caption" color="text.secondary" sx={{ width: { sm: 72 }, flexShrink: 0, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(_, next) => {
          if (next !== null) onChange(next);
        }}
        sx={{ flexWrap: "wrap" }}
      >
        {values.map((v) => (
          <ToggleButton key={String(v)} value={v} sx={{ px: 1.5 }}>
            {format ? format(v) : String(v)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}
