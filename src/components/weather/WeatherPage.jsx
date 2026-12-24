import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Link, List, ListItemButton, ListItemText, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import ToolCard from "../common/ToolCard";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { formatDateTime, parseDateOnly } from "../../work/utils/dates";
import {
  MY_LOCATION, bestWindow, fetchForecast, formatHour, loadMaxGust, loadSaved, localNow, saveForecast, saveMaxGust, searchPlaces,
  skyText, toHours, verdict, withName,
} from "./forecast";

// The map library is only fetched when someone opens the map.
const MapPicker = lazy(() => import("./MapPicker"));

const VERDICT_COLOR = { fly: "primary.main", wind: "warning.main", rain: "info.main", storm: "error.main" };
const kmh = (value) => (Number.isFinite(value) ? `${Math.round(value)} km/h` : "---");

function PlacePicker({ start, onPick, onCancel }) {
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [map, setMap] = useState(false);

  const search = async (e) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setBusy(true);
    setMessage(null);
    try {
      const found = await searchPlaces(query.trim());
      setPlaces(found);
      if (!found.length) setMessage("No place found. Try the town's name alone.");
    } catch {
      setMessage("Couldn't search. Check your connection and try again.");
    }
    setBusy(false);
  };

  const locate = () => {
    setBusy(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => onPick({ name: MY_LOCATION, latitude: coords.latitude, longitude: coords.longitude }),
      () => {
        setBusy(false);
        setMessage("Couldn't get your location. Search for a town instead.");
      },
      { timeout: 15_000, maximumAge: 600_000 },
    );
  };

  return (
    <Stack spacing={1.5}>
      <Stack component="form" direction="row" spacing={1} onSubmit={search}>
        <TextField label="Town or city" size="small" value={query} onChange={(e) => setQuery(e.target.value)} fullWidth />
        <Button type="submit" variant="outlined" disabled={busy}>Search</Button>
      </Stack>
      {places?.length > 0 && (
        <List disablePadding>
          {places.map((p) => (
            <ListItemButton key={p.id} divider onClick={() => onPick(p)}><ListItemText primary={p.name} /></ListItemButton>
          ))}
        </List>
      )}
      {message && <Alert severity="warning">{message}</Alert>}
      <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
        {"geolocation" in navigator && <Button onClick={locate} disabled={busy}>Use my location</Button>}
        <Button onClick={() => setMap(!map)} aria-expanded={map}>{map ? "Hide map" : "Pick on map"}</Button>
        {onCancel && <Button color="inherit" onClick={onCancel}>Cancel</Button>}
      </Stack>
      {map && (
        <Suspense fallback={<Typography variant="body2" color="text.secondary">loading map…</Typography>}>
          <MapPicker start={start} onPick={onPick} />
        </Suspense>
      )}
    </Stack>
  );
}

function HourRow({ hour, maxGust }) {
  const { id, label } = verdict(hour, maxGust);
  return (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="baseline"
      sx={{ py: 1.1, borderBottom: "1px dashed", borderColor: "divider", "&:last-of-type": { borderBottom: "none" } }}
    >
      <Typography variant="body2" fontWeight={700} sx={{ width: 52, flexShrink: 0 }}>{formatHour(hour.time)}</Typography>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="body2">
          {Math.round(hour.temperature)}°C, {skyText(hour.code).toLowerCase()}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          gusts {kmh(hour.gust)}, rain {hour.rainChance}%
        </Typography>
      </Box>
      <Typography variant="body2" fontWeight={700} textAlign="right" color={VERDICT_COLOR[id] ?? "text.secondary"} sx={{ flexShrink: 0 }}>
        {label}
      </Typography>
    </Stack>
  );
}

