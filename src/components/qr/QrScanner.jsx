import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Link, Paper, Stack, Typography } from "@mui/material";
import jsQR from "jsqr";
import { useToast } from "../../work/context/toastContext";
import { parseWifi, webLink } from "./qrText";

const SCAN_EVERY_MS = 200;

/** Reads a code from a video frame or a picture, scaled down so a phone keeps up. */
function readCode(source, width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data || null;
}

const CAMERA_ERRORS = {
  NotAllowedError: "Camera access is off for this site. Allow it in your browser settings, or scan from a photo.",
  NotFoundError: "No camera found. Scan from a photo instead.",
};

function Camera({ onFound, onError }) {
  const videoRef = useRef(null);

  useEffect(() => {
    let live = true;
    let stream;
    let timer;
    const video = videoRef.current;

    const tick = () => {
      if (!live) return;
      const found = video.videoWidth ? readCode(video, video.videoWidth, video.videoHeight, 800) : null;
      if (found) onFound(found);
      else timer = setTimeout(tick, SCAN_EVERY_MS);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new DOMException("", "NotFoundError");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!live) return stream.getTracks().forEach((t) => t.stop());
        video.srcObject = stream;
        await video.play();
        tick();
      } catch (e) {
        if (live) onError(CAMERA_ERRORS[e.name] ?? "Couldn't start the camera. Scan from a photo instead.");
      }
    })();

    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onFound, onError]);

  return (
    <Box
      component="video"
      ref={videoRef}
      muted
      playsInline
      aria-label="Camera view"
      sx={{ width: "100%", maxHeight: "60vh", bgcolor: "#000", border: "1px solid", borderColor: "divider" }}
    />
  );
}

function Result({ text }) {
  const toast = useToast();
  const wifi = parseWifi(text);
  const link = webLink(text);
  const copy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied.");
    } catch {
      toast.error("Couldn't copy.");
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, borderColor: "primary.main" }}>
      <Stack spacing={1.5}>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
          {wifi ? `Wi-Fi network: ${wifi.ssid}\nPassword: ${wifi.password || "none"}` : text}
        </Typography>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
          {link && <Button variant="contained" component={Link} href={link} target="_blank" rel="noopener noreferrer">Open link</Button>}
          {wifi?.password && <Button variant="outlined" onClick={() => copy(wifi.password)}>Copy password</Button>}
          {!wifi && <Button variant="outlined" onClick={() => copy(text)}>Copy</Button>}
        </Stack>
      </Stack>
    </Paper>
  );
}

export default function QrScanner() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  // Stable callbacks, so the camera isn't restarted on every render.
  const [{ found, failed }] = useState(() => ({
    found: (text) => { setResult(text); setScanning(false); },
    failed: (message) => { setError(message); setScanning(false); },
  }));

  const start = () => {
    setResult(null);
    setError(null);
    setScanning(true);
  };

  const readPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanning(false);
    setResult(null);
    setError(null);
    try {
      const image = await createImageBitmap(file);
      const text = readCode(image, image.width, image.height, 1600);
      image.close();
      if (text) setResult(text);
      else setError("No QR code found in that photo. Try one that is sharper or closer.");
    } catch {
      setError("Couldn't open that photo.");
    }
  };

  return (
    <>
      {scanning && <Camera onFound={found} onError={failed} />}
      {error && <Alert severity="warning">{error}</Alert>}
      {result && <Result text={result} />}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        {scanning
          ? <Button variant="outlined" fullWidth onClick={() => setScanning(false)}>Stop camera</Button>
          : <Button variant="outlined" fullWidth onClick={start}>{result ? "Scan another" : "Use camera"}</Button>}
        <Button variant="outlined" component="label" fullWidth>
          Scan from a photo
          <input type="file" accept="image/*" hidden onChange={readPhoto} />
        </Button>
      </Stack>
    </>
  );
}
