import { useState } from "react";
import { Box, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { saveRates, savedRatesFor } from "../../lib/ratesCache";
import { formatShortDate } from "../../work/utils/dates";
import HomeTile from "./HomeTile";

const BASE = "USD";
const OTHERS = ["EUR", "SGD", "JPY"];
const money = (value) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function fetchRates() {
  const resp = await fetch(`https://api.frankfurter.dev/v1/latest?base=${BASE}`);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  saveRates(data);
  return data;
}

export default function CurrencyTile() {
  const [amount, setAmount] = useState("100");
  const { data, isPending, fetchStatus } = useQuery({
    queryKey: ["home", "rates", BASE],
    queryFn: fetchRates,
    initialData: () => savedRatesFor(BASE) ?? undefined,
    initialDataUpdatedAt: 0,
    staleTime: 60 * 60_000,
    refetchOnWindowFocus: true,
  });
  const convert = (code) => (data?.rates[code] ? money((Number(amount) || 0) * data.rates[code]) : "---");

  return (
    <HomeTile title="Currency" to="/currency">
      <TextField
        type="number"
        size="small"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        fullWidth
        slotProps={{
          htmlInput: { min: 0, step: "any", inputMode: "decimal", "aria-label": "Amount in US dollars", style: { textAlign: "right" } },
          input: { startAdornment: <InputAdornment position="start">{BASE}</InputAdornment> },
        }}
      />
      <Typography textAlign="right" fontWeight={700} sx={{ fontSize: "1.875rem", lineHeight: 1.2, overflowWrap: "anywhere" }}>
        {convert("PHP")}{" "}
        <Box component="span" sx={{ fontSize: "0.875rem", color: "info.main" }}>PHP</Box>
      </Typography>
      <Box>
        {OTHERS.map((code) => (
          <Stack
            key={code}
            direction="row"
            justifyContent="space-between"
            sx={{ py: 0.75, borderTop: "1px dashed", borderColor: "divider" }}
          >
            <Typography variant="body2" color="text.secondary">{code}</Typography>
            <Typography variant="body2" fontWeight={700}>{convert(code)}</Typography>
          </Stack>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        {data ? `Rates from ${formatShortDate(data.date)}`
          : isPending && fetchStatus === "fetching" ? "loading rates…"
          : "Can't get rates, and none are saved on this device yet."}
      </Typography>
    </HomeTile>
  );
}
