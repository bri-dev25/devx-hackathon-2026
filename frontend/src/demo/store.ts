import type {
  Address,
  AuthChallenge,
  DocumentRef,
  Installment,
  Offer,
  Position,
  Session,
  TransactionSession,
  TransferRequest,
} from "../../../sdk/types";

import { ProtocolError } from "../lib/errors";
import { canonicalAgreement } from "./agreement";
import { addMonths } from "../lib/dates";
import {
  ACTIVE_OFFER_ID,
  BESARE_DOCUMENT_ID,
  BESARE_POSITION_ID,
  CABALLITO_DOCUMENT_ID,
  CABALLITO_OFFER_ID,
  DEMO_ACTORS,
  DEMO_ASSET,
  DEMO_DOCUMENT_ID,
  DEMO_POSITION_ID,
  DEMO_REVISION,
  DEMO_STORAGE_KEY,
  OPEN_DOCUMENT_ID,
  OPEN_OFFER_ID,
  type ActorId,
} from "./actors";
import { bytesToDataUrl, sha256Hex } from "../lib/hash";

export type DemoFault =
  | "INSUFFICIENT_FUNDS"
  | "TRANSACTION_EXPIRED"
  | "STALE_STATE"
  | "FORBIDDEN"
  | "SUBMISSION_UNKNOWN";

export type StoredWitness = {
  paymentKeyHash: string;
  witnessesCbor: string;
};

export type StoredTransaction = TransactionSession & {
  readyAt: number | null;
  witnesses: StoredWitness[];
  effectsApplied: boolean;
  holdUnknown: boolean;
};

export type StoredDocument = {
  ref: DocumentRef;
  dataUrl: string;
  ownerAddress: Address;
};

export type World = {
  schema: 2;
  session: Session | null;
  sessionAddressHex: string | null;
  challenges: Record<string, { challenge: AuthChallenge; networkId: number; used: boolean }>;
  documents: Record<string, StoredDocument>;
  offers: Record<string, Offer>;
  positions: Record<string, Position>;
  transfers: Record<string, TransferRequest>;
  transactions: Record<string, StoredTransaction>;
  selectedActorId: ActorId;
  balances: Record<string, { lovelace: string; tusd: string }>;
};

export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function memoryStorage(): KeyValueStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

export function browserStorage(): KeyValueStorage {
  if (typeof localStorage === "undefined") return memoryStorage();
  return localStorage;
}

const ACTIVE_DOCUMENT = [
  "Cedo mi pozo — documento de demostración",
  "Referencia: Rojas 1798 · Villa Crespo",
  "Archivo ficticio. No es un instrumento jurídico ni acredita la propiedad del inmueble.",
].join("\n");

const BESARE_DOCUMENT = [
  "Cedo mi pozo — documento de demostración",
  "Referencia: Besares 2300 · Núñez",
  "Archivo ficticio. No es un instrumento jurídico ni acredita la propiedad del inmueble.",
].join("\n");

const OPEN_DOCUMENT = [
  "Cedo mi pozo — documento de demostración",
  "Referencia: Dr. Pedro Ignacio Rivera 2900 · Belgrano",
  "Oferta lista para activar. Archivo ficticio.",
].join("\n");

const CABALLITO_DOCUMENT = [
  "Cedo mi pozo — documento de demostración",
  "Referencia: Fragata Sarmiento 62 · Caballito",
  "Oferta lista para activar. Archivo ficticio.",
].join("\n");

const MICRO = 1_000_000n;

function usd(whole: bigint): string {
  return (whole * MICRO).toString();
}

function equalTerms(start: string, count: number, totalMicro: bigint): { amount: string; dueDate: string }[] {
  const base = totalMicro / BigInt(count);
  const extra = totalMicro % BigInt(count);
  return Array.from({ length: count }, (_, index) => ({
    amount: (index === count - 1 ? base + extra : base).toString(),
    dueDate: addMonths(start, index),
  }));
}

function fixedTerms(start: string, count: number, each: bigint): { amount: string; dueDate: string }[] {
  return Array.from({ length: count }, (_, index) => ({
    amount: (each * MICRO).toString(),
    dueDate: addMonths(start, index),
  }));
}

