// ===============================
// Constants
// ===============================
export const PH_GMT_OFFSET = 8;
export const MINUTES_PER_DAY = 1440;

// ===============================
// Core Time Helpers
// ===============================

/**
 * Always returns current Philippine time in minutes (UTC+8)
 * Safe regardless of user location
 */
export function getCurrentPHMinutesUTC8() {
  const now = new Date();

  const utcMinutes =
    now.getUTCHours() * 60 + now.getUTCMinutes();

  return normalizeMinutes(utcMinutes + PH_GMT_OFFSET * 60);
}

/**
 * Hours ahead of UTC in an IANA time zone at the given moment, daylight
 * saving included: Sydney is 11 in December and 10 in July.
 */
export function utcOffsetHours(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const wallClock = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const minute = Math.floor(date.getTime() / 60_000) * 60_000;
  return (wallClock - minute) / 3_600_000;
}

/**
 * Converts PH time → target timezone
 */
export function convertTime(phMinutes, phOffset, targetOffset) {
  const diffMinutes = (targetOffset - phOffset) * 60;
  return normalizeMinutes(phMinutes + diffMinutes);
}

/**
 * Converts any minutes to HH:MM
 */
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Ensures minutes stay within 0–1439
 */
export function normalizeMinutes(minutes) {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}
