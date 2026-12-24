/**
 * Weather from Open-Meteo (free for non-commercial use, no key).
 *
 * Its gust and rain figures describe the hour *before* each timestamp, while
 * wind and temperature are readings at the timestamp. `toHours` lines them up
 * so one row describes the hour that starts at `time`.
 */
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const PLACES_URL = "https://geocoding-api.open-meteo.com/v1/search";
// Open-Meteo can't turn a position into a name, so that one lookup goes to OpenStreetMap.
// Its policy: at most one request a second, and credit on the page.
const NAME_URL = "https://nominatim.openstreetmap.org/reverse";
const SAVED_KEY = "ralphy-weather";
const GUST_KEY = "ralphy-weather-max-gust";

// A cautious start for a small drone: a DJI Mini 4 Pro is rated to 10.7 m/s, about 38 km/h.
export const DEFAULT_MAX_GUST = 30;
const RAIN_CHANCE_LIMIT = 40;
const RAIN_MM_LIMIT = 0.1;

async function getJson(url, params, options) {
  const resp = await fetch(`${url}?${new URLSearchParams(params)}`, options);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}

/** Two decimals is about 1 km: enough for a forecast, and it doesn't give away an exact spot. */
const coarse = (degrees) => Number(degrees).toFixed(2);

export const fetchForecast = ({ latitude, longitude }) =>
  getJson(FORECAST_URL, {
    latitude: coarse(latitude),
    longitude: coarse(longitude),
    hourly: "temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_speed_80m,wind_gusts_10m",
    daily: "sunrise,sunset",
    timezone: "auto",
    forecast_days: "4",
  });

export const MY_LOCATION = "My location";
export const PINNED_PLACE = "Pinned place";

/** "Town, Province" from an OpenStreetMap address, or null when it has no town. */
export function addressName(address = {}) {
  const town = address.city ?? address.town ?? address.municipality ?? address.village ?? address.county;
  if (!town) return null;
  const area = address.state ?? address.province ?? address.region ?? address.country;
  return [...new Set([town, area])].filter(Boolean).join(", ");
}

/**
 * The same place, with the town's name in place of "My location" or "Pinned
 * place", which moves to `from`. A name is a nicety: without one the place
 * comes back as it was.
 */
export async function withName(place) {
  if (![MY_LOCATION, PINNED_PLACE].includes(place.name)) return place;
  try {
    const { address } = await getJson(
      NAME_URL,
      { lat: coarse(place.latitude), lon: coarse(place.longitude), format: "jsonv2", zoom: "10", "accept-language": "en" },
      { signal: AbortSignal.timeout(5000) },
    );
    const name = addressName(address);
    return name ? { ...place, name, from: place.name } : place;
  } catch {
    return place;
  }
}

export async function searchPlaces(name) {
  const { results = [] } = await getJson(PLACES_URL, { name, count: "6", language: "en", format: "json" });
  return results.map((r) => ({
    id: r.id,
    name: [...new Set([r.name, r.admin1, r.country])].filter(Boolean).join(", "),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

/** @returns {{ place: object, fetchedAt: number, data: object }|null} */
export function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY));
    return saved?.place ? saved : null;
  } catch {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage full or disabled: the forecast then only works online.
  }
}
export const saveForecast = (saved) => store(SAVED_KEY, JSON.stringify(saved));
export const saveMaxGust = (value) => store(GUST_KEY, String(value));
export const loadMaxGust = () => Number(localStorage.getItem(GUST_KEY)) || DEFAULT_MAX_GUST;

/** "YYYY-MM-DDTHH:mm" on the clock of the forecast's place, wherever this device is. */
export const localNow = (offsetSeconds, now = Date.now()) =>
  new Date(now + offsetSeconds * 1000).toISOString().slice(0, 16);

const strongest = (...values) => Math.max(...values.filter(Number.isFinite));

export function toHours({ hourly, daily }) {
  const sun = Object.fromEntries(
    daily.sunrise.map((rise, i) => [rise.slice(0, 10), { rise, set: daily.sunset[i] }]),
  );
  return hourly.time.slice(0, -1).map((time, i) => {
    const end = hourly.time[i + 1];
    const { rise, set } = sun[time.slice(0, 10)] ?? {};
    return {
      time,
      end,
      temperature: hourly.temperature_2m[i],
      code: strongest(hourly.weather_code[i], hourly.weather_code[i + 1]),
      wind: hourly.wind_speed_10m[i],
      // The wind at 80 m counts too: a drone doesn't stay near the ground.
      gust: strongest(hourly.wind_gusts_10m[i + 1], hourly.wind_speed_80m[i], hourly.wind_speed_80m[i + 1]),
      rainChance: hourly.precipitation_probability[i + 1] ?? 0,
      rain: hourly.precipitation[i + 1] ?? 0,
      daylight: Boolean(rise) && time >= rise && end <= set,
    };
  });
}

const VERDICTS = {
  storm: "thunderstorm",
  rain: "rain likely",
  fog: "fog",
  wind: "too windy",
  unknown: "no wind data",
  dark: "dark",
  fly: "good to fly",
};

/** @returns {{ id: keyof typeof VERDICTS, label: string }} */
export function verdict(hour, maxGust) {
  const id =
    hour.code >= 95 ? "storm"
    : hour.rainChance >= RAIN_CHANCE_LIMIT || hour.rain >= RAIN_MM_LIMIT ? "rain"
    : hour.code === 45 || hour.code === 48 ? "fog"
    : !Number.isFinite(hour.gust) ? "unknown"
    : hour.gust > maxGust ? "wind"
    : !hour.daylight ? "dark"
    : "fly";
  return { id, label: VERDICTS[id] };
}

/** The unbroken run of good hours around the calmest one, or null when there is none. */
export function bestWindow(hours, maxGust) {
  const good = hours.map((h) => verdict(h, maxGust).id === "fly");
  let calmest = -1;
  hours.forEach((h, i) => {
    if (good[i] && (calmest < 0 || h.gust < hours[calmest].gust)) calmest = i;
  });
  if (calmest < 0) return null;
  let first = calmest;
  let last = calmest;
  while (good[first - 1]) first--;
  while (good[last + 1]) last++;
  return { start: hours[first].time, end: hours[last].end, calmest: hours[calmest] };
}

const SKY = [
  [0, "Clear"], [1, "Mostly clear"], [2, "Partly cloudy"], [3, "Overcast"], [48, "Fog"], [57, "Drizzle"],
  [67, "Rain"], [77, "Snow"], [82, "Rain showers"], [86, "Snow showers"], [99, "Thunderstorm"],
];
export const skyText = (code) => (Number.isFinite(code) && SKY.find(([upTo]) => code <= upTo)?.[1]) || "No data";

/** "2026-12-24T18:00" to "6 PM", or "6:20 PM" when it isn't on the hour. */
export function formatHour(time) {
  const [h, m] = time.slice(11, 16).split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}