function markPaid(
  terms: { amount: string; dueDate: string }[],
  paidCount: number,
  positionId: string,
): Installment[] {
  return terms.map((term, index) => {
    const paid = index < paidCount;
    return {
      ...term,
      index: index + 1,
      status: paid ? "PAID" : "PENDING",
      paidAt: paid ? new Date(Date.UTC(2026, 0, 15 + index, 15)).toISOString() : null,
      txHash: paid ? `mocktx-${positionId}-cuota-${index + 1}` : null,
    };
  });
}

function positionFrom(input: {
  id: string;
  revision: string;
  reference: string;
  developer: Address;
  holder: Address;
  total: string;
  paid: string;
  down: string;
  paidCount: number;
  installments: Installment[];
  hash: string;
  document: { id: string; name: string; sha256: string };
}): Position {
  const outstanding = (BigInt(input.total) - BigInt(input.paid)).toString();
  return {
    id: input.id,
    revision: input.revision,
    pendingTransactionSessionId: null,
    propertyReference: input.reference,
    tokenId: `token-${input.id}`,
    developerAddress: input.developer,
    holderAddress: input.holder,
    asset: { ...DEMO_ASSET },
    totalPrice: input.total,
    paidAmount: input.paid,
    outstandingAmount: outstanding,
    paidInstallments: input.paidCount,
    totalInstallments: input.installments.length,
    nextInstallment: input.installments[input.paidCount] ?? null,
    status: "ACTIVE",
    agreementHash: input.hash,
    document: input.document,
    transferFeeBps: 100,
    installments: input.installments,
    payments: [
      {
        kind: "DOWN_PAYMENT",
        amount: input.down,
        paidAt: "2026-01-10T15:00:00.000Z",
        txHash: `mocktx-${input.id}-anticipo`,
        installmentIndex: null,
      },
      ...input.installments.filter((item) => item.status === "PAID").map((item) => ({
        kind: "INSTALLMENT" as const,
        amount: item.amount,
        paidAt: item.paidAt ?? "2026-02-01T15:00:00.000Z",
        txHash: item.txHash ?? "",
        installmentIndex: item.index,
      })),
    ],
    allowedActions: [],
  };
}

function textDocument(id: string, name: string, text: string, ownerAddress: Address, sha256: string): StoredDocument {
  return {
    ref: { id, name, sha256 },
    dataUrl: bytesToDataUrl(new TextEncoder().encode(text), "text/plain;charset=utf-8"),
    ownerAddress,
  };
}

const ROJAS_REF = "Rojas 1798 · Villa Crespo";
const BESARE_REF = "Besares 2300 · Núñez";
const RIVERA_REF = "Dr. Pedro Ignacio Rivera 2900 · Belgrano";
const CABALLITO_REF = "Fragata Sarmiento 62 · Caballito";

