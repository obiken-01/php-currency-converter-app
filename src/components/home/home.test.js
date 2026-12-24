import { describe, expect, it } from "vitest";
import { clockIn, nextFlyingDay, pickRows } from "./home";

const pad = (n) => String(n).padStart(2, "0");
const DAYS = ["2026-12-24", "2026-12-25"];
const time = DAYS.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${pad(h)}:00`));
const fill = (value) => time.map(() => value);
const forecast = (gust = 12) => ({
  utc_offset_seconds: 28800,
  hourly: {
    time, temperature_2m: fill(27), precipitation_probability: fill(5), precipitation: fill(0),
    weather_code: fill(1), wind_speed_10m: fill(5), wind_speed_80m: fill(8), wind_gusts_10m: fill(gust),
  },
  daily: { sunrise: DAYS.map((d) => `${d}T06:15`), sunset: DAYS.map((d) => `${d}T17:35`) },
});
/** A moment on the forecast's own clock. */
const at = (day, hour) => Date.UTC(2026, 11, day, hour - 8, 30);

describe("nextFlyingDay", () => {
  it("covers the daylight left today and the dark hour after it", () => {
    const next = nextFlyingDay(forecast(), 30, at(24, 14));
    expect(next).toMatchObject({ day: "2026-12-24", isToday: true, best: { start: "2026-12-24T14:00", end: "2026-12-24T17:00" } });
    expect(next.hours.map((h) => h.time.slice(11, 13))).toEqual(["14", "15", "16", "17"]);
  });
  it("moves to tomorrow after dark, and still reads the sky now", () => {
    const next = nextFlyingDay(forecast(), 30, at(24, 20));
    expect(next).toMatchObject({ day: "2026-12-25", isToday: false, current: { time: "2026-12-24T20:00" } });
    expect(next.hours[0].time).toBe("2026-12-25T06:00");
  });
  it("has no best time on a windy day", () => expect(nextFlyingDay(forecast(50), 30, at(24, 8)).best).toBeNull());
  it("is null once the forecast is over", () => expect(nextFlyingDay(forecast(), 30, at(26, 8))).toBeNull());
});

describe("pickRows", () => {
  it("puts open rows first and stops at five", () => {
    const rows = [true, false, true, false, false, false].map((done, id) => ({ id, done }));
    expect(pickRows(rows)).toEqual([1, 3, 4, 5, 0]);
  });
});

describe("clockIn", () => {
  it("names the day only when it differs from here", () => {
    const now = new Date(2026, 11, 24, 12, 0).getTime();
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(clockIn(here, now).day).toBe("");
    // 24 hours apart, so never on the same date at once.
    const days = ["Pacific/Kiritimati", "Pacific/Honolulu"].map((z) => clockIn(z, now).day);
    expect(days.some(Boolean)).toBe(true);
  });
  it("tells the time there", () =>
    expect(clockIn("Asia/Tokyo", Date.UTC(2026, 11, 23, 22, 41)).time).toMatch(/^7:41\sAM$/));
});
