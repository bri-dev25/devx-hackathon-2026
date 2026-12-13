import type { Amount, Asset } from "../../../sdk/types";

import { formatAmount } from "../lib/money";
import type { LuxLang } from "./strings";

/**
 * Presentation details of each unit that the protocol does not carry.
 *
 * The integration contract has one free-text field, `propertyReference`, and
 * nothing else about the building. Neighbourhood, layout and delivery date are
 * part of the developer's own material, so they live here as local data and are
 * matched to a position by a keyword in its reference. A position whose
 * reference matches nothing still renders — it just shows the reference.
 */
export type UnitLook = {
  key: string;
  /** Lower-case keyword that has to appear in `propertyReference`. */
  match: string;
  name: string;
  hood: string;
  m2: Record<LuxLang, string>;
  deliv?: Record<LuxLang, string>;
  scheme?: Record<LuxLang, string>;
};

export const UNIT_LOOKS: UnitLook[] = [
  {
    key: "rojas",
    match: "rojas",
    name: "Rojas 1798",
    hood: "Villa Crespo",
    m2: { es: "2 amb · 48 m²", en: "2 rooms · 48 m²" },
    deliv: { es: "jul 2028", en: "Jul 2028" },
  },
  {
    key: "besares",
    match: "besares",
    name: "Besares 2300",
    hood: "Núñez",
    m2: { es: "2 amb · 68 m²", en: "2 rooms · 68 m²" },
    deliv: { es: "2da mitad 2027", en: "2nd half 2027" },
    scheme: {
      es: "35% anticipo + 24 cuotas CAC + 15% refuerzos",
      en: "35% down payment + 24 CAC installments + 15% reinforcements",
    },
  },
  {
    key: "rivera",
    match: "rivera",
    name: "Dr. Pedro I. Rivera 2900",
    hood: "Belgrano",
    m2: { es: "2 amb · 66,2 m²", en: "2 rooms · 66.2 m²" },
    scheme: {
      es: "Anticipo USD 70.808 + 24 cuotas CAC",
      en: "Down payment USD 70,808 + 24 CAC installments",
    },
  },
  {
    key: "nuevos",
    match: "fragata",
    name: "Nuevos Aires 5 · Fragata Sarmiento 62",
    hood: "Caballito",
    m2: { es: "2 amb · 59 m²", en: "2 rooms · 59 m²" },
    scheme: {
      es: "8% reserva + 30% boleto + cuotas CAC",
      en: "8% reservation + 30% purchase agreement + CAC installments",
    },
  },
];

/** The look for a reference, or a plain one built from the reference itself. */
export function lookFor(reference: string, lang: LuxLang): UnitLook {
  const lower = reference.toLowerCase();
  const found = UNIT_LOOKS.find((look) => lower.includes(look.match));
  if (found) return found;
  const [name, hood] = reference.split("·").map((piece) => piece.trim());
  return {
    key: reference,
    match: "",
    name: name || reference,
    hood: hood || "",
    m2: { es: "", en: "" },
  };
}

/**
 * What a figure is denominated in, as a person reads it.
 *
 * A contract is written in dollars and settles in a dollar stablecoin; on
 * Preprod that token is issued as `tUSD`, and the network's own unit as
 * `tADA`. The `t` is the ledger's marker for a test issue, not part of the
 * currency, and it does not belong on a price, a balance or an instalment.
 * The symbol the SDK returns is what gets signed either way.
 */
export function displaySymbol(asset: Asset): string {
  return /^t(USD|ADA)$/i.test(asset.symbol) ? asset.symbol.slice(1).toUpperCase() : asset.symbol;
}

/** `USD 131.100` in Spanish, `USD 131,100` in English. */
export function money(amount: Amount, asset: Asset, lang: LuxLang): string {
  const formatted = formatAmount(amount, asset.decimals);
  const whole = formatted.split(",")[0];
  return `${displaySymbol(asset)} ${lang === "es" ? whole : whole.split(".").join(",")}`;
}

/** Basis points as the design writes a percentage: `2%`, `1,5%`. */
export function feePercent(bps: number, lang: LuxLang): string {
  const value = bps / 100;
  const text = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${lang === "es" ? text.replace(".", ",") : text}%`;
}

export function shortAddress(address: string): string {
  if (address.length <= 20) return address;
  return `${address.slice(0, 12)}…${address.slice(-6)}`;
}

export function shortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function formatWhen(iso: string, lang: LuxLang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(lang === "es" ? "es-AR" : "en-US");
}
