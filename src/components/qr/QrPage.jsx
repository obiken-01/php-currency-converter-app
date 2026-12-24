import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import ToolCard from "../common/ToolCard";
import QrMaker from "./QrMaker";
import QrScanner from "./QrScanner";

export default function QrPage() {
  const [mode, setMode] = useState("make");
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