function Forecast({ data, maxGust }) {
  const [picked, setPicked] = useState(null);
  const now = localNow(data.utc_offset_seconds);
  const hours = useMemo(() => toHours(data).filter((h) => h.end > now), [data, now]);
  const days = [...new Set(hours.map((h) => h.time.slice(0, 10)))].slice(0, 4);
  if (!days.length) return <Alert severity="warning">The saved forecast is over. Connect to get a new one.</Alert>;

  const day = days.includes(picked) ? picked : days[0];
  const shown = hours.filter((h) => h.time.startsWith(day));
  const best = bestWindow(shown, maxGust);
  const dayName = (d) =>
    d === now.slice(0, 10) ? "Today" : parseDateOnly(d).toLocaleDateString("en-US", { weekday: "short", day: "numeric" });

  return (
    <>
      <ToggleButtonGroup exclusive fullWidth size="small" value={day} onChange={(_, next) => next && setPicked(next)} aria-label="Day">
        {days.map((d) => <ToggleButton key={d} value={d}>{dayName(d)}</ToggleButton>)}
      </ToggleButtonGroup>
      <Paper variant="outlined" sx={{ p: 2, borderColor: best ? "primary.main" : "warning.main" }}>
        <Typography fontWeight={700} color={best ? "primary.main" : "warning.main"}>
          {best ? `Best time to fly: ${formatHour(best.start)} to ${formatHour(best.end)}` : "No good time to fly"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {best
            ? `Calmest around ${formatHour(best.calmest.time)}, with gusts to ${kmh(best.calmest.gust)}.`
            : `No daylight hour left is dry with gusts under ${maxGust} km/h.`}
        </Typography>
      </Paper>
      <Box>{shown.map((h) => <HourRow key={h.time} hour={h} maxGust={maxGust} />)}</Box>
    </>
  );
}

export default function WeatherPage() {
  const [saved, setSaved] = useState(loadSaved);
  const [place, setPlace] = useState(saved?.place ?? null);
  const [choosing, setChoosing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [gust, setGust] = useState(() => String(loadMaxGust()));
  const online = useOnlineStatus();
  const maxGust = Number(gust) > 0 ? Number(gust) : loadMaxGust();

  useEffect(() => {
    if (!place) return;
    let live = true;
    Promise.all([fetchForecast(place), withName(place)])
      .then(([data, named]) => {
        if (!live) return;
        const next = { place: named, fetchedAt: Date.now(), data };
        saveForecast(next);
        setSaved(next);
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [place, online]);

  const pick = (next) => {
    setPlace(next);
    setFailed(false);
    setChoosing(false);
  };
  const changeGust = (e) => {
    setGust(e.target.value);
    if (Number(e.target.value) > 0) saveMaxGust(Number(e.target.value));
  };

  // A saved forecast for another town must not pass for this one.
  const forecast = saved && place && saved.place.latitude === place.latitude && saved.place.longitude === place.longitude ? saved : null;
  // The saved copy may have learned the town's name since it was picked.
  const shownPlace = forecast?.place ?? place;

  return (
    <ToolCard
      title="Weather and drone check"
      action={place && !choosing && <Button size="small" onClick={() => setChoosing(true)}>Change place</Button>}
    >
      {!place || choosing ? (
        <PlacePicker start={place} onPick={pick} onCancel={place ? () => setChoosing(false) : undefined} />
      ) : (
        <>
          <Box>
            <Typography fontWeight={700}>{shownPlace.name}</Typography>
            {shownPlace.from && (
              <Typography variant="caption" color="text.secondary">
                {shownPlace.from}. Place name ©{" "}
                <Link href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</Link>.
              </Typography>
            )}
          </Box>
          {failed && (forecast
            ? <Alert severity="info">Can&apos;t get a new forecast. This one is from {formatDateTime(forecast.fetchedAt)}.</Alert>
            : <Alert severity="warning">Can&apos;t get the forecast. Check your connection.</Alert>)}
          {!forecast && !failed && <Typography variant="body2" color="text.secondary">loading forecast…</Typography>}
          {forecast && (
            <>
              <Forecast key={forecast.place.name} data={forecast.data} maxGust={maxGust} />
              <TextField
                label="Strongest gust I'd fly in (km/h)"
                type="number"
                value={gust}
                onChange={changeGust}
                helperText="Check your drone's wind rating and stay below it."
                slotProps={{ htmlInput: { min: 1, inputMode: "numeric" } }}
                fullWidth
              />
            </>
          )}
        </>
      )}
      <Typography variant="caption" color="text.secondary">
        This is a forecast only. Check the sky and the no-fly rules where you are. Weather data by{" "}
        <Link href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</Link>.
      </Typography>
    </ToolCard>
  );
}