export async function buildFixtures(): Promise<World> {
  const developer = DEMO_ACTORS.mock_developer.address;
  const buyerA = DEMO_ACTORS.mock_buyer_a.address;
  const rojasTerms = fixedTerms("2026-01-01", 30, 3070n);
  const rojasDown = usd(39000n);
  const rojasTotal = usd(131100n);
  const rojasPaid = usd(75840n);
  const besaresTerms = equalTerms("2026-04-01", 24, 105400n * MICRO);
  const besaresDown = usd(73780n);
  const besaresTotal = usd(210800n);
  const besaresPaid = (73780n * MICRO + (105400n * MICRO / 24n) * 9n).toString();
  const riveraCuotas = fixedTerms("2027-03-01", 24, 3540n);
  const riveraRefuerzos = [
    ...fixedTerms("2027-09-01", 3, 5311n),
    { amount: usd(5318n), dueDate: addMonths("2027-09-01", 3) },
  ];
  const riveraTerms = [...riveraCuotas, ...riveraRefuerzos];
  const riveraDown = usd(70808n);
  const riveraTotal = usd(177019n);
  const caballitoTerms = equalTerms("2027-04-01", 36, 69812n * MICRO);
  const caballitoDown = usd(42788n);
  const caballitoTotal = usd(112600n);

  const activeSha = await sha256Hex(ACTIVE_DOCUMENT);
  const besaresSha = await sha256Hex(BESARE_DOCUMENT);
  const openSha = await sha256Hex(OPEN_DOCUMENT);
  const caballitoSha = await sha256Hex(CABALLITO_DOCUMENT);
  const activeHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: ROJAS_REF,
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: rojasTotal,
      downPayment: rojasDown,
      transferFeeBps: 100,
      documentSha256: activeSha,
      installments: rojasTerms,
    }),
  );
  const besaresHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: BESARE_REF,
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: besaresTotal,
      downPayment: besaresDown,
      transferFeeBps: 100,
      documentSha256: besaresSha,
      installments: besaresTerms,
    }),
  );
  const openHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: RIVERA_REF,
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: riveraTotal,
      downPayment: riveraDown,
      transferFeeBps: 100,
      documentSha256: openSha,
      installments: riveraTerms,
    }),
  );
  const caballitoHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: CABALLITO_REF,
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: caballitoTotal,
      downPayment: caballitoDown,
      transferFeeBps: 100,
      documentSha256: caballitoSha,
      installments: caballitoTerms,
    }),
  );

  const rojasInstallments = markPaid(rojasTerms, 12, DEMO_POSITION_ID);
  const besaresInstallments = markPaid(besaresTerms, 9, BESARE_POSITION_ID);

  const position = positionFrom({
    id: DEMO_POSITION_ID,
    revision: DEMO_REVISION,
    reference: ROJAS_REF,
    developer,
    holder: buyerA,
    total: rojasTotal,
    paid: rojasPaid,
    down: rojasDown,
    paidCount: 12,
    installments: rojasInstallments,
    hash: activeHash,
    document: { id: DEMO_DOCUMENT_ID, name: "contrato-rojas-1798.txt", sha256: activeSha },
  });
  const besares = positionFrom({
    id: BESARE_POSITION_ID,
    revision: "mock-utxo-002#0",
    reference: BESARE_REF,
    developer,
    holder: buyerA,
    total: besaresTotal,
    paid: besaresPaid,
    down: besaresDown,
    paidCount: 9,
    installments: besaresInstallments,
    hash: besaresHash,
    document: { id: BESARE_DOCUMENT_ID, name: "contrato-besares-2300.txt", sha256: besaresSha },
  });

  const activeOffer: Offer = {
    id: ACTIVE_OFFER_ID,
    propertyReference: ROJAS_REF,
    buyerAddress: buyerA,
    assetId: DEMO_ASSET.id,
    totalPrice: rojasTotal,
    downPayment: rojasDown,
    installments: rojasTerms,
    transferFeeBps: 100,
    contractDocumentId: DEMO_DOCUMENT_ID,
    developerAddress: developer,
    asset: { ...DEMO_ASSET },
    document: position.document,
    agreementHash: activeHash,
    status: "ACTIVE",
    shareUrl: `/offers/${ACTIVE_OFFER_ID}?mode=demo`,
    positionId: DEMO_POSITION_ID,
    createdAt: "2026-01-15T15:00:00.000Z",
    allowedActions: [],
    transactionSessionId: null,
  };

  const openOffer: Offer = {
    ...activeOffer,
    id: OPEN_OFFER_ID,
    propertyReference: RIVERA_REF,
    totalPrice: riveraTotal,
    downPayment: riveraDown,
    installments: riveraTerms,
    contractDocumentId: OPEN_DOCUMENT_ID,
    document: { id: OPEN_DOCUMENT_ID, name: "contrato-rivera-2900.txt", sha256: openSha },
    agreementHash: openHash,
    status: "OPEN",
    shareUrl: `/offers/${OPEN_OFFER_ID}?mode=demo`,
    positionId: null,
    createdAt: "2026-12-01T15:00:00.000Z",
    transactionSessionId: null,
  };

  const caballitoOffer: Offer = {
    ...openOffer,
    id: CABALLITO_OFFER_ID,
    propertyReference: CABALLITO_REF,
    totalPrice: caballitoTotal,
    downPayment: caballitoDown,
    installments: caballitoTerms,
    contractDocumentId: CABALLITO_DOCUMENT_ID,
    document: { id: CABALLITO_DOCUMENT_ID, name: "contrato-sarmiento-62.txt", sha256: caballitoSha },
    agreementHash: caballitoHash,
    shareUrl: `/offers/${CABALLITO_OFFER_ID}?mode=demo`,
    createdAt: "2026-11-20T15:00:00.000Z",
  };

  const rich = { lovelace: "50000000000", tusd: "500000000000" };
  return {
    schema: 2,
    session: null,
    sessionAddressHex: null,
    challenges: {},
    documents: {
      [DEMO_DOCUMENT_ID]: textDocument(DEMO_DOCUMENT_ID, "contrato-rojas-1798.txt", ACTIVE_DOCUMENT, developer, activeSha),
      [BESARE_DOCUMENT_ID]: textDocument(BESARE_DOCUMENT_ID, "contrato-besares-2300.txt", BESARE_DOCUMENT, developer, besaresSha),
      [OPEN_DOCUMENT_ID]: textDocument(OPEN_DOCUMENT_ID, "contrato-rivera-2900.txt", OPEN_DOCUMENT, developer, openSha),
      [CABALLITO_DOCUMENT_ID]: textDocument(CABALLITO_DOCUMENT_ID, "contrato-sarmiento-62.txt", CABALLITO_DOCUMENT, developer, caballitoSha),
    },
    offers: {
      [OPEN_OFFER_ID]: openOffer,
      [CABALLITO_OFFER_ID]: caballitoOffer,
      [ACTIVE_OFFER_ID]: activeOffer,
    },
    positions: { [DEMO_POSITION_ID]: position, [BESARE_POSITION_ID]: besares },
    transfers: {},
    transactions: {},
    selectedActorId: "mock_developer",
    balances: {
      [DEMO_ACTORS.mock_developer.address]: { ...rich },
      [DEMO_ACTORS.mock_buyer_a.address]: { ...rich },
      [DEMO_ACTORS.mock_buyer_b.address]: { ...rich },
    },
  };
}

