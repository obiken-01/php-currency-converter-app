import { bestWindow, localNow, toHours } from "../weather/forecast";
import { toDateString } from "../../work/utils/dates";

/** The most rows a list on the home page shows. */
const MAX_ROWS = 5;

/** Ids of the rows to show, open ones first. Picked once, so a ticked row stays where it is. */
export const pickRows = (rows) =>
  [...rows].sort((a, b) => a.done - b.done).slice(0, MAX_ROWS).map((r) => r.id);

/**
 * The next day with daylight left at the forecast's place: its hours from just
 * before sunrise to just after sunset, and the best time to fly in them.
 * Null when the saved forecast is over.
 */
export function nextFlyingDay(data, maxGust, now) {
  const clock = localNow(data.utc_offset_seconds, now);
  const left = toHours(data).filter((h) => h.end > clock);
  const day = left.find((h) => h.daylight)?.time.slice(0, 10);
  if (!day) return null;
  const hours = left.filter((h, i) =>
    h.time.startsWith(day) && (h.daylight || left[i - 1]?.daylight || left[i + 1]?.daylight));
  return { day, isToday: day === clock.slice(0, 10), current: left[0], hours, best: bestWindow(hours, maxGust) };
}

/** The clock in a time zone, with the weekday only when it isn't the same day as here. */
export function clockIn(timeZone, now) {
  const date = new Date(now);
  const read = (options) => new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(date);
  const there = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  return {
    time: read({ hour: "numeric", minute: "2-digit" }),
    day: there === toDateString(date) ? "" : read({ weekday: "short" }),
  };
}
