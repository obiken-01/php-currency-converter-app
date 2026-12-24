/**
 * The last exchange rates this device fetched, for when there is no signal.
 * One snapshot is enough: rates for any other base follow from it.
 */
const RATES_KEY = "currency_last_rates";
const NAMES_KEY = "currency_names";

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or disabled: the converter then only works online.
  }
}

export const saveCurrencies = (names) => write(NAMES_KEY, names);
export const savedCurrencies = () => read(NAMES_KEY);

/** @param {{ base: string, date: string, rates: Record<string, number> }} snapshot */
export const saveRates = ({ base, date, rates }) => write(RATES_KEY, { base, date, rates });

/** { date, rates } for `base`, worked out from the saved snapshot, or null. */
export function savedRatesFor(base) {
  const saved = read(RATES_KEY);
  if (!saved?.rates || !saved.base) return null;
  if (saved.base === base) return { date: saved.date, rates: saved.rates };

  const all = { ...saved.rates, [saved.base]: 1 };
  if (!all[base]) return null;
  const rates = Object.fromEntries(
    Object.entries(all)
      .filter(([code]) => code !== base)
      .map(([code, rate]) => [code, rate / all[base]]),
  );
  return { date: saved.date, rates };
}
