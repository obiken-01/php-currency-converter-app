import { useQuery } from "@tanstack/react-query";
import accomplishmentsApi from "../api/accomplishmentsApi";
import { qk } from "../constants/queryKeys";

/** Always refetched on open: a log added a moment ago has to be in the report. */
export function useAccomplishments(range) {
  return useQuery({
    queryKey: qk.accomplishments(range),
    queryFn: () => accomplishmentsApi.range(range),
    staleTime: 0,
  });
}
