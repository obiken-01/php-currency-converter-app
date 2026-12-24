import { useState } from "react";
import { Autocomplete, Box, CircularProgress, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import tasksApi from "../../api/tasksApi";
import { qk } from "../../constants/queryKeys";
import { sortForPicker } from "../../utils/workItem";
import StatusChip from "../common/StatusChip";

// Search pages stay small; the default list is wider because the API ignores
// the `statuses` filter, and 20 recent tasks could be mostly Done ones.
const SEARCH_PAGE_SIZE = 20;
const DEFAULT_PAGE_SIZE = 200;

/**
 * Searchable picker for the item a time log belongs to.
 *
 * In Progress and To Do tasks are listed first — the ones you are most likely
 * logging time against — with everything else below them.
 *
 * @param {object|null} value     the selected item, or null
 * @param {function}    onChange  (item|null) => void
 * @param {string}      [label]
 */
export default function WorkItemPicker({ value, onChange, label = "Task", size = "small", sx }) {
  const [input, setInput] = useState("");
  const search = input.trim();

  const params = {
    page: 1,
    pageSize: search ? SEARCH_PAGE_SIZE : DEFAULT_PAGE_SIZE,
    sortBy: "updatedAt",
    sortDir: "desc",
    ...(search ? { search } : {}),
  };

  const { data, isFetching } = useQuery({
    queryKey: qk.tasks(params),
    queryFn: () => tasksApi.query(params),
    staleTime: 30_000,
  });

  const options = sortForPicker(data?.items);

  return (
    <Autocomplete
      value={value ?? null}
      onChange={(_, next) => onChange(next)}
      inputValue={input}
      onInputChange={(_, next, reason) => {
        // Selecting an option would otherwise overwrite the search term.
        if (reason !== "reset") setInput(next);
      }}
      options={options}
      getOptionLabel={(option) => option?.title ?? ""}
      isOptionEqualToValue={(option, selected) => option.publicId === selected?.publicId}
      filterOptions={(x) => x}
      loading={isFetching}
      size={size}
      sx={sx}
      noOptionsText={search ? "No matching tasks" : "No tasks"}
      renderOption={(props, option) => {
        const { key, ...rest } = props;
        return (
          <Box component="li" key={key} {...rest} sx={{ display: "flex", gap: 1 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap>{option.title}</Typography>
              {option.projectName && (
                <Typography variant="caption" color="text.secondary" noWrap>
                  {option.projectName}
                </Typography>
              )}
            </Box>
            <StatusChip status={option.status} />
          </Box>
        );
      }}
      renderInput={(params_) => (
        <TextField
          {...params_}
          label={label}
          placeholder="Link this log to a task"
          InputProps={{
            ...params_.InputProps,
            endAdornment: (
              <>
                {isFetching ? <CircularProgress size={16} /> : null}
                {params_.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}
