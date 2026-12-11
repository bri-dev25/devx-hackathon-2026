/**
 * Editorial presentation only. Money, ownership, and permissions stay on the SDK.
 * Streets below are illustrative labels for the two demo fixtures, not chain data
 * and not a developer brand.
 */

export type BuildingArt = "palermo" | "belgrano" | "generic";

export type PropertyLook = {
  art: BuildingArt;
  image: string;
  plan: string;
  neighborhood: string | null;
  city: string | null;
  address: string | null;
  mapsQuery: string | null;
  mapsHref: string | null;
  embedUrl: string | null;
  rooms: number | null;
  floor: number | null;
};

const BARRIOS = [
  "Palermo",
  "Belgrano",
  "Recoleta",
  "Nuñez",
  "Nunez",
  "Caballito",
  "Almagro",
  "Colegiales",
  "Chacarita",
  "Flores",
  "Barracas",
  "Retiro",
  "Boedo",
];

type Known = { art: BuildingArt; rooms?: number; address: string; neighborhood: string; mapsQuery: string };

const KNOWN: Record<string, Known> = {
  "palermo residence · 4b": {
    art: "palermo",
    rooms: 2,
    address: "Thames 2450, Palermo, CABA",
    neighborhood: "Palermo",
    mapsQuery: "Thames 2450, Palermo, Buenos Aires",
  },
  "belgrano gardens · 3c": {
    art: "belgrano",
    rooms: 3,
    address: "Virrey del Pino 2100, Belgrano, CABA",
    neighborhood: "Belgrano",
    mapsQuery: "Belgrano, Buenos Aires",
  },
};

// Local copies of daylight apartment photographs (balconies, not illustrations):
// palermo — Marina de Lagos waterfront flats, CC BY-SA 4.0, Wikimedia Commons.
// belgrano — Velo Apartments, Minneapolis, CC BY-SA 2.0, Wikimedia Commons.
// generic — Solstice on the Park, Chicago, CC BY-SA 4.0, Wikimedia Commons.
const PHOTOS: Record<BuildingArt, string> = {
  palermo: "/images/palermo-residence.jpg",
  belgrano: "/images/belgrano-gardens.jpg",
  generic: "/images/generic-residence.jpg",
};

/** Keyless Google Maps embed. The query is presentation metadata, not a chain field. */
export function mapsEmbedUrl(query: string): string {
  const q = encodeURIComponent(query).replaceAll("%20", "+");
  return `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export function mapsSearchUrl(query: string): string {
  const q = encodeURIComponent(query).replaceAll("%20", "+");
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function unitOf(reference: string): string | null {
  const parts = reference.split("·");
  const unit = parts.length > 1 ? parts[parts.length - 1].trim() : "";
  return unit || null;
}

function floorOf(unit: string | null): number | null {
  if (!unit) return null;
  const match = /^(\d{1,2})/.exec(unit);
  if (!match) return null;
  const floor = Number(match[1]);
  return floor > 0 ? floor : null;
}

function barrioIn(reference: string): string | null {
  const haystack = normalize(reference);
  for (const barrio of BARRIOS) {
    if (haystack.includes(normalize(barrio))) return barrio === "Nunez" ? "Nuñez" : barrio;
  }
  return null;
}

function artFor(neighborhood: string | null, known: Known | undefined): BuildingArt {
  if (known) return known.art;
  if (neighborhood && normalize(neighborhood) === "belgrano") return "belgrano";
  if (neighborhood && normalize(neighborhood) === "palermo") return "palermo";
  return "generic";
}

export function propertyLook(reference: string): PropertyLook {
  const known = KNOWN[normalize(reference)];
  const neighborhood = known?.neighborhood ?? barrioIn(reference);
  const art = artFor(neighborhood, known);
  const address = known?.address ?? null;
  const mapsQuery = known?.mapsQuery ?? (neighborhood ? `${neighborhood}, Buenos Aires` : null);
  return {
    art,
    image: PHOTOS[art],
    plan: `/plans/${art}.svg`,
    neighborhood,
    city: neighborhood ? "CABA" : null,
    address,
    mapsQuery,
    mapsHref: mapsQuery ? mapsSearchUrl(mapsQuery) : null,
    embedUrl: mapsQuery ? mapsEmbedUrl(mapsQuery) : null,
    rooms: known?.rooms ?? null,
    floor: floorOf(unitOf(reference)),
  };
}

export function isChainTxHash(value: string): boolean {
  return /^[0-9a-f]{64}$/i.test(value);
}

export function preprodExplorerUrl(txHash: string): string {
  return `https://preprod.cardanoscan.io/transaction/${txHash}`;
}

export function shortAddress(value: string): string {
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

const OPEN_TRANSFER = new Set([
  "AWAITING_BUYER",
  "AWAITING_DEVELOPER",
  "READY_TO_SIGN",
  "SIGNING",
  "SUBMISSION_UNKNOWN",
  "SUBMITTED",
]);

export function isOpenTransfer(status: string): boolean {
  return OPEN_TRANSFER.has(status);
}
