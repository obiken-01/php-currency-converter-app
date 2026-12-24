import { useState } from "react";
import { Box, Button, Link as MuiLink, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { tui } from "../../theme/tuiTheme";
import { formatDateTime } from "../../work/utils/dates";
import { fetchForecast, formatHour, loadMaxGust, loadSaved, saveForecast, skyText, verdict } from "../weather/forecast";
import HomeTile from "./HomeTile";
import { nextFlyingDay } from "./home";

const HOUR = 60 * 60_000;
const CHART_HEIGHT = 84;
const COLORS = {
  fly: [tui.accent, "good to fly"],
  wind: ["#A8792A", "too windy"],
  rain: [tui.cyan, "rain likely"],
  storm: [tui.red, "thunderstorm"],
  fog: ["#8A8A8A", "fog"],
  dark: ["#4A4A4A", "dark"],
  unknown: ["#4A4A4A", "no wind data"],
};

function GustChart({ hours, maxGust }) {
  const gusts = hours.map((h) => (Number.isFinite(h.gust) ? h.gust : 0));
  const scale = CHART_HEIGHT / Math.max(maxGust * 1.3, ...gusts);
  const verdicts = hours.map((h) => verdict(h, maxGust).id);
  const spoken = hours.map((h, i) => `${formatHour(h.time)} ${Math.round(gusts[i])} km/h, ${COLORS[verdicts[i]][1]}`);
  return (
    <>
      <Box role="img" aria-label={`Gusts by hour. ${spoken.join("; ")}.`} sx={{ position: "relative", mt: "auto !important", pt: 1 }}>
        <Stack direction="row" alignItems="flex-end" sx={{ gap: { xs: "3px", sm: 1 } }}>
          {hours.map((h, i) => (
            <Box key={h.time} sx={{ flex: 1, minWidth: 0, textAlign: "center" }}>
              <Box sx={{ height: Math.round(gusts[i] * scale), bgcolor: COLORS[verdicts[i]][0] }} />
              <Typography component="span" sx={{ display: "block", mt: "6px", fontSize: "0.6875rem", lineHeight: "14px", color: "text.secondary" }}>
                {Number(h.time.slice(11, 13)) % 12 || 12}
              </Typography>
            </Box>
          ))}
        </Stack>
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 20 + maxGust * scale, borderTop: `1px dashed ${tui.text}` }} />
      </Box>
      <Stack direction="row" useFlexGap flexWrap="wrap" sx={{ columnGap: 2, rowGap: 0.5, fontSize: "0.75rem", color: "text.secondary" }}>
        {[...new Set(verdicts)].map((id) => (
          <Stack key={id} direction="row" alignItems="center" spacing={0.75}>
            <Box sx={{ width: 10, height: 10, bgcolor: COLORS[id][0] }} />
            <span>{COLORS[id][1]}</span>
          </Stack>
        ))}
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Box sx={{ width: 14, borderTop: `1px dashed ${tui.text}` }} />
          <span>your limit, {maxGust} km/h gusts</span>
        </Stack>
      </Stack>
    </>
  );
}

function Forecast({ data, maxGust, now, placeName }) {
  const next = nextFlyingDay(data, maxGust, now);
  if (!next) return <Typography variant="body2" color="warning.main">The saved forecast is over. Connect to get a new one.</Typography>;
  const { best, current, hours, isToday } = next;
  const when = isToday ? "" : " tomorrow";
  const hour = (time) => formatHour(time).replace(" ", "\u00a0"); // "11 AM" stays on one line
  return (
    <>
      <Box>
        <Typography fontWeight={700} color={best ? "text.primary" : "warning.main"} sx={{ fontSize: { xs: "1.1875rem", sm: "1.5rem" }, lineHeight: 1.3 }}>
          {best ? `Best time to fly${when}: ${hour(best.start)} to ${hour(best.end)}` : `No good time to fly${when || " today"}`}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {placeName}, {Math.round(current.temperature)}°C, {skyText(current.code).toLowerCase()}.
          {best && ` Calmest around ${formatHour(best.calmest.time)}${when}.`}
        </Typography>
      </Box>
      <GustChart hours={hours} maxGust={maxGust} />
    </>
  );
}

/** Shows the place last picked on the weather page. Picking one happens there. */
export default function WeatherTile({ now }) {
  const [saved] = useState(loadSaved);
  const [maxGust] = useState(loadMaxGust);
  const place = saved?.place;
  const { data, dataUpdatedAt, fetchStatus } = useQuery({
    queryKey: ["home", "forecast", place?.latitude, place?.longitude],
    enabled: Boolean(place),
    queryFn: async () => {
      const fresh = await fetchForecast(place);
      // The weather page may have moved on to another town meanwhile.
      const latest = loadSaved()?.place;
      if (latest?.latitude === place.latitude && latest?.longitude === place.longitude) {
        saveForecast({ place: latest, fetchedAt: Date.now(), data: fresh });
      }
      return fresh;
    },
    initialData: saved?.data,
    initialDataUpdatedAt: saved?.fetchedAt,
    staleTime: HOUR / 2,
    refetchOnWindowFocus: true,
  });

  return (
    <HomeTile title="Weather and drone check" to="/weather" wide>
      {!place ? (
        <>
          <Typography variant="body2" color="text.secondary">Pick your town once to see the best time to fly here.</Typography>
          <Button component={Link} to="/weather" variant="outlined" sx={{ alignSelf: "flex-start" }}>Pick a place</Button>
        </>
      ) : data ? (
        <Forecast data={data} maxGust={maxGust} now={now} placeName={place.name} />
      ) : (
        <Typography variant="body2" color="text.secondary">
          {fetchStatus === "fetching" ? "loading forecast…" : "Can't get the forecast. Check your connection."}
        </Typography>
      )}
      {place && (
        <Typography variant="caption" color="text.secondary">
          {data && now - dataUpdatedAt > 3 * HOUR && `Saved forecast from ${formatDateTime(dataUpdatedAt)}. `}
          Weather data by{" "}
          <MuiLink href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</MuiLink>
          {place.from && (
            <>
              , place name ©{" "}
              <MuiLink href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</MuiLink>
            </>
          )}
        </Typography>
      )}
    </HomeTile>
  );
}
