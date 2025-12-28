/**
 * Formatting utilities
 * All number/currency/percentage formatters
 */

export function fmtInt(n) {
  return Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "—";
}

export function fmtMoney(n) {
  return Number.isFinite(n)
    ? "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "—";
}

export function fmtPct(x) {
  return Number.isFinite(x) ? (x * 100).toFixed(2) + "%" : "—";
}

export function fmtDurationSec(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + "m " + String(s).padStart(2, "0") + "s";
}

export function toISODate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function todayStamp() {
  return toISODate(new Date());
}

export function safeFilePart(s) {
  return String(s || "")
    .replace(/[^a-z0-9_-]+/gi, "_")
    .replace(/^_+|_+$/g, "");
}
