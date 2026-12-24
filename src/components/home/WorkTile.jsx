import { Box, Button, Stack, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import { getAccessToken } from "../../work/api/workApi";
import { useDashboard } from "../../work/hooks/useDashboard";
import HomeTile from "./HomeTile";

const MAX_TASKS = 3;
const hours = (value) => `${value.toFixed(2).replace(/\.?0+$/, "")} h`;

function Figure({ value, label }) {
  return (
    <Box>
      <Typography fontWeight={700} sx={{ fontSize: "1.5rem", lineHeight: 1.2 }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
    </Box>
  );
}

function SignIn() {
  return (
    <>
      <Typography variant="body2" color="text.secondary">Sign in to see your hours and tasks here.</Typography>
      <Button component={Link} to="/work/login" variant="outlined" sx={{ alignSelf: "flex-start" }}>Sign in</Button>
    </>
  );
}

function Summary() {
  const { isPending, isError, hoursToday, hoursCutoff, cutoffLabel, byStatus } = useDashboard();
  // The server may have just ended the session.
  if (isError && !getAccessToken()) return <SignIn />;
  if (isError) return <Typography variant="body2" color="text.secondary">Can&apos;t load your work right now.</Typography>;
  if (isPending) return <Typography variant="body2" color="text.secondary">loading…</Typography>;

  const tasks = byStatus.InProgress;
  return (
    <>
      <Stack direction="row" spacing={3}>
        <Figure value={hours(hoursCutoff)} label={`this cutoff, ${cutoffLabel}`} />
        <Figure value={hours(hoursToday)} label="today" />
      </Stack>
      <Box>
        <Typography variant="caption" color="text.secondary">
          {tasks.length ? `In progress (${tasks.length})` : "Nothing in progress"}
        </Typography>
        {tasks.slice(0, MAX_TASKS).map((t) => (
          <Typography key={t.publicId} variant="body2" noWrap sx={{ py: 1, borderTop: "1px dashed", borderColor: "divider" }}>
            {t.title}
          </Typography>
        ))}
      </Box>
      <Button component={Link} to="/work/logs" variant="contained" fullWidth sx={{ mt: "auto !important", minHeight: 44 }}>
        Log time
      </Button>
    </>
  );
}

export default function WorkTile() {
  return (
    <HomeTile title="Work" to="/work">
      {getAccessToken() ? <Summary /> : <SignIn />}
    </HomeTile>
  );
}
