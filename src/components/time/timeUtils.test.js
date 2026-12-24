import { describe, expect, it } from "vitest";
import timezones from "../../config/timezones.config.json";
import { convertTime, formatTime, utcOffsetHours } from "./timeUtils";

const DEC = new Date("2026-12-24T12:00:30Z");
const JUL = new Date("2026-07-24T12:00:30Z");

describe("utcOffsetHours", () => {
  it.each([
    ["Australia/Sydney", 11, 10],
    ["Europe/London", 0, 1],
    ["America/New_York", -5, -4],
    ["America/Los_Angeles", -8, -7],
    ["Pacific/Honolulu", -10, -10],
    ["Asia/Kolkata", 5.5, 5.5],
    ["Asia/Manila", 8, 8],
  ])("follows daylight saving in %s", (zone, december, july) => {
    expect(utcOffsetHours(zone, DEC)).toBe(december);
    expect(utcOffsetHours(zone, JUL)).toBe(july);
  });

  it("works for every zone on the page", () => {
    timezones.timezones.forEach((tz) => expect(utcOffsetHours(tz.timeZone, DEC)).not.toBeNaN());
  });
});

it("shows 23:00 in Sydney at 20:00 in Manila in December", () => {
  expect(formatTime(convertTime(20 * 60, 8, utcOffsetHours("Australia/Sydney", DEC)))).toBe("23:00");
});
