import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Card,
  CardContent,
  Typography,
  TextField,
  Divider,
  Stack,
  Box
} from "@mui/material";

import CurrencySelect from "./CurrencySelect";
import ResultList from "./ResultList";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { formatShortDate } from "../../work/utils/dates";
import { saveCurrencies, savedCurrencies, savedRatesFor, saveRates } from "../../lib/ratesCache";

// Kept at the top of the comparison list, in this order, for quick reference.
const PRIORITY_CURRENCIES = ["PHP", "USD", "JPY", "SGD", "HKD", "EUR"];

async function getJson(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}

export default function ConverterCard() {
  const [currencies, setCurrencies] = useState({});
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [amount, setAmount] = useState(1000);
  // savedOn: the date of the rates when they came from this device, not the network
  const [{ rates, savedOn, failed }, setResult] = useState({ rates: {}, savedOn: null, failed: false });
  const [loading, setLoading] = useState(false);
  const online = useOnlineStatus();

  // Fetch supported currencies, or use the names saved last time
  useEffect(() => {
    let live = true;
    getJson("https://api.frankfurter.dev/v1/currencies")
      .then((data) => {
        saveCurrencies(data);
        return data;
      })
      .catch(() => savedCurrencies() ?? {})
      .then((data) => live && setCurrencies(data));
    return () => {
      live = false;
    };
  }, [online]);

  // Every other supported currency, priority codes first (in PRIORITY_CURRENCIES
  // order, minus whichever is currently selected as "From"), then the rest
  // alphabetically.
  const toCurrencies = useMemo(() => {
    const codes = Object.keys(currencies).filter(
      (code) => code !== fromCurrency
    );
    const priority = PRIORITY_CURRENCIES.filter((code) => codes.includes(code));
    const rest = codes
      .filter((code) => !priority.includes(code))
      .sort();
    return [...priority, ...rest];
  }, [currencies, fromCurrency]);

  // Fetch rates for every currency at once, or use the last saved ones
  useEffect(() => {
    let live = true;
    async function fetchRates() {
      setLoading(true);
      let next;
      try {
        const data = await getJson(
          `https://api.frankfurter.dev/v1/latest?base=${fromCurrency}`
        );
        saveRates(data);
        next = { rates: data.rates, savedOn: null, failed: false };
      } catch {
        const saved = savedRatesFor(fromCurrency);
        next = { rates: saved?.rates ?? {}, savedOn: saved?.date ?? null, failed: !saved };
      }
      if (!live) return;
      setResult(next);
      setLoading(false);
    }

    fetchRates();
    return () => {
      live = false;
    };
  }, [fromCurrency, online]);

  return (
    <Card
      elevation={0}
      sx={{
        maxWidth: 720,
        width: "100%",
        mx: "auto",
        my: { xs: 2, sm: 4 },
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        flex: { sm: 1 }
      }}>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.25,
          borderBottom: "1px solid",
          borderColor: "divider"
        }}
      >
        <Typography
          variant="overline"
          color="primary.main"
          fontWeight={700}
          sx={{ letterSpacing: "0.08em" }}
        >
          Currency Converter
        </Typography>
      </Stack>
      <CardContent
        sx={{
          px: { xs: 2, sm: 3 },
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          flex: { sm: 1 }
        }}
      >
        <Stack spacing={2.5} sx={{ minHeight: 0, flex: { sm: 1 } }}>
          <CurrencySelect
            label="From Currency"
            value={fromCurrency}
            options={currencies}
            onChange={setFromCurrency}
          />

          <TextField
            label="Amount"
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            inputProps={{ min: 0, step: 0.01 }}
            fullWidth
          />

          <Divider />

          {savedOn && (
            <Alert severity="info">
              Can&apos;t get new rates. Showing saved rates from {formatShortDate(savedOn)}.
            </Alert>
          )}
          {failed && (
            <Alert severity="warning">
              Can&apos;t get rates, and none are saved on this device yet.
            </Alert>
          )}

          <Box
            sx={{
              maxHeight: { xs: "50vh", sm: "none" },
              minHeight: { sm: 0 },
              flex: { sm: 1 },
              overflowY: "auto"
            }}
          >
            <ResultList
              amount={amount}
              toCurrencies={toCurrencies}
              rates={rates}
              loading={loading}
            />
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
