import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { tui } from "../../theme/tuiTheme";
import { PINNED_PLACE } from "./forecast";

// OpenStreetMap's own tiles: free for light use, with the credit kept on the map.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
const PHILIPPINES = { center: [12.3, 122.5], zoom: 5 };

const PIN = L.divIcon({
  className: "",
  iconSize: [36, 44],
  iconAnchor: [18, 42],
  html: `<svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
    <path d="M18 42C18 42 4 26 4 16a14 14 0 0 1 28 0c0 10-14 26-14 26z" fill="${tui.accent}" stroke="${tui.bg}" stroke-width="2"/>
    <circle cx="18" cy="16" r="5" fill="${tui.bg}"/></svg>`,
});

/** Tap the map to drop a pin, or drag the pin that is there. */
export default function MapPicker({ start, onPick }) {
  const boxRef = useRef(null);
  const [pin, setPin] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const map = L.map(boxRef.current, start
      ? { center: [start.latitude, start.longitude], zoom: 11 }
      : PHILIPPINES);
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT })
      .on("tileerror", () => setFailed(true))
      .on("tileload", () => setFailed(false))
      .addTo(map);

    let marker;
    const drop = (at) => {
      if (marker) marker.setLatLng(at);
      else {
        marker = L.marker(at, { icon: PIN, draggable: true, keyboard: false }).addTo(map);
        marker.on("dragend", () => setPin(marker.getLatLng().wrap()));
      }
      setPin(marker.getLatLng().wrap());
    };
    map.on("click", (e) => drop(e.latlng));
    // From a keyboard: arrows move the map, Enter pins its middle.
    map.on("keydown", ({ originalEvent: e }) => {
      if (e.key === "Enter" && e.target === map.getContainer()) drop(map.getCenter());
    });
    return () => map.remove();
  }, [start]);

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">
        {pin ? "Tap or drag to move the pin." : "Tap the map to drop a pin."}
      </Typography>
      {failed && <Alert severity="warning">Some of the map couldn&apos;t load. Check your connection.</Alert>}
      {/* isolation keeps the map's own layers under the phone's bottom menu */}
      <Box
        ref={boxRef}
        role="application"
        aria-label="Map. Arrow keys move it, Enter pins the middle."
        sx={{ height: { xs: 320, sm: 400 }, isolation: "isolate", border: "1px solid", borderColor: "divider" }}
      />
      <Button
        variant="contained"
        disabled={!pin}
        onClick={() => onPick({ name: PINNED_PLACE, latitude: pin.lat, longitude: pin.lng })}
      >
        Use this place
      </Button>
    </Stack>
  );
}
