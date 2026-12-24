import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Grid,
  IconButton,
  Paper,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import timeLogsApi from "../api/timeLogsApi";
import { useToast } from "../context/toastContext";
import { useAccomplishments } from "../hooks/useAccomplishments";
import { today } from "../utils/dates";
import { downloadBlob } from "../utils/download";
import {
  cutoffOf,
  entryDetails,
  formatCutoff,
  formatDay,
  formatHours,
  nextCutoff,
  previousCutoff,
  reportDays,
  reportText,
} from "../utils/report";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Stat({ value, label, warn = false }) {
  return (
    <Paper
      variant="outlined"
      sx={{ p: 2, height: "100%", borderRadius: 1.5, ...(warn && { borderColor: "warning.main" }) }}
    >
      <Typography variant="h6" fontWeight={700} lineHeight={1.2} color={warn ? "warning.main" : "text.primary"}>
        {value}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
    </Paper>
  );
}

function DayCard({ day, onAddLog }) {
  if (day.missing) {
    return (
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 1.5, borderColor: "warning.main" }}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Typography variant="body2" fontWeight={700} color="warning.main">
            {formatDay(day.date)}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
            No logs
          </Typography>
          <Button size="small" variant="outlined" onClick={() => onAddLog(day.date)}>
            Add log
          </Button>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="body2" fontWeight={700}>
          {formatDay(day.date)}
        </Typography>
        <Typography variant="body2" fontWeight={700}>
          {formatHours(day.totalHours)}
        </Typography>
      </Stack>
      <Stack spacing={1}>
        {day.entries.map((entry, i) => {
          const details = entryDetails(entry);
          return (
            <Stack key={entry.workItemPublicId ?? i} direction="row" justifyContent="space-between" spacing={2}>
              <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <Typography variant="body2">{entry.title}</Typography>
                {(entry.projectName || details.length > 0) && (
                  <Typography variant="caption" color="text.secondary">
                    {[entry.projectName, ...details].filter(Boolean).join(" · ")}
                  </Typography>
                )}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
                {formatHours(entry.hours)}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}

/** One DTR cutoff, day by day, with the weekdays that still have no logs. */
export default function ReportPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);

  // In the URL, so coming back from "Add log" lands on the same cutoff.
  const range = cutoffOf(searchParams.get("cutoff"));
  const isCurrent = range.to >= today();
  const { data, isPending, isError } = useAccomplishments(range);

  const days = data ? reportDays(data, range) : [];
  const missing = days.filter((day) => day.missing).length;
  const logged = days.length - missing;

  const show = (next) => setSearchParams({ cutoff: next.from }, { replace: true });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportText(days, range));
      toast.success("Report copied.");
    } catch {
      toast.error("Could not copy the report.");
    }
  };

  const download = async () => {
    setExporting(true);
    try {
      const blob = await timeLogsApi.exportCsv({ ...range, sortBy: "loggedAt", sortDir: "asc" });
      downloadBlob(blob, `timelogs-${range.from}-${range.to}.csv`);
    } catch {
      toast.error("Could not download the CSV.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="overline" color="primary.main" fontWeight={700} sx={{ letterSpacing: "0.08em" }}>
          Cutoff report
        </Typography>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Tooltip title="Previous cutoff">
            <IconButton size="small" aria-label="Previous cutoff" onClick={() => show(previousCutoff(range))}>
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <Typography variant="body2" fontWeight={700} sx={{ minWidth: 150, textAlign: "center" }}>
            {formatCutoff(range)}
          </Typography>
          <IconButton
            size="small"
            aria-label="Next cutoff"
            disabled={isCurrent}
            onClick={() => show(nextCutoff(range))}
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      </Stack>

      {isError && <Alert severity="error">Could not load the report.</Alert>}
      {isPending && <Skeleton variant="rounded" height={240} />}

      {data && (
        <>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Stat value={formatHours(data.totalHours)} label={isCurrent ? "logged so far" : "logged"} />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <Stat value={plural(logged, "day")} label="with logs" />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <Stat value={plural(missing, "weekday")} label="without logs" warn={missing > 0} />
            </Grid>
          </Grid>

          <Stack direction="row" flexWrap="wrap" gap={1.5}>
            <Button variant="contained" onClick={copy} disabled={logged === 0}>
              Copy report
            </Button>
            <Button variant="outlined" onClick={download} disabled={logged === 0 || exporting}>
              {exporting ? "Downloading" : "Download CSV"}
            </Button>
          </Stack>

          {days.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
              No logs in this cutoff yet.
            </Typography>
          )}
          {days.map((day) => (
            <DayCard key={day.date} day={day} onAddLog={(date) => navigate(`/work/logs?date=${date}`)} />
          ))}
        </>
      )}
    </Stack>
  );
}
