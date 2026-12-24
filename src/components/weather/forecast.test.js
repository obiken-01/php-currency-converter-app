import { afterEach, describe, expect, it, vi } from "vitest";
import { MY_LOCATION, PINNED_PLACE, addressName, bestWindow, fetchForecast, formatHour, localNow, skyText, toHours, verdict, withName } from "./forecast";

const calm = { code: 1, rainChance: 5, rain: 0, gust: 12, daylight: true };
const at = (h, change) => ({ ...calm, time: `2026-12-24T${h}:00`, end: `2026-12-24T${String(+h + 1).padStart(2, "0")}:00`, ...change });

afterEach(() => vi.unstubAllGlobals());

describe("toHours", () => {
  const hours = toHours({
    hourly: {
      time: ["2026-12-24T05:00", "2026-12-24T06:00", "2026-12-24T07:00", "2026-12-24T08:00"],
      temperature_2m: [24, 25, 26, 27],
      precipitation_probability: [90, 10, 20, null],
      precipitation: [3, 0, 0.5, null],
      weather_code: [1, 2, 61, 3],
      wind_speed_10m: [5, 6, 7, 8],
      wind_speed_80m: [9, 10, 40, null],
      wind_gusts_10m: [50, 15, 20, null],
    },
    daily: { sunrise: ["2026-12-24T06:00"], sunset: ["2026-12-24T17:40"] },
  });

  it("takes gusts and rain for the hour ahead, not the hour before", () => {
    expect(hours).toHaveLength(3);
    expect(hours[0]).toMatchObject({ temperature: 24, wind: 5, rainChance: 10, rain: 0, gust: 15 });
  });
  it("counts stronger wind higher up", () => expect(hours[1].gust).toBe(40));
  it("knows daylight", () => expect(hours.map((h) => h.daylight)).toEqual([false, true, true]));
  it("copes with gaps in the data", () => {
    expect(hours[2]).toMatchObject({ rainChance: 0, rain: 0, gust: 40 });
  });
});

describe("verdict", () => {
  it.each([
    [{}, "fly"], [{ gust: 30 }, "fly"], [{ gust: 31 }, "wind"], [{ rainChance: 40 }, "rain"], [{ rain: 0.2 }, "rain"],
    [{ code: 95 }, "storm"], [{ code: 45 }, "fog"], [{ daylight: false }, "dark"], [{ gust: -Infinity }, "unknown"],
  ])("%o is %s", (change, id) => expect(verdict({ ...calm, ...change }, 30).id).toBe(id));
});

describe("bestWindow", () => {
  it("is the run around the calmest hour", () => {
    const hours = [at("06", { gust: 14 }), at("07", { gust: 9 }), at("08", { gust: 35 }), at("09"), at("10"), at("11")];
    expect(bestWindow(hours, 30)).toMatchObject({ start: "2026-12-24T06:00", end: "2026-12-24T08:00", calmest: { gust: 9 } });
  });
  it("is null when nothing is good", () => {
    expect(bestWindow([at("06", { code: 95 })], 30)).toBeNull();
    expect(bestWindow([], 30)).toBeNull();
  });
});

describe("the name of a location", () => {
  const here = { name: MY_LOCATION, latitude: 14.598765, longitude: 120.981234 };
  const answer = (body, ok = true) => {
    const fetch = vi.fn(async () => ({ ok, json: async () => body }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("reads a town and its province", () => {
    expect(addressName({ town: "Calapan", state: "Oriental Mindoro", country: "Philippines" })).toBe("Calapan, Oriental Mindoro");
    expect(addressName({ city: "Manila", region: "Metro Manila" })).toBe("Manila, Metro Manila");
    expect(addressName({ city: "Singapore", country: "Singapore" })).toBe("Singapore");
    expect(addressName({ country: "Philippines" })).toBeNull();
    expect(addressName(undefined)).toBeNull();
  });
  it("adds the name, sending only a rough position", async () => {
    const fetch = answer({ address: { city: "Manila", region: "Metro Manila" } });
    expect(await withName(here)).toEqual({ ...here, name: "Manila, Metro Manila", from: MY_LOCATION });
    expect(fetch.mock.calls[0][0]).toContain("lat=14.60&lon=120.98&");
  });
  it("names a pinned place too", async () => {
    answer({ address: { town: "Calapan", state: "Oriental Mindoro" } });
    expect(await withName({ ...here, name: PINNED_PLACE })).toMatchObject({ name: "Calapan, Oriental Mindoro", from: PINNED_PLACE });
  });
  it("keeps the place when there is no name to be had", async () => {
    answer({ error: "Unable to geocode" });
    expect(await withName(here)).toBe(here);
    answer({}, false);
    expect(await withName(here)).toBe(here);
  });
  it("asks nothing for a town that was searched", async () => {
    const fetch = answer({});
    const town = { ...here, name: "Manila" };
    expect(await withName(town)).toBe(town);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("helpers", () => {
  it("formats hours", () => {
    expect(["T00:00", "T06:20", "T12:00", "T23:00"].map((t) => formatHour(`2026-12-24${t}`))).toEqual(["12 AM", "6:20 AM", "12 PM", "11 PM"]);
  });
  it("uses the clock of the place", () =>
    expect(localNow(28800, Date.UTC(2026, 11, 24, 20, 30))).toBe("2026-12-25T04:30"));
  it("names the sky", () => expect([0, 45, 63, 81, 95, 99].map(skyText)).toEqual(["Clear", "Fog", "Rain", "Rain showers", "Thunderstorm", "Thunderstorm"]));
  it("sends only a rough position", async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetch);
    await fetchForecast({ latitude: 13.123456, longitude: 120.987654 });
    expect(fetch.mock.calls[0][0]).toContain("latitude=13.12&longitude=120.99&");
  });
});
