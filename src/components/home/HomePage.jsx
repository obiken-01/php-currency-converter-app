import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import StraightenIcon from "@mui/icons-material/Straighten";
import { Link, useNavigate } from "react-router-dom";
import timezones from "../../config/timezones.config.json";
import { tui } from "../../theme/tuiTheme";
import { useToast } from "../../work/context/toastContext";
import { isEmptyNote, loadNotes, newNote, saveNotes } from "../notes/notes";
import CurrencyTile from "./CurrencyTile";
import HomeTile from "./HomeTile";
import NoteTile from "./NoteTile";
import ShoppingTile from "./ShoppingTile";
import WeatherTile from "./WeatherTile";
import WorkTile from "./WorkTile";
import { clockIn } from "./home";
import useNow from "./useNow";

const CITIES = ["JP", "AU_SYD", "UK", "US_NY"].map((id) => timezones.timezones.find((z) => z.id === id));

function QuickAction({ icon, label, ...props }) {
  return (
    <ButtonBase
      {...props}
      sx={{
        bgcolor: "background.paper",
        border: `1px solid ${tui.borderStrong}`,
        borderRadius: 1,
        fontFamily: "inherit",
        minHeight: { xs: 80, sm: 48 },
        px: { xs: 0.5, sm: 2 },
        gap: { xs: 0.75, sm: 1.25 },
        flexDirection: { xs: "column", sm: "row" },
        justifyContent: { xs: "center", sm: "flex-start" },
        textAlign: "center",
        fontSize: { xs: "0.75rem", sm: "0.875rem" },
        lineHeight: 1.3,
        "& svg": { color: "primary.main", fontSize: 22 },
        "&:hover, &:focus-visible": { borderColor: "primary.main" },
      }}
    >
      {icon}
      {label}
    </ButtonBase>
  );
}

export default function HomePage() {
  const now = useNow();
  const navigate = useNavigate();
  const toast = useToast();
  const date = new Date(now);

  const addNote = () => {
    const note = newNote("note");
    if (saveNotes([note, ...loadNotes().filter((n) => !isEmptyNote(n))])) navigate(`/notes?note=${note.id}`);
    else toast.error("This device's storage is full, so a new note can't be saved.");
  };

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, sm: 3 }, pt: { xs: 2.5, sm: 4 } }}>
      <Stack direction="row" flexWrap="wrap" alignItems="flex-end" justifyContent="space-between" gap={2} sx={{ mb: { xs: 2, sm: 3 } }}>
        <Box>
          <Typography component="h1" fontWeight={700} sx={{ fontSize: { xs: "2.25rem", sm: "2.75rem" }, lineHeight: 1.1 }}>
            {date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </Typography>
        </Box>
        <Box
          sx={{
            flex: { xs: "1 1 100%", sm: "0 1 760px" },
            display: "grid",
            gap: 1,
            gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(auto-fit, minmax(178px, 1fr))" },
          }}
        >
          <QuickAction icon={<QrCodeScannerIcon />} label="Scan a QR" component={Link} to="/qr?mode=scan" />
          <QuickAction icon={<PictureAsPdfIcon />} label="Photos to PDF" component={Link} to="/pdf" />
          <QuickAction icon={<StraightenIcon />} label="Convert units" component={Link} to="/units" />
          <QuickAction icon={<NoteAddIcon />} label="New note" onClick={addNote} />
        </Box>
      </Stack>

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 1.5, sm: 2 } }}>
        <WeatherTile now={now} />
        <CurrencyTile />
        <ShoppingTile />
        <NoteTile />
        <WorkTile />
        <HomeTile title="Time elsewhere" to="/time" full>
          <Box sx={{ display: { xs: "block", sm: "flex" }, flexWrap: "wrap", columnGap: 4, rowGap: 1 }}>
            {CITIES.map(({ id, label, timeZone }) => {
              const { time, day } = clockIn(timeZone, now);
              return (
                <Stack key={id} direction="row" justifyContent="space-between" spacing={1.25} sx={{ py: { xs: 0.75, sm: 0 } }}>
                  <Typography variant="body2" color="text.secondary">{label.split(",")[0]}</Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {time}
                    {day && <Box component="span" sx={{ color: "text.secondary", fontWeight: 400 }}> {day}</Box>}
                  </Typography>
                </Stack>
              );
            })}
          </Box>
        </HomeTile>
      </Box>
    </Box>
  );
}
