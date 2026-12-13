import type { Amount } from "../../../sdk/types";

/** Format an integer smallest-unit amount. Thousands use "." and decimals ",". */
export function formatAmount(amount: Amount, decimals: number): string {
  if (!/^\d+$/.test(amount) || !Number.isInteger(decimals) || decimals < 0) return amount;
  const padded = amount.padStart(decimals + 1, "0");
  const splitAt = padded.length - decimals;
  const wholeRaw = decimals === 0 ? padded : padded.slice(0, splitAt);
  const fracRaw = decimals === 0 ? "" : padded.slice(splitAt);
  const whole = wholeRaw.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const frac = fracRaw.replace(/0+$/, "");
  return frac ? `${whole},${frac}` : whole;
}

/**
 * Parse a major-unit entry into smallest units.
 * Comma is the decimal separator. Dots are thousands separators when a comma
 * is present, or when the value is grouped as 1.000 / 20.000 / 1.000.000.
 * A single dot otherwise marks decimals (100.50).
 */
export function parseMajorUnits(input: string, decimals: number): Amount | null {
  if (!Number.isInteger(decimals) || decimals < 0) return null;
  const trimmed = input.trim().replace(/\s+/g, "");
  if (!trimmed || trimmed.startsWith("-")) return null;

  let whole: string;
  let frac: string;
  if (trimmed.includes(",")) {
    const pieces = trimmed.split(",");
    if (pieces.length !== 2) return null;
    whole = pieces[0].replace(/\./g, "");
    frac = pieces[1];
  } else if (/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
    whole = trimmed.replace(/\./g, "");
    frac = "";
  } else if (trimmed.includes(".")) {
    const pieces = trimmed.split(".");
    if (pieces.length !== 2) return null;
    whole = pieces[0];
    frac = pieces[1];
  } else {
    whole = trimmed;
    frac = "";
  }

  if (!/^\d+$/.test(whole) || (frac !== "" && !/^\d+$/.test(frac))) return null;
  if (frac.length > decimals) return null;
  const combined = `${whole}${frac.padEnd(decimals, "0")}`.replace(/^0+(?=\d)/, "");
  return combined;
}

/** Percent with up to two decimals, returned as basis points (1% = 100). */
export function parseFeePercent(input: string): number | null {
  const trimmed = input.trim().replace("%", "").replace(".", ",");
  if (!trimmed) return null;
  const pieces = trimmed.split(",");
  if (pieces.length > 2) return null;
  const whole = pieces[0];
  const frac = pieces[1] ?? "";
  if (!/^\d+$/.test(whole) || (frac !== "" && !/^\d{1,2}$/.test(frac))) return null;
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(bps) || bps > 10_000) return null;
  return bps;
}

export function formatFeeBps(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const frac = Math.abs(bps % 100);
  if (frac === 0) return `${whole}%`;
  return `${whole},${String(frac).padStart(2, "0")}%`;
}

export function sumAmounts(amounts: readonly Amount[]): Amount {
  return amounts.reduce((total, amount) => total + BigInt(amount), 0n).toString();
}

/** Argentine grouping by default. English swaps the separators for display only. */
export function formatAmountForLocale(amount: Amount, decimals: number, locale: "es" | "en" | "pt"): string {
  const formatted = formatAmount(amount, decimals);
  if (locale !== "en") return formatted;
  return formatted.replaceAll(".", "#").replaceAll(",", ".").replaceAll("#", ",");
}

/** Display width only. The ratio is computed in integers; the result is not money. */
export function ratioPercent(part: Amount, total: Amount): number {
  if (!/^\d+$/.test(part) || !/^\d+$/.test(total) || total === "0") return 0;
  const hundredths = (BigInt(part) * 10_000n) / BigInt(total);
  return Number(hundredths) / 100;
}

export function formatRatio(part: Amount, total: Amount, locale: "es" | "en" | "pt" = "es"): string {
  const value = ratioPercent(part, total);
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  const localized = locale === "en" ? text : text.replace(".", ",");
  return `${localized}%`;
}

export const ADA_DISPLAY = { id: "lovelace", symbol: "ADA", decimals: 6 } as const;

/**
 * Display formatter for financial figures.
 *
 * `formatAmount` is exact: it prints every decimal the SDK sent, which is right
 * for a schedule row but produces things like "113.304,999994" on a metric tile.
 * This rounds to `maxFractionDigits` (2 by default) for display only, in integer
 * arithmetic — the caller keeps the exact `Amount` and still sends that to the SDK.
 */
export function formatAmountDisplay(
  amount: Amount,
  decimals: number,
  locale: "es" | "en" | "pt" = "es",
  maxFractionDigits = 2,
): string {
  if (!/^\d+$/.test(amount) || !Number.isInteger(decimals) || decimals < 0) return amount;
  if (decimals <= maxFractionDigits) return formatAmountForLocale(amount, decimals, locale);

  // Round half-up at the cut point without ever going through a float.
  const drop = decimals - maxFractionDigits;
  const divisor = 10n ** BigInt(drop);
  const value = BigInt(amount);
  const remainder = value % divisor;
  let rounded = value / divisor;
  if (remainder * 2n >= divisor) rounded += 1n;

  return formatAmountForLocale(rounded.toString(), maxFractionDigits, locale);
}

/** True when `formatAmountDisplay` had to hide precision the SDK sent. */
export function isRounded(amount: Amount, decimals: number, maxFractionDigits = 2): boolean {
  if (!/^\d+$/.test(amount) || decimals <= maxFractionDigits) return false;
  return BigInt(amount) % 10n ** BigInt(decimals - maxFractionDigits) !== 0n;
}
