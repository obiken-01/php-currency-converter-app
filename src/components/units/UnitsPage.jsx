import { useState } from "react";
import { Box, Chip, Divider, MenuItem, Stack, TextField, Typography } from "@mui/material";
import ToolCard from "../common/ToolCard";
import { CATEGORIES, convert, formatAmount } from "./units";

export default function UnitsPage() {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [from, setFrom] = useState(CATEGORIES[0].from);
  const [amount, setAmount] = useState("1");
  const value = amount.trim() === "" ? NaN : Number(amount);

  const pick = (next) => {
    setCategory(next);
    setFrom(next.from);
  };

  return (
    <ToolCard title="Unit converter">
      <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1}>
        {CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            label={c.label}
            onClick={() => pick(c)}
            aria-pressed={c === category}
            color={c === category ? "primary" : "default"}
            variant={c === category ? "filled" : "outlined"}
            sx={{ height: 40, borderRadius: 0.5 }}
          />
        ))}
      </Stack>

      <Stack direction="row" spacing={1.5}>
        <TextField
          label="Amount"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          slotProps={{ htmlInput: { step: "any", inputMode: "decimal" } }}
          fullWidth
        />
        <TextField select label="From" value={from} onChange={(e) => setFrom(e.target.value)} fullWidth>
          {Object.entries(category.units).map(([id, [name]]) => (
            <MenuItem key={id} value={id}>{name}</MenuItem>
          ))}
        </TextField>
      </Stack>

      <Divider />

      <Box>
        {Object.entries(category.units).filter(([id]) => id !== from).map(([id, [name]]) => (
          <Stack
            key={id}
            direction="row"
            justifyContent="space-between"
            alignItems="baseline"
            spacing={1.5}
            sx={{ py: 1.1, borderBottom: "1px dashed", borderColor: "divider", "&:last-of-type": { borderBottom: "none" } }}
          >
            <Typography variant="body2" color="text.secondary">{name}</Typography>
            <Typography variant="body2" fontWeight={700} textAlign="right">
              {formatAmount(convert(category, value, from, id))}{" "}
              <Box component="span" sx={{ color: "info.main" }}>{id}</Box>
            </Typography>
          </Stack>
        ))}
      </Box>
    </ToolCard>
  );
}
