/** Factors are "how many base units in one of these". Temperature has its own rule. */
export const CATEGORIES = [
  { id: "length", label: "Length", from: "ft", units: {
    mm: ["Millimetres", 0.001], cm: ["Centimetres", 0.01], m: ["Metres", 1], km: ["Kilometres", 1000],
    in: ["Inches", 0.0254], ft: ["Feet", 0.3048], yd: ["Yards", 0.9144], mi: ["Miles", 1609.344],
    nmi: ["Nautical miles", 1852],
  } },
  { id: "weight", label: "Weight", from: "kg", units: {
    g: ["Grams", 0.001], kg: ["Kilograms", 1], t: ["Tonnes", 1000],
    oz: ["Ounces", 0.028349523125], lb: ["Pounds", 0.45359237],
  } },
  { id: "temperature", label: "Temperature", from: "°C", units: {
    "°C": ["Celsius"], "°F": ["Fahrenheit"], K: ["Kelvin"],
  } },
  { id: "area", label: "Area", from: "ha", units: {
    "m²": ["Square metres", 1], ha: ["Hectares", 10_000], "km²": ["Square kilometres", 1_000_000],
    "ft²": ["Square feet", 0.09290304], ac: ["Acres", 4046.8564224],
  } },
  { id: "volume", label: "Volume", from: "L", units: {
    mL: ["Millilitres", 0.001], L: ["Litres", 1], "m³": ["Cubic metres", 1000],
    tsp: ["Teaspoons (US)", 0.00492892159375], tbsp: ["Tablespoons (US)", 0.01478676478125],
    cup: ["Cups (US)", 0.2365882365], gal: ["Gallons (US)", 3.785411784],
  } },
  { id: "speed", label: "Speed", from: "km/h", units: {
    "km/h": ["Kilometres per hour", 1 / 3.6], "m/s": ["Metres per second", 1],
    mph: ["Miles per hour", 0.44704], kn: ["Knots", 1852 / 3600],
  } },
];

const TO_CELSIUS = { "°C": (v) => v, "°F": (v) => ((v - 32) * 5) / 9, K: (v) => v - 273.15 };
const FROM_CELSIUS = { "°C": (v) => v, "°F": (v) => (v * 9) / 5 + 32, K: (v) => v + 273.15 };

export function convert(category, value, from, to) {
  if (category.id === "temperature") return FROM_CELSIUS[to](TO_CELSIUS[from](value));
  return (value * category.units[from][1]) / category.units[to][1];
}

/** Up to 6 significant digits, without rounding away the whole part of a big number. */
export function formatAmount(value) {
  if (!Number.isFinite(value)) return "---";
  const size = Math.abs(value);
  if (size !== 0 && (size < 1e-6 || size >= 1e15)) return value.toExponential(4);
  return new Intl.NumberFormat("en-US", size >= 100_000
    ? { maximumFractionDigits: 0 }
    : { maximumSignificantDigits: 6 }).format(value);
}
