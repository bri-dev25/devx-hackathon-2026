const BUENOS_AIRES = "America/Argentina/Buenos_Aires";

export function isoDateInBuenosAires(epochMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUENOS_AIRES,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(epochMs));
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

/** Calendar months on a YYYY-MM-DD date. Day 31 clamps to the target month. */
export function addMonths(isoDate: string, months: number): string {
  if (!isIsoDate(isoDate) || !Number.isInteger(months)) {
    throw new Error("Fecha inválida");
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = Math.min(day, lastDay);
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clamped)).toISOString().slice(0, 10);
}

export type DateLocale = "es" | "en" | "pt";

function dateTag(locale: DateLocale): string {
  if (locale === "en") return "en-US";
  if (locale === "pt") return "pt-BR";
  return "es-AR";
}

export function formatIsoDate(isoDate: string, locale: DateLocale = "es"): string {
  if (!isIsoDate(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (locale === "en") {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }
  return new Intl.DateTimeFormat(dateTag(locale), {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatMonthYear(isoDate: string, locale: DateLocale = "es"): string {
  if (!isIsoDate(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(dateTag(locale), {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatTimestamp(iso: string, locale: DateLocale = "es"): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Intl.DateTimeFormat(dateTag(locale), {
    timeZone: BUENOS_AIRES,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(ms));
}
