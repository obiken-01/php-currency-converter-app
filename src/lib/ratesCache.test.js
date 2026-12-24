import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveCurrencies, savedCurrencies, savedRatesFor, saveRates } from "./ratesCache";

beforeEach(() => {
  const store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  });
});

const USD = { base: "USD", date: "2026-12-23", rates: { PHP: 50, EUR: 0.8 } };

describe("saved rates", () => {
  it("has nothing before the first fetch", () => {
    expect(savedRatesFor("USD")).toBeNull();
    expect(savedCurrencies()).toBeNull();
  });

  it("returns the same base as it was fetched", () => {
    saveRates(USD);
    expect(savedRatesFor("USD")).toEqual({ date: "2026-12-23", rates: USD.rates });
  });

  it("works out another base from the snapshot", () => {
    saveRates(USD);
    const { rates } = savedRatesFor("PHP");
    expect(rates.USD).toBeCloseTo(0.02);
    expect(rates.EUR).toBeCloseTo(0.016);
    expect(rates.PHP).toBeUndefined();
  });

  it("returns null for a currency it never saw", () => {
    saveRates(USD);
    expect(savedRatesFor("JPY")).toBeNull();
  });

  it("survives broken or blocked storage", () => {
    localStorage.setItem("currency_last_rates", "{oops");
    expect(savedRatesFor("USD")).toBeNull();
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });
    expect(() => saveCurrencies({})).not.toThrow();
    expect(savedCurrencies()).toBeNull();
  });
});