export class DemoStore {
  readonly ready: Promise<void>;
  private faultValue: DemoFault | null = null;
  private rejectValue = false;
  private readonly listeners = new Set<() => void>();
  private world: World | null = null;
  private chain: Promise<unknown> = Promise.resolve();

  get fault(): DemoFault | null {
    return this.faultValue;
  }

  set fault(value: DemoFault | null) {
    this.faultValue = value;
    this.emit();
  }

  get rejectNextSignature(): boolean {
    return this.rejectValue;
  }

  set rejectNextSignature(value: boolean) {
    this.rejectValue = value;
    this.emit();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly key = DEMO_STORAGE_KEY,
  ) {
    this.ready = this.bootstrap();
  }

  get current(): World {
    if (!this.world) throw new Error("El estado demo todavía no está listo");
    return this.world;
  }

  async exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      await this.ready;
      const snapshot = structuredClone(this.world);
      try {
        const result = await fn();
        this.persist();
        return result;
      } catch (error) {
        if (error instanceof ProtocolError && error.commitState) this.persist();
        else this.world = snapshot;
        throw error;
      }
    });
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async reset(): Promise<void> {
    await this.exclusive(async () => {
      this.fault = null;
      this.rejectNextSignature = false;
      this.world = await buildFixtures();
    });
  }

  private async bootstrap(): Promise<void> {
    const raw = this.storage.getItem(this.key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as World;
        if (parsed?.schema === 2 && parsed.offers && parsed.positions) {
          this.world = parsed;
          return;
        }
      } catch {
        // Rebuild fixtures when the saved demo state cannot be read.
      }
    }
    this.world = await buildFixtures();
    this.persist();
  }

  private persist(): void {
    if (!this.world) return;
    this.storage.setItem(this.key, JSON.stringify(this.world));
  }
}

let shared: DemoStore | null = null;

export function getSharedDemoStore(): DemoStore {
  if (!shared) shared = new DemoStore(browserStorage());
  return shared;
}
