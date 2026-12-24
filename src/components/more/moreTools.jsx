import AirIcon from "@mui/icons-material/Air";
import ChecklistIcon from "@mui/icons-material/Checklist";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import StraightenIcon from "@mui/icons-material/Straighten";

/** The tools behind the "More" tab. The menu lights up for any of these paths. */
export const MORE_TOOLS = [
  { path: "/weather", label: "Weather and drone check", hint: "Hourly wind, gusts and rain, with the calmest time to fly", icon: <AirIcon /> },
  { path: "/notes",   label: "Notes and checklists",    hint: "Short notes and lists you can reuse",                      icon: <ChecklistIcon /> },
  { path: "/qr",      label: "QR codes",                hint: "Make one for a link or Wi-Fi, or scan one",                icon: <QrCode2Icon /> },
  { path: "/pdf",     label: "Photos to PDF",           hint: "Straighten photos of a document and save one PDF",         icon: <PictureAsPdfIcon /> },
  { path: "/units",   label: "Unit converter",          hint: "Length, weight, temperature, area, volume and speed",      icon: <StraightenIcon /> },
];
