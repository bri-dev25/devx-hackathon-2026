import type { Locale } from "../i18n/messages";

export type Copy = Record<Locale, string>;

/**
 * Presentation facts about the building behind a position: the photograph, the
 * neighbourhood and the public listing it is modelled on.
 *
 * Deliberately no money. Price, down payment, instalment value and progress all
 * come from the SDK, because those are contract terms the ledger enforces. The
 * published listings use CAC indexation and semi-annual top-ups, which contract
 * v2.1 does not model (fixed instalments, see docs/DECISIONS.md D09), so quoting
 * them next to an SDK figure would imply the protocol supports terms it does not.
 */
export type PropertyProfile = {
  photo: string;
  name: string;
  specs: Copy;
  street: string;
  mapsQuery: string;
  /** Asking price of the public listing. Reference only; never a position balance. */
  listed: Copy;
  delivery: Copy;
  listingUrl: string;
  source: Copy;
};

const ROJAS_QUERY = "Rojas 1798, Villa Crespo, Buenos Aires";
const BESARES_QUERY = "Besares y Vuelta de Obligado, Núñez, Buenos Aires";
const RIVERA_QUERY = "Dr. Pedro Ignacio Rivera 2900, Belgrano, Buenos Aires";
const CABALLITO_QUERY = "Fragata Sarmiento 62, Caballito, Buenos Aires";

const LISTINGS = {
  rojas: "https://www.remax.com.ar/listings/venta-en-pozo-dos-ambientes-c-balcon-villa-crespo",
  besares: "https://www.remax.com.ar/listings/venta-depto-2-ambientes-nunez-emprendimiento-pozo-2",
  rivera: "https://www.remax.com.ar/listings/venta-departamento-2-amb-amenities-belgrano-pozo-1",
  caballito: "https://www.remax.com.ar/listings/venta-en-pozo-2-amb-balcon-amenities-caballito-1",
} as const;

const REMAX: Copy = { es: "RE/MAX", en: "RE/MAX", pt: "RE/MAX" };

/** Published off-plan listings used as references. Ledger amounts stay on the SDK. */
export function propertyProfile(reference: string): PropertyProfile {
  const [name] = splitReference(reference);
  if (/rojas/i.test(reference)) return rojas(name);
  if (/besares/i.test(reference)) return besares(name);
  if (/rivera/i.test(reference)) return rivera(name);
  if (/sarmiento|caballito|nuevos aires/i.test(reference)) return caballito(name);
  return {
    photo: "/images/belgrano-gardens.jpg",
    name,
    specs: { es: "Buenos Aires", en: "Buenos Aires", pt: "Buenos Aires" },
    street: name,
    mapsQuery: "Buenos Aires",
    listed: { es: "—", en: "—", pt: "—" },
    delivery: { es: "—", en: "—", pt: "—" },
    listingUrl: LISTINGS.rojas,
    source: REMAX,
  };
}

export function copy(locale: Locale, value: Copy): string {
  return value[locale];
}

export function mapsEmbedSrc(query: string): string {
  const q = query.trim().replace(/s+/g, "+");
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

function rojas(name: string): PropertyProfile {
  return {
    photo: "/images/belgrano-gardens.jpg",
    name,
    specs: {
      es: "Villa Crespo · 2 amb · 48 m²",
      en: "Villa Crespo · 2 rooms · 48 m²",
      pt: "Villa Crespo · 2 amb · 48 m²",
    },
    street: "Rojas 1798",
    mapsQuery: ROJAS_QUERY,
    listed: { es: "USD 131.000", en: "USD 131,000", pt: "USD 131.000" },
    delivery: { es: "Julio 2028", en: "July 2028", pt: "Julho 2028" },
    listingUrl: LISTINGS.rojas,
    source: REMAX,
  };
}

function besares(name: string): PropertyProfile {
  return {
    photo: "/images/recoleta-balconies.jpg",
    name,
    specs: {
      es: "Núñez · 2 amb · 68 m² · piso 8",
      en: "Núñez · 2 rooms · 68 m² · floor 8",
      pt: "Núñez · 2 amb · 68 m² · piso 8",
    },
    street: "Besares y Vuelta de Obligado",
    mapsQuery: BESARES_QUERY,
    listed: { es: "USD 210.800", en: "USD 210,800", pt: "USD 210.800" },
    delivery: { es: "2da mitad 2027", en: "H2 2027", pt: "2º semestre 2027" },
    listingUrl: LISTINGS.besares,
    source: REMAX,
  };
}

function rivera(name: string): PropertyProfile {
  return {
    photo: "/images/belgrano-gardens.jpg",
    name,
    specs: {
      es: "Belgrano · 2 amb · 66,2 m²",
      en: "Belgrano · 2 rooms · 66.2 m²",
      pt: "Belgrano · 2 amb · 66,2 m²",
    },
    street: "Dr. Pedro Ignacio Rivera 2900",
    mapsQuery: RIVERA_QUERY,
    listed: { es: "USD 177.019", en: "USD 177,019", pt: "USD 177.019" },
    delivery: { es: "En pozo", en: "Off-plan", pt: "Na planta" },
    listingUrl: LISTINGS.rivera,
    source: { es: "RE/MAX Platino", en: "RE/MAX Platino", pt: "RE/MAX Platino" },
  };
}

function caballito(name: string): PropertyProfile {
  return {
    photo: "/images/recoleta-balconies.jpg",
    name,
    specs: {
      es: "Caballito · 2 amb · 59 m²",
      en: "Caballito · 2 rooms · 59 m²",
      pt: "Caballito · 2 amb · 59 m²",
    },
    street: "Fragata Sarmiento 62",
    mapsQuery: CABALLITO_QUERY,
    listed: { es: "USD 112.600", en: "USD 112,600", pt: "USD 112.600" },
    delivery: { es: "36 meses de obra", en: "36 months of works", pt: "36 meses de obra" },
    listingUrl: LISTINGS.caballito,
    source: { es: "RE/MAX Urbana", en: "RE/MAX Urbana", pt: "RE/MAX Urbana" },
  };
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
