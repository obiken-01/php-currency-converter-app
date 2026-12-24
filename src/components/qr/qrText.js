/** Wi-Fi codes use \ ; , : and " as punctuation, so those need a backslash inside a value. */
const escape = (value) => value.replace(/([\\;,:"])/g, "\\$1");

/** @param {{ ssid: string, password: string, security: "WPA"|"WEP"|"nopass", hidden?: boolean }} wifi */
export function wifiText({ ssid, password, security, hidden = false }) {
  const secret = security === "nopass" ? "" : `P:${escape(password)};`;
  return `WIFI:T:${security};S:${escape(ssid)};${secret}${hidden ? "H:true;" : ""};`;
}

/** { ssid, password } from a scanned Wi-Fi code, or null when it is something else. */
export function parseWifi(text) {
  if (!/^WIFI:/i.test(text)) return null;
  const fields = {};
  for (const [, key, value] of text.slice(5).matchAll(/([A-Z]):((?:\\.|[^;\\])*);/gi)) {
    fields[key.toUpperCase()] = value.replace(/\\(.)/g, "$1");
  }
  return fields.S ? { ssid: fields.S, password: fields.P ?? "" } : null;
}

/** The address if a scanned code is a web link. Anything else (javascript:, tel:) is only shown as text. */
export function webLink(text) {
  try {
    const url = new URL(text.trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
