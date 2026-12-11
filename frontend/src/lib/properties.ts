import type { Locale } from "../i18n/messages";

export type Copy = Record<Locale, string>;

export type PropertyProfile = {
  photo: string;
  name: string;
  specs: Copy;
  street: string;
  mapsQuery: string;
  listed: Copy;
  down: Copy;
  cuota: Copy;
  refuerzo: Copy | null;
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

/** Published off-plan terms for the demo listings. The ledger amounts stay on the SDK. */
export function propertyProfile(reference: string): PropertyProfile {
  const [name] = splitReference(reference);
  if (/rojas/i.test(reference)) return rojas(name);
  if (/besares/i.test(reference)) return besares(name);
  if (/rivera/i.test(reference)) return rivera(name);
  if (/sarmiento|caballito|nuevos aires/i.test(reference)) return caballito(name);
  return {
    photo: "/images/recoleta-balconies.jpg",
    name,
    specs: {
      es: "Buenos Aires",
      en: "Buenos Aires",
      pt: "Buenos Aires",
    },
    street: name,
    mapsQuery: "Buenos Aires",
    listed: { es: "—", en: "—", pt: "—" },
    down: { es: "—", en: "—", pt: "—" },
    cuota: { es: "—", en: "—", pt: "—" },
    refuerzo: null,
    delivery: { es: "—", en: "—", pt: "—" },
    listingUrl: LISTINGS.rojas,
    source: { es: "RE/MAX", en: "RE/MAX", pt: "RE/MAX" },
  };
}

export function copy(locale: Locale, value: Copy): string {
  return value[locale];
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

function rojas(name: string): PropertyProfile {
  return {
    photo: "/images/palermo-residence.jpg",
    name,
    specs: {
      es: "Villa Crespo · 2 amb · 48 m²",
      en: "Villa Crespo · 2 rooms · 48 m²",
      pt: "Villa Crespo · 2 amb · 48 m²",
    },
    street: "Rojas 1798",
    mapsQuery: ROJAS_QUERY,
    listed: { es: "USD 131.000", en: "USD 131,000", pt: "USD 131.000" },
    down: { es: "USD 39.000", en: "USD 39,000", pt: "USD 39.000" },
    cuota: {
      es: "USD 3.070 fijo · sin CAC",
      en: "USD 3,070 fixed · no CAC",
      pt: "USD 3.070 fixo · sem CAC",
    },
    refuerzo: null,
    delivery: { es: "Julio 2028", en: "July 2028", pt: "Julho 2028" },
    listingUrl: LISTINGS.rojas,
    source: { es: "RE/MAX", en: "RE/MAX", pt: "RE/MAX" },
  };
}

function besares(name: string): PropertyProfile {
  return {
    photo: "/images/belgrano-gardens.jpg",
    name,
    specs: {
      es: "Núñez · 2 amb · 68 m² · piso 8",
      en: "Núñez · 2 rooms · 68 m² · floor 8",
      pt: "Núñez · 2 amb · 68 m² · piso 8",
    },
    street: "Besares y Vuelta de Obligado",
    mapsQuery: BESARES_QUERY,
    listed: { es: "USD 210.800", en: "USD 210,800", pt: "USD 210.800" },
    down: { es: "USD 73.780 (35%)", en: "USD 73,780 (35%)", pt: "USD 73.780 (35%)" },
    cuota: {
      es: "50% en 24 cuotas CAC",
      en: "50% in 24 CAC installments",
      pt: "50% em 24 parcelas CAC",
    },
    refuerzo: {
      es: "15% refuerzos semestrales en USD",
      en: "15% semiannual USD top-ups",
      pt: "15% reforços semestrais em USD",
    },
    delivery: { es: "2da mitad 2027", en: "H2 2027", pt: "2º semestre 2027" },
    listingUrl: LISTINGS.besares,
    source: { es: "RE/MAX", en: "RE/MAX", pt: "RE/MAX" },
  };
}

function rivera(name: string): PropertyProfile {
  return {
    photo: "/images/recoleta-balconies.jpg",
    name,
    specs: {
      es: "Belgrano · 2 amb · 66,2 m²",
      en: "Belgrano · 2 rooms · 66.2 m²",
      pt: "Belgrano · 2 amb · 66,2 m²",
    },
    street: "Dr. Pedro Ignacio Rivera 2900",
    mapsQuery: RIVERA_QUERY,
    listed: { es: "USD 177.019 financiado", en: "USD 177,019 financed", pt: "USD 177.019 financiado" },
    down: { es: "USD 70.808", en: "USD 70,808", pt: "USD 70.808" },
    cuota: {
      es: "24 cuotas CAC · ref. USD 3.540",
      en: "24 CAC installments · ref. USD 3,540",
      pt: "24 parcelas CAC · ref. USD 3.540",
    },
    refuerzo: {
      es: "Refuerzos semestrales USD 5.311 CAC",
      en: "Semiannual top-ups USD 5,311 CAC",
      pt: "Reforços semestrais USD 5.311 CAC",
    },
    delivery: { es: "En pozo", en: "Off-plan", pt: "Na planta" },
    listingUrl: LISTINGS.rivera,
    source: { es: "RE/MAX Platino", en: "RE/MAX Platino", pt: "RE/MAX Platino" },
  };
}

function caballito(name: string): PropertyProfile {
  return {
    photo: "/images/palermo-residence.jpg",
    name,
    specs: {
      es: "Caballito · 2 amb · 59 m²",
      en: "Caballito · 2 rooms · 59 m²",
      pt: "Caballito · 2 amb · 59 m²",
    },
    street: "Fragata Sarmiento 62",
    mapsQuery: CABALLITO_QUERY,
    listed: { es: "USD 112.600", en: "USD 112,600", pt: "USD 112.600" },
    down: {
      es: "8% reserva + 30% al boleto",
      en: "8% reservation + 30% at the boleto",
      pt: "8% reserva + 30% no boleto",
    },
    cuota: {
      es: "Saldo en cuotas CAC · 36 meses de obra",
      en: "Balance in CAC installments · 36 months of works",
      pt: "Saldo em parcelas CAC · 36 meses de obra",
    },
    refuerzo: null,
    delivery: { es: "36 meses de obra", en: "36 months of works", pt: "36 meses de obra" },
    listingUrl: LISTINGS.caballito,
    source: {
      es: "Nuevos Aires · RE/MAX Urbana",
      en: "Nuevos Aires · RE/MAX Urbana",
      pt: "Nuevos Aires · RE/MAX Urbana",
    },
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
