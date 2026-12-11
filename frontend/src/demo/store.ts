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
import {
  ACTIVE_OFFER_ID,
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
  schema: 1;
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
  "Referencia: Palermo Residence · 4B",
  "Archivo ficticio. No es un instrumento jurídico ni acredita la propiedad del inmueble.",
].join("\n");

const OPEN_DOCUMENT = [
  "Cedo mi pozo — documento de demostración",
  "Referencia: Belgrano Gardens · 3C",
  "Oferta lista para activar. Archivo ficticio.",
].join("\n");

function specDueDate(index: number): string {
  return new Date(Date.UTC(2027, 1 + index, 1)).toISOString().slice(0, 10);
}

function textDocument(id: string, name: string, text: string, ownerAddress: Address, sha256: string): StoredDocument {
  return {
    ref: { id, name, sha256 },
    dataUrl: bytesToDataUrl(new TextEncoder().encode(text), "text/plain;charset=utf-8"),
    ownerAddress,
  };
}

export async function buildFixtures(): Promise<World> {
  const developer = DEMO_ACTORS.mock_developer.address;
  const buyerA = DEMO_ACTORS.mock_buyer_a.address;
  const terms = Array.from({ length: 40 }, (_, index) => ({
    amount: "2000000000",
    dueDate: specDueDate(index),
  }));
  const activeSha = await sha256Hex(ACTIVE_DOCUMENT);
  const openSha = await sha256Hex(OPEN_DOCUMENT);
  const activeHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: "Palermo Residence · 4B",
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: "100000000000",
      downPayment: "20000000000",
      transferFeeBps: 100,
      documentSha256: activeSha,
      installments: terms,
    }),
  );
  const openHash = await sha256Hex(
    canonicalAgreement({
      propertyReference: "Belgrano Gardens · 3C",
      developerAddress: developer,
      buyerAddress: buyerA,
      assetId: DEMO_ASSET.id,
      totalPrice: "100000000000",
      downPayment: "20000000000",
      transferFeeBps: 100,
      documentSha256: openSha,
      installments: terms,
    }),
  );

  const paidInstallments: Installment[] = terms.map((term, index) => {
    const paid = index < 10;
    return {
      ...term,
      index: index + 1,
      status: paid ? "PAID" : "PENDING",
      paidAt: paid ? new Date(Date.UTC(2026, 6, 1 + index, 15)).toISOString() : null,
      txHash: paid ? `mocktx-${DEMO_POSITION_ID}-cuota-${index + 1}` : null,
    };
  });

  const position: Position = {
    id: DEMO_POSITION_ID,
    revision: DEMO_REVISION,
    pendingTransactionSessionId: null,
    propertyReference: "Palermo Residence · 4B",
    tokenId: "token-pos-demo-001",
    developerAddress: developer,
    holderAddress: buyerA,
    asset: { ...DEMO_ASSET },
    totalPrice: "100000000000",
    paidAmount: "40000000000",
    outstandingAmount: "60000000000",
    paidInstallments: 10,
    totalInstallments: 40,
    nextInstallment: paidInstallments[10],
    status: "ACTIVE",
    agreementHash: activeHash,
    document: { id: DEMO_DOCUMENT_ID, name: "contrato-palermo-4b.txt", sha256: activeSha },
    transferFeeBps: 100,
    installments: paidInstallments,
    payments: [
      {
        kind: "DOWN_PAYMENT",
        amount: "20000000000",
        paidAt: "2026-06-15T15:00:00.000Z",
        txHash: `mocktx-${DEMO_POSITION_ID}-anticipo`,
        installmentIndex: null,
      },
      ...paidInstallments.filter((item) => item.status === "PAID").map((item) => ({
        kind: "INSTALLMENT" as const,
        amount: item.amount,
        paidAt: item.paidAt ?? "2026-07-01T15:00:00.000Z",
        txHash: item.txHash ?? "",
        installmentIndex: item.index,
      })),
    ],
    allowedActions: [],
  };

  const activeOffer: Offer = {
    id: ACTIVE_OFFER_ID,
    propertyReference: "Palermo Residence · 4B",
    buyerAddress: buyerA,
    assetId: DEMO_ASSET.id,
    totalPrice: "100000000000",
    downPayment: "20000000000",
    installments: terms,
    transferFeeBps: 100,
    contractDocumentId: DEMO_DOCUMENT_ID,
    developerAddress: developer,
    asset: { ...DEMO_ASSET },
    document: position.document,
    agreementHash: activeHash,
    status: "ACTIVE",
    shareUrl: `/offers/${ACTIVE_OFFER_ID}?mode=demo`,
    positionId: DEMO_POSITION_ID,
    createdAt: "2026-06-01T15:00:00.000Z",
    allowedActions: [],
    transactionSessionId: null,
  };

  const openOffer: Offer = {
    ...activeOffer,
    id: OPEN_OFFER_ID,
    propertyReference: "Belgrano Gardens · 3C",
    contractDocumentId: OPEN_DOCUMENT_ID,
    document: { id: OPEN_DOCUMENT_ID, name: "contrato-belgrano-3c.txt", sha256: openSha },
    agreementHash: openHash,
    status: "OPEN",
    shareUrl: `/offers/${OPEN_OFFER_ID}?mode=demo`,
    positionId: null,
    createdAt: "2026-12-01T15:00:00.000Z",
    transactionSessionId: null,
  };

  const rich = { lovelace: "50000000000", tusd: "500000000000" };
  return {
    schema: 1,
    session: null,
    sessionAddressHex: null,
    challenges: {},
    documents: {
      [DEMO_DOCUMENT_ID]: textDocument(DEMO_DOCUMENT_ID, "contrato-palermo-4b.txt", ACTIVE_DOCUMENT, developer, activeSha),
      [OPEN_DOCUMENT_ID]: textDocument(OPEN_DOCUMENT_ID, "contrato-belgrano-3c.txt", OPEN_DOCUMENT, developer, openSha),
    },
    offers: {
      [OPEN_OFFER_ID]: openOffer,
      [ACTIVE_OFFER_ID]: activeOffer,
    },
    positions: { [DEMO_POSITION_ID]: position },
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
        if (parsed?.schema === 1 && parsed.offers && parsed.positions) {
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
