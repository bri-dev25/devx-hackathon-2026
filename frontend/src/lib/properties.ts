import type { Locale } from "../i18n/messages";

export type Copy = Record<Locale, string>;

/**
 * The single illustrative sample the public landing uses for its preview card.
 *
 * Nothing in the operating app reads this. Inside the app, the only property
 * information on screen is the reference the developer wrote (see
 * [`property.ts`](property.ts)) — no photographs, no listing database and no
 * commercial association this product is not party to.
 *
 * Kept deliberately small: a name, one line of specification, a neutral source
 * label and the illustration file. No money: every figure in the app comes from
 * the SDK, and the landing's preview numbers are written into the landing
 * itself and marked as an example.
 */
export type PropertyProfile = {
  photo: string;
  name: string;
  specs: Copy;
  /** Who published the unit, in the abstract. Never a real agency's name. */
  source: Copy;
};

export function propertyProfile(_reference: string): PropertyProfile {
  return {
    photo: "/images/belgrano-gardens.jpg",
    name: "Rojas 1798",
    specs: {
      es: "Villa Crespo · 2 amb · 48 m²",
      en: "Villa Crespo · 2 rooms · 48 m²",
      pt: "Villa Crespo · 2 amb · 48 m²",
    },
    source: {
      es: "Ficha de la desarrolladora",
      en: "Developer's own listing",
      pt: "Ficha da incorporadora",
    },
  };
}

export function copy(locale: Locale, value: Copy): string {
  return value[locale];
}
