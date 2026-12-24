import { addDays, cutoffRange, parseDateOnly, toDateString } from "./dates";

/** The cutoff a "YYYY-MM-DD" day falls in, as date strings. Unreadable or missing: the one holding `now`. */
export function cutoffOf(day, now = new Date()) {
  const { start, end } = cutoffRange(parseDateOnly(day) ?? now);
  return { from: toDateString(start), to: toDateString(end) };
}

export const previousCutoff = ({ from }) => cutoffOf(toDateString(addDays(parseDateOnly(from), -1)));
export const nextCutoff = ({ to }) => cutoffOf(toDateString(addDays(parseDateOnly(to), 1)));

const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6;

/**
 * The cutoff's days in order: those with logs, plus every past weekday without
 * any, flagged `missing`. Today is not missing yet, and an empty weekend is
 * left out. Holidays are not known here, so they show as missing too.
 */
export function reportDays(report, { from, to }, now = new Date()) {
  const logged = new Map((report?.days ?? []).map((day) => [String(day.date).slice(0, 10), day]));
  const today = toDateString(now);
  const last = parseDateOnly(to);
  const days = [];

  for (let date = parseDateOnly(from); date <= last; date = addDays(date, 1)) {
    const key = toDateString(date);
    const day = logged.get(key);
    if (day) {
      days.push({ date: key, missing: false, totalHours: day.totalHours, entries: day.entries ?? [] });
    } else if (key < today && !isWeekend(date)) {
      days.push({ date: key, missing: true, totalHours: 0, entries: [] });
    }
  }
  return days;
}

/** 8 -> "8 h", 7.5 -> "7.5 h", 1.25 -> "1.25 h" */
export const formatHours = (hours) => `${Number((Number(hours) || 0).toFixed(2))} h`;

export const formatDay = (day) =>
  parseDateOnly(day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/** { from, to } -> "Dec 16–31, 2026" */
export function formatCutoff({ from, to }) {
  const start = parseDateOnly(from);
  const month = start.toLocaleDateString("en-US", { month: "short" });
  return `${month} ${start.getDate()}–${parseDateOnly(to).getDate()}, ${start.getFullYear()}`;
}

/** What was written on the logs, when it says more than the title already does. */
export const entryDetails = (entry) =>
  (entry.descriptions ?? []).filter((text) => text.trim() !== entry.title.trim());

/** The report as plain text for pasting. Days without logs are not in it. */
export function reportText(days, range) {
  const logged = days.filter((day) => !day.missing);
  const total = logged.reduce((sum, day) => sum + Number(day.totalHours), 0);
  const blocks = logged.map((day) =>
    [
      `${formatDay(day.date)} (${formatHours(day.totalHours)})`,
      ...day.entries.map((entry) => {
        const details = entryDetails(entry);
        return `- ${entry.title}${details.length ? `: ${details.join("; ")}` : ""} (${formatHours(entry.hours)})`;
      }),
    ].join("\n"),
  );
  return [`Accomplishments, ${formatCutoff(range)}`, ...blocks, `Total: ${formatHours(total)}`].join("\n\n");
}
