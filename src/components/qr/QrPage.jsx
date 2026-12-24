import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import ToolCard from "../common/ToolCard";
import QrMaker from "./QrMaker";
import QrScanner from "./QrScanner";

export default function QrPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get("mode") === "scan" ? "scan" : "make");
  return (
    <ToolCard title="QR codes">
      <ToggleButtonGroup exclusive fullWidth value={mode} onChange={(_, next) => next && setMode(next)}>
        <ToggleButton value="make">Make a code</ToggleButton>
        <ToggleButton value="scan">Scan a code</ToggleButton>
      </ToggleButtonGroup>
      {mode === "make" ? <QrMaker /> : <QrScanner />}
    </ToolCard>
  );
}
