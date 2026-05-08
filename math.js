// ── Number formatting helpers ──────────────────────────────────────────────────

/**
 * Basic fixed-2 formatter. Returns "0.00" for null/undefined/NaN.
 */
export const fmt = (val) => {
  if (val === undefined || val === null || isNaN(val)) return "0.00";
  return Number(val).toFixed(2);
};

/**
 * Locale-formatted price — adds thousands commas, smart decimal count.
 *   >= 1000  → 2 decimals  (e.g. 67,412.50)
 *   >= 10    → 2 decimals  (e.g. 27.84)
 *   < 10     → 4 decimals  (e.g. 0.0042)
 */
export const fmtPrice = (val) => {
  if (val === undefined || val === null || isNaN(val)) return "—";
  const n = Number(val);
  const decimals = n >= 1000 ? 2 : n >= 10 ? 2 : 4;
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};

/**
 * Compact volume formatter: 1_200_000 → "1.2M", 4_500 → "4.5K"
 */
export const fmtVol = (val) => {
  if (!val) return "0";
  const n = Number(val);
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(2);
};

/**
 * Percentage formatter with optional + sign.
 */
export const fmtPct = (val, showSign = true) => {
  if (val === undefined || val === null || isNaN(val)) return "0.00%";
  const n = Number(val);
  return (showSign && n > 0 ? "+" : "") + n.toFixed(2) + "%";
};