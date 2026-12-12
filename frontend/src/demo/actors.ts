import type { Address, Asset, Hex } from "../../../sdk/types";

export const DEMO_ASSET: Asset = { id: "demo-tusd", symbol: "tUSD", decimals: 6 };

export type ActorId = "mock_developer" | "mock_buyer_a" | "mock_buyer_b";

/**
 * The three people the demo is played with. They are deliberately named, not
 * numbered: "mock_buyer_a" on screen reads like a defect, and a visitor has no
 * way to tell A from B. The names are fictional and the amber strip above every
 * screen says so.
 */
export type DemoActor = {
  id: ActorId;
  address: Address;
  addressHex: Hex;
  paymentKeyHash: Hex;
  label: string;
  hint: string;
};

const developerHash = "11".repeat(28);
const buyerAHash = "22".repeat(28);
const buyerBHash = "33".repeat(28);

export const DEMO_ACTORS: Record<ActorId, DemoActor> = {
  mock_developer: {
    id: "mock_developer",
    address: "mock_developer",
    addressHex: `70${developerHash}`,
    paymentKeyHash: developerHash,
    label: "Vista Norte",
    hint: "Desarrolladora de ejemplo. Emite la oferta y aprueba las cesiones.",
  },
  mock_buyer_a: {
    id: "mock_buyer_a",
    address: "mock_buyer_a",
    addressHex: `70${buyerAHash}`,
    paymentKeyHash: buyerAHash,
    label: "María González",
    hint: "Titular de Rojas 1798 y Besares 2300. Paga cuotas y puede ceder su boleto.",
  },
  mock_buyer_b: {
    id: "mock_buyer_b",
    address: "mock_buyer_b",
    addressHex: `70${buyerBHash}`,
    paymentKeyHash: buyerBHash,
    label: "Luciano Méndez",
    hint: "Nuevo comprador. Recibe la propuesta de cesión y acepta las condiciones.",
  },
};

export const DEMO_ACTOR_LIST: DemoActor[] = [
  DEMO_ACTORS.mock_developer,
  DEMO_ACTORS.mock_buyer_a,
  DEMO_ACTORS.mock_buyer_b,
];

export function actorByAddress(address: string): DemoActor | undefined {
  return DEMO_ACTOR_LIST.find((actor) => actor.address === address);
}

export function actorByHex(addressHex: string): DemoActor | undefined {
  return DEMO_ACTOR_LIST.find((actor) => actor.addressHex === addressHex);
}

export function actorByKeyHash(paymentKeyHash: string): DemoActor | undefined {
  return DEMO_ACTOR_LIST.find((actor) => actor.paymentKeyHash === paymentKeyHash);
}

export const OPEN_OFFER_ID = "offer-demo-open";
export const CABALLITO_OFFER_ID = "offer-demo-caballito";
export const ACTIVE_OFFER_ID = "offer-demo-active";
export const DEMO_POSITION_ID = "pos-demo-001";
export const BESARE_POSITION_ID = "pos-demo-002";
export const DEMO_DOCUMENT_ID = "doc-demo-001";
export const BESARE_DOCUMENT_ID = "doc-demo-002";
export const OPEN_DOCUMENT_ID = "doc-demo-open";
export const CABALLITO_DOCUMENT_ID = "doc-demo-caballito";
export const DEMO_REVISION = "mock-utxo-001#0";

export const DEMO_STORAGE_KEY = "cedo-mi-pozo.demo.v1";
export const ADDRESS_STORAGE_KEY = "cedo.auth.addressHex";
export const MODE_STORAGE_KEY = "cedo.mode";
