import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import FilterListIcon from "@mui/icons-material/FilterList";
import SaveIcon from "@mui/icons-material/Save";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import timeLogsApi from "../api/timeLogsApi";
import { parseDateOnly, toDateString, toLocalDateTimeString } from "../utils/dates";
import { downloadBlob } from "../utils/download";
import { qk } from "../constants/queryKeys";
import WorkItemPicker from "../components/tasks/WorkItemPicker";
import { useWorkItem } from "../hooks/useWorkItems";
import { linkedItemOf, linkedItemTitle } from "../utils/workItem";

const DEFAULT_FORM = {
  taskDescription: "",
  duration: "",
  loggedAt: toLocalDateTimeString(),
};

/** The given "YYYY-MM-DD" day at the current time of day, or now. */
const loggedAtFor = (day) => {
  const now = toLocalDateTimeString();
  const date = toDateString(parseDateOnly(day));
  return date ? `${date}${now.slice(10)}` : now;
};

const DEFAULT_FILTERS = {
  from: "",
  to: "",
  search: "",
  sortBy: "loggedAt",
  sortDir: "desc",
  page: 1,
  pageSize: 20,
};

export default function TimeLogPage() {
  const [logs,          setLogs]          = useState([]);
  const [totalCount,    setTotalCount]    = useState(0);
  const [totalPages,    setTotalPages]    = useState(1);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState(null);

  const [searchParams, setSearchParams] = useSearchParams();

  // Log form. ?date= is the day "Add log" on the cutoff report was pressed for.
  const [form,          setForm]          = useState(() => ({
    ...DEFAULT_FORM,
    loggedAt: loggedAtFor(searchParams.get("date")),
  }));
  const [submitting,    setSubmitting]    = useState(false);
  const [formError,     setFormError]     = useState(null);
  const [formWorkItem,  setFormWorkItem]  = useState(null);

  // Edit
  const [editingId,     setEditingId]     = useState(null);
  const [editForm,      setEditForm]      = useState({});
  const [editWorkItem,  setEditWorkItem]  = useState(null);

  // Filters
  const [filters,       setFilters]       = useState(DEFAULT_FILTERS);
  const [activeFilters, setActiveFilters] = useState(DEFAULT_FILTERS);
  const [exporting,     setExporting]     = useState(false);

  // ?workItemId= both scopes the list to one task and prefills the create
  // form, so the "Log time" button on a card lands somewhere useful.
  const workItemId = searchParams.get("workItemId") ?? "";
  const { data: scopedItem } = useWorkItem(workItemId || null);

  const qc = useQueryClient();

  // ── Fetch logs ─────────────────────────────────────────────────
  const fetchLogs = async (f = activeFilters, itemId = workItemId) => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page:     f.page,
        pageSize: f.pageSize,
        sortBy:   f.sortBy,
        sortDir:  f.sortDir,
        ...(f.from   && { from:   f.from }),
        ...(f.to     && { to:     f.to }),
        ...(f.search && { search: f.search }),
        ...(itemId   && { workItemId: itemId }),
      };
      const data = await timeLogsApi.query(params);
      setLogs(data.items ?? []);
      setTotalCount(data.totalCount ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch {
      setError("Failed to load time logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(activeFilters, workItemId); }, [workItemId]);

  // Keep the picker in step with the URL scope.
  const pickedWorkItem = formWorkItem ?? scopedItem ?? null;

  const clearWorkItemScope = () => {
    const params = new URLSearchParams(searchParams);
    params.delete("workItemId");
    setSearchParams(params, { replace: true });
    setFormWorkItem(null);
  };

  /** Totals in TaskDetailModal are derived from these logs. */
  const invalidateLinkedTask = (itemId) => {
    if (itemId) qc.invalidateQueries({ queryKey: qk.taskLogs(itemId) });
    qc.invalidateQueries({ queryKey: qk.dashboard() });
  };

  // ── Create log ─────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!form.taskDescription.trim()) {
      setFormError("Task description is required.");
      return;
    }
    if (!form.duration || isNaN(form.duration) || Number(form.duration) <= 0) {
      setFormError("Duration must be a positive number.");
      return;
    }

    setSubmitting(true);
    try {
      await timeLogsApi.create({
        taskDescription: form.taskDescription,
        duration:        Number(form.duration),
        loggedAt:        new Date(form.loggedAt).toISOString(),
        workItemId:      pickedWorkItem?.publicId ?? null,
      });
      setForm({
        ...DEFAULT_FORM,
        loggedAt: toLocalDateTimeString(),
      });
      invalidateLinkedTask(pickedWorkItem?.publicId);
      fetchLogs();
    } catch (err) {
      setFormError(err.response?.data?.message ?? "Failed to create log.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete log ─────────────────────────────────────────────────
  const handleDelete = async (log) => {
    if (!window.confirm("Delete this time log?")) return;
    try {
      await timeLogsApi.remove(log.id);
      invalidateLinkedTask(log.workItemId);
      fetchLogs();
    } catch {
      setError("Failed to delete log.");
    }
  };

  // ── Edit log ───────────────────────────────────────────────────
  const startEdit = (log) => {
    setEditingId(log.id);
    setEditWorkItem(linkedItemOf(log));
    setEditForm({
      taskDescription: log.taskDescription,
      duration:        log.duration,
      loggedAt:        toLocalDateTimeString(log.loggedAt),
    });
  };

  const handleEditSave = async (id) => {
    try {
      await timeLogsApi.update(id, {
        taskDescription: editForm.taskDescription,
        duration:        Number(editForm.duration),
        loggedAt:        new Date(editForm.loggedAt).toISOString(),
        workItemId:      editWorkItem?.publicId ?? null,
      });
      setEditingId(null);
      // The task it left needs its totals refreshed as much as the one it joined.
      invalidateLinkedTask(logs.find((l) => l.id === id)?.workItemId);
      invalidateLinkedTask(editWorkItem?.publicId);
      fetchLogs();
    } catch {
      setError("Failed to update log.");
    }
  };

  // ── Apply filters ──────────────────────────────────────────────
  const handleApplyFilters = () => {
    const updated = { ...filters, page: 1 };
    setActiveFilters(updated);
    fetchLogs(updated);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setActiveFilters(DEFAULT_FILTERS);
    fetchLogs(DEFAULT_FILTERS);
  };

  const handlePageChange = (_, page) => {
    const updated = { ...activeFilters, page };
    setActiveFilters(updated);
    fetchLogs(updated);
  };

  // ── Export CSV ─────────────────────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {
        sortBy:  activeFilters.sortBy,
        sortDir: activeFilters.sortDir,
        ...(activeFilters.from   && { from:   activeFilters.from }),
        ...(activeFilters.to     && { to:     activeFilters.to }),
        ...(activeFilters.search && { search: activeFilters.search }),
        ...(workItemId && { workItemId }),
      };
      const blob = await timeLogsApi.exportCsv(params);
      const from = activeFilters.from || "all";
      const to   = activeFilters.to   || "all";
      downloadBlob(blob, `timelogs-${from}-${to}.csv`);
    } catch {
      setError("Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────
  return (
    <Stack spacing={3}>

      {/* ── Log Form ── */}
      <Card elevation={0} variant="outlined">
        <CardContent sx={{ p: 3 }}>
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>
            Log a Task
          </Typography>

          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}
                   onClose={() => setFormError(null)}>
              {formError}
            </Alert>
          )}

          {/* Linking the log to a work item is what makes the accomplishment
              report generatable. Optional -- an unlinked log still saves. */}
          <Box sx={{ mb: 2 }}>
            <WorkItemPicker
              value={pickedWorkItem}
              onChange={(item) => {
                setFormWorkItem(item);
                // Clearing the picker should not leave the list scoped.
                if (!item && workItemId) clearWorkItemScope();
              }}
              label="Task (optional)"
              sx={{ maxWidth: 480 }}
            />
          </Box>

          <Stack
            component="form"
            onSubmit={handleSubmit}
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            alignItems={{ md: "flex-end" }}
          >
            <TextField
                label="Task Description *"
                value={form.taskDescription}
                onChange={e => setForm({ ...form, taskDescription: e.target.value })}
                placeholder="e.g. Daily standup"
                size="small"
                multiline
                minRows={1}
                maxRows={4}
                sx={{ flex: 3, minWidth: 220 }}
                required
                />
            <TextField
              label="Duration (hrs) *"
              type="number"
              value={form.duration}
              onChange={e => setForm({ ...form, duration: e.target.value })}
              placeholder="e.g. 1.5"
              size="small"
              inputProps={{ step: "0.5", min: "0.5" }}
              sx={{ flex: 1, minWidth: 130 }}
              required
            />
            <TextField
              label="Logged At *"
              type="datetime-local"
              value={form.loggedAt}
              onChange={e => setForm({ ...form, loggedAt: e.target.value })}
              size="small"
              sx={{ flex: 2, minWidth: 200 }}
              InputLabelProps={{ shrink: true }}
              required
            />
            <Button
              type="submit"
              variant="contained"
              disabled={submitting}
              startIcon={submitting
                ? <CircularProgress size={16} color="inherit" />
                : <AddIcon />}
              sx={{ flexShrink: 0, width: { xs: "100%", md: "auto" } }}
            >
              {submitting ? "Saving..." : "Add Log"}
            </Button>
          </Stack>
        </CardContent>
      </Card>

      {/* ── Filters ── */}
      <Card elevation={0} variant="outlined">
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
            <FilterListIcon fontSize="small" color="action" />
            <Typography variant="subtitle1" fontWeight={600}>
              Filter Logs
            </Typography>
            {totalCount > 0 && (
              <Typography variant="body2" color="text.secondary">
                — {totalCount} result{totalCount !== 1 ? "s" : ""}
              </Typography>
            )}
          </Stack>

          {workItemId && (
            <Box sx={{ mb: 2 }}>
              <Chip
                label={`Only logs for: ${scopedItem?.title ?? "selected task"}`}
                onDelete={clearWorkItemScope}
                color="primary"
                variant="outlined"
                size="small"
              />
            </Box>
          )}

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ sm: "flex-end" }}
            flexWrap="wrap"
            useFlexGap
            sx={{ minWidth: 0 }}
          >
            <TextField
              label="From"
              type="date"
              value={filters.from}
              onChange={e => setFilters({ ...filters, from: e.target.value })}
              size="small"
              InputLabelProps={{ shrink: true }}
              sx={{ flex: { sm: 1 }, minWidth: { sm: 140 }, width: { xs: "100%", sm: "auto" } }}
            />
            <TextField
              label="To"
              type="date"
              value={filters.to}
              onChange={e => setFilters({ ...filters, to: e.target.value })}
              size="small"
              InputLabelProps={{ shrink: true }}
              sx={{ flex: { sm: 1 }, minWidth: { sm: 140 }, width: { xs: "100%", sm: "auto" } }}
            />
            <TextField
              label="Search description"
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
              placeholder="e.g. standup"
              size="small"
              sx={{ flex: { sm: 2 }, minWidth: { sm: 180 }, width: { xs: "100%", sm: "auto" } }}
            />
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              flexWrap="wrap"
              sx={{ minWidth: 0, maxWidth: "100%" }}
            >
              <Button variant="contained" onClick={handleApplyFilters}>
                Apply
              </Button>
              <Button variant="outlined" onClick={handleResetFilters}>
                Reset
              </Button>
              <Button
                variant="outlined"
                startIcon={exporting
                  ? <CircularProgress size={16} color="inherit" />
                  : <FileDownloadIcon />}
                onClick={handleExport}
                disabled={exporting || totalCount === 0}
              >
                {exporting ? "Exporting..." : "Export CSV"}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* ── Logs Table ── */}
      <Card elevation={0} variant="outlined">
        <CardContent sx={{ p: 0 }}>

          {error && (
            <Alert severity="error" sx={{ m: 2 }}
                   onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", p: 6 }}>
              <CircularProgress />
            </Box>
          ) : logs.length === 0 ? (
            <Box sx={{ textAlign: "center", p: 6 }}>
              <Typography color="text.secondary">
                No time logs found.
              </Typography>
            </Box>
          ) : (
            <>
              <TableContainer sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Logged At</TableCell>
                      <TableCell>Task Description</TableCell>
                      <TableCell>Linked Task</TableCell>
                      <TableCell align="right">Duration (hrs)</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id} hover>
                        {editingId === log.id ? (
                          <>
                            <TableCell>
                              <TextField
                                type="datetime-local"
                                value={editForm.loggedAt}
                                onChange={e => setEditForm({
                                  ...editForm, loggedAt: e.target.value
                                })}
                                size="small"
                                InputLabelProps={{ shrink: true }}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                value={editForm.taskDescription}
                                onChange={e => setEditForm({
                                  ...editForm,
                                  taskDescription: e.target.value
                                })}
                                size="small"
                                fullWidth
                              />
                            </TableCell>
                            <TableCell>
                              <WorkItemPicker
                                value={editWorkItem}
                                onChange={setEditWorkItem}
                                label=""
                                sx={{ minWidth: 200 }}
                              />
                            </TableCell>
                            <TableCell align="right">
                              <TextField
                                type="number"
                                value={editForm.duration}
                                onChange={e => setEditForm({
                                  ...editForm, duration: e.target.value
                                })}
                                size="small"
                                inputProps={{ step: "0.5", min: "0.5" }}
                                sx={{ width: 90 }}
                              />
                            </TableCell>
                            <TableCell align="right">
                              <Stack direction="row"
                                     justifyContent="flex-end"
                                     spacing={0.5}>
                                <Tooltip title="Save">
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() => handleEditSave(log.id)}
                                  >
                                    <SaveIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Cancel">
                                  <IconButton
                                    size="small"
                                    onClick={() => setEditingId(null)}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </Stack>
                            </TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell>
                              <Typography variant="body2" noWrap>
                                {new Date(log.loggedAt).toLocaleString(
                                  "en-US", {
                                    month:  "short",
                                    day:    "numeric",
                                    year:   "numeric",
                                    hour:   "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">
                                {log.taskDescription}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              {log.workItemId ? (
                                <Chip
                                  label={linkedItemTitle(log)}
                                  size="small"
                                  variant="outlined"
                                  sx={{ maxWidth: 220 }}
                                />
                              ) : (
                                <Typography variant="caption" color="text.disabled">
                                  —
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {Number(log.duration).toFixed(2).replace(/\.00$/, '')}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Stack direction="row"
                                     justifyContent="flex-end"
                                     spacing={0.5}>
                                <Tooltip title="Edit">
                                  <IconButton
                                    size="small"
                                    onClick={() => startEdit(log)}
                                  >
                                    <EditIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Delete">
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDelete(log)}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </Stack>
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {totalPages > 1 && (
                <>
                  <Divider />
                  <Box sx={{ display: "flex", justifyContent: "center",
                             p: 2 }}>
                    <Pagination
                      count={totalPages}
                      page={activeFilters.page}
                      onChange={handlePageChange}
                      color="primary"
                      size="small"
                    />
                  </Box>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

    </Stack>
  );
}