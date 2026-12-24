import { useMemo, useState } from "react";
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { encode } from "uqr";
import { downloadBlob } from "../../work/utils/download";
import { wifiText } from "./qrText";

// Four blank modules around the code: scanners need that quiet zone.
const BORDER = 4;

function toCode(text) {
  if (!text) return {};
  try {
    return { code: encode(text, { ecc: "M", border: BORDER }) };
  } catch {
    return { tooLong: true };
  }
}

const darkPath = ({ data }) =>
  data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("");

function savePng({ size, data }) {
  const scale = Math.ceil(1024 / size);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  data.forEach((row, y) => row.forEach((dark, x) => dark && ctx.fillRect(x * scale, y * scale, scale, scale)));
  canvas.toBlob((blob) => downloadBlob(blob, "qr-code.png"), "image/png");
}

export default function QrMaker() {
  const [kind, setKind] = useState("text");
  const [text, setText] = useState("");
  const [wifi, setWifi] = useState({ ssid: "", password: "", security: "WPA" });
  const setField = (field) => (e) => setWifi({ ...wifi, [field]: e.target.value });

  const content = kind === "text" ? text.trim() : wifi.ssid && wifiText(wifi);
  const { code, tooLong } = useMemo(() => toCode(content), [content]);

  return (
    <>
      <TextField select label="For" value={kind} onChange={(e) => setKind(e.target.value)} fullWidth>
        <MenuItem value="text">Link or text</MenuItem>
        <MenuItem value="wifi">Wi-Fi network</MenuItem>
      </TextField>

      {kind === "text" ? (
        <TextField label="Link or text" placeholder="https://" value={text} onChange={(e) => setText(e.target.value)} multiline maxRows={6} fullWidth />
      ) : (
        <>
          <TextField label="Network name" value={wifi.ssid} onChange={setField("ssid")} autoComplete="off" fullWidth />
          <TextField select label="Security" value={wifi.security} onChange={setField("security")} fullWidth>
            <MenuItem value="WPA">WPA, WPA2 or WPA3</MenuItem>
            <MenuItem value="WEP">WEP</MenuItem>
            <MenuItem value="nopass">No password</MenuItem>
          </TextField>
          {wifi.security !== "nopass" && (
            <TextField label="Password" value={wifi.password} onChange={setField("password")} autoComplete="off" fullWidth />
          )}
        </>
      )}

      {tooLong && <Alert severity="warning">That&apos;s too long for one QR code. Shorten the text.</Alert>}
      {code && (
        <Stack alignItems="center" spacing={2}>
          <Box
            component="svg"
            viewBox={`0 0 ${code.size} ${code.size}`}
            role="img"
            aria-label="QR code"
            shapeRendering="crispEdges"
            sx={{ width: "100%", maxWidth: 280, bgcolor: "#fff" }}
          >
            <path d={darkPath(code)} fill="#000" />
          </Box>
          <Button variant="outlined" onClick={() => savePng(code)}>Save as picture</Button>
        </Stack>
      )}
      <Typography variant="caption" color="text.secondary">
        The code is made on this device. Nothing you type is sent or saved.
      </Typography>
    </>
  );
}
