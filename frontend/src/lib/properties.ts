import type { MessageKey } from "../i18n/messages";

export type PropertyProfile = {
  photo: string;
  name: string;
  specsKey: MessageKey;
  specsVars?: Record<string, string | number>;
  street: string;
  mapsQuery: string;
};

const PALERMO_QUERY = "Thames 2450, Palermo, Buenos Aires";
const BELGRANO_QUERY = "Juramento 2148, Belgrano, Buenos Aires";
const FALLBACK_QUERY = "Av. del Libertador 4800, Recoleta, Buenos Aires";

/** Daylight photographs and street context for the property cards. Decorative only. */
export function propertyProfile(reference: string): PropertyProfile {
  const [name, unit] = splitReference(reference);
  if (/palermo/i.test(reference)) {
    return {
      photo: "/images/palermo-residence.jpg",
      name,
      specsKey: "specs.palermo",
      street: "Thames 2450",
      mapsQuery: PALERMO_QUERY,
    };
  }
  if (/belgrano/i.test(reference)) {
    return {
      photo: "/images/belgrano-gardens.jpg",
      name,
      specsKey: "specs.belgrano",
      street: "Juramento 2148",
      mapsQuery: BELGRANO_QUERY,
    };
  }
  return {
    photo: "/images/recoleta-balconies.jpg",
    name,
    specsKey: "specs.fallback",
    specsVars: { place: "Buenos Aires", unit: unit || reference },
    street: unit ? `${name}, ${unit}` : name,
    mapsQuery: FALLBACK_QUERY,
  };
}

export function mapsEmbedSrc(query: string): string {
  const q = query.trim().replace(/\s+/g, "+");
  return `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export function mapsExternalHref(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function splitReference(reference: string): [string, string] {
  const parts = reference.split("·").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[parts.length - 1]];
  return [reference, ""];
}

const OPEN_TRANSFER = new Set([
  "AWAITING_BUYER",
  "AWAITING_DEVELOPER",
  "READY_TO_SIGN",
  "SIGNING",
  "SUBMISSION_UNKNOWN",
  "SUBMITTED",
]);

export function transferNeedsAction(status: string): boolean {
  return OPEN_TRANSFER.has(status);
}

export function positionNeedsAction(
  position: { pendingTransactionSessionId: string | null; nextInstallment: { status: string } | null },
  openTransfer: boolean,
): boolean {
  return openTransfer || Boolean(position.pendingTransactionSessionId) || position.nextInstallment?.status === "OVERDUE";
}
