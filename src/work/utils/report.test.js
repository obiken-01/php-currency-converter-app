import { describe, expect, it } from "vitest";
import { cutoffOf, formatCutoff, formatHours, nextCutoff, previousCutoff, reportDays, reportText } from "./report";
import { ACTIVE_PROJECT_STATUSES, PROJECT_STATUSES } from "../constants/statuses";

const NOW = new Date(2026, 11, 24, 12);
const RANGE = { from: "2026-12-16", to: "2026-12-31" };
const entry = (title, hours, descriptions = [title]) => ({ title, hours, descriptions });
const REPORT = {
  totalHours: 13.5,
  days: [
    { date: "2026-12-16", totalHours: 8, entries: [entry("Portal", 8, ["Board", "Filters"])] },
    { date: "2026-12-19", totalHours: 1.5, entries: [entry("Weekend fix", 1.5)] },
    { date: "2026-12-23", totalHours: 4, entries: [entry("Meeting", 4)] },
  ],
};

describe("cutoffs", () => {
  it("splits the month at the 15th and handles month ends", () => {
    expect(cutoffOf("2026-12-15")).toEqual({ from: "2026-12-01", to: "2026-12-15" });
    expect(cutoffOf("2027-02-20")).toEqual({ from: "2027-02-16", to: "2027-02-28" });
  });

  it("falls back to the current one", () => {
    expect(cutoffOf(null, NOW)).toEqual(RANGE);
    expect(cutoffOf("nonsense", NOW)).toEqual(RANGE);
  });

  it("steps across months and years", () => {
    expect(previousCutoff({ from: "2027-01-01", to: "2027-01-15" })).toEqual(RANGE);
    expect(nextCutoff(RANGE)).toEqual({ from: "2027-01-01", to: "2027-01-15" });
  });
});

describe("reportDays", () => {
  const days = reportDays(REPORT, RANGE, NOW);

  it("flags past weekdays without logs, not today, the future or empty weekends", () => {
    expect(days.filter((d) => d.missing).map((d) => d.date)).toEqual([
      "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22",
    ]);
  });

  it("keeps weekend work and stays in order", () => {
    const dates = days.map((d) => d.date);
    expect(dates).toContain("2026-12-19");
    expect(dates).toEqual([...dates].sort());
  });

  it("writes plain text without the missing days", () => {
    expect(reportText(days, RANGE)).toBe(
      "Accomplishments, Dec 16–31, 2026\n\n" +
      "Wed, Dec 16 (8 h)\n- Portal: Board; Filters (8 h)\n\n" +
      "Sat, Dec 19 (1.5 h)\n- Weekend fix (1.5 h)\n\n" +
      "Wed, Dec 23 (4 h)\n- Meeting (4 h)\n\n" +
      "Total: 13.5 h",
    );
  });
});

it("formats hours and cutoffs", () => {
  expect([8, 7.5, 1.25, null].map(formatHours)).toEqual(["8 h", "7.5 h", "1.25 h", "0 h"]);
  expect(formatCutoff(RANGE)).toBe("Dec 16–31, 2026");
});

it("lists active projects by names the API really sends", () => {
  const known = PROJECT_STATUSES.map((s) => s.value);
  ACTIVE_PROJECT_STATUSES.forEach((value) => expect(known).toContain(value));
});
