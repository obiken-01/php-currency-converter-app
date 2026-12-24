import workApi, { unwrap } from "./workApi";

/**
 * Your own logs, grouped by day and merged per task. from/to are inclusive
 * "YYYY-MM-DD" days; tz decides which day a log stored in UTC belongs to.
 */
export const accomplishmentsApi = {
  range: ({ from, to }) =>
    workApi
      .get("/accomplishments", {
        params: { from, to, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
      })
      .then(unwrap),
};

export default accomplishmentsApi;
