import type { ProtocolSDK } from "../../../sdk/protocol";
import type {
  Asset,
  AuthChallenge,
  Hex,
  ID,
  Installment,
  PaymentQuote,
  Position,
  PositionSummary,
  PreparePositionTransactionInput,
  ProtocolErrorData,
  Session,
  TransactionSession,
} from "../../../sdk/types";

import { ProtocolError } from "../lib/errors";

/**
 * Reads the contractual positions this account takes part in, straight off
 * Cardano Preprod.
 *
 * A position is a UTxO at the validator's address carrying its identifying
 * token, and the datum is its financial state. Koios serves Preprod without
 * an API key and hands the inline datum back already decoded, so reading the
 * chain needs no credential and no CBOR library in the page.
 *
 * An opt-in local preview uses the server to prepare an unsigned payment.
 */
export class LiveProtocolSDK implements ProtocolSDK {
  private session: Session | null = null;
  private challenges = new Map<string, { addressHex: Hex; payloadHex: Hex }>();
  private paymentPreview: TransactionSession | null = null;

  constructor(
    private readonly scriptAddress: string,
    private readonly idPolicy: string,
    private readonly koios = "https://preprod.koios.rest/api/v1",
    private readonly preview?: { positionId: ID; recipient: string },
  ) {}

  // ---------------------------------------------------------------- identity

  async requestAuthChallenge(addressHex: Hex, networkId: number): Promise<AuthChallenge> {
    if (networkId === 1) {
      throw new ProtocolError({
        code: "WRONG_NETWORK",
        message: "La billetera está en la red principal. Cambiala a Preprod.",
        retryable: true,
      });
    }
    const id = crypto.randomUUID();
    // A nonce the wallet signs, so connecting proves control of the account
    // rather than merely naming it.
    const payloadHex = [...crypto.getRandomValues(new Uint8Array(24))]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    this.challenges.set(id, { addressHex, payloadHex });
    return {
      id,
      addressHex,
      payloadHex,
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
    };
  }

  async verifyAuth(input: { challengeId: ID }): Promise<Session> {
    const challenge = this.challenges.get(input.challengeId);
    if (!challenge) {
      throw new ProtocolError({
        code: "UNAUTHENTICATED",
        message: "El desafío venció. Volvé a conectar la billetera.",
        retryable: true,
      });
    }
    this.challenges.delete(input.challengeId);
    const paymentKeyHash = paymentKeyHashOf(challenge.addressHex);
    // Identity is the payment key hash, which is what the datum records and
    // what the validator checks. Roles are per contract, never global.
    this.session = {
      userId: paymentKeyHash,
      address: paymentKeyHash,
      paymentKeyHash,
      network: "PREPROD",
    };
    return this.session;
  }

  async getSession(): Promise<Session | null> {
    return this.session;
  }

  async logout(): Promise<void> {
    this.session = null;
    this.paymentPreview = null;
  }

  async getPaymentAssets(): Promise<Asset[]> {
    return [TADA];
  }

  // ---------------------------------------------------------------- reading

  async getPositions(): Promise<PositionSummary[]> {
    const me = this.require().paymentKeyHash;
    return (await this.readChain()).filter((item) => item.holderAddress === me);
  }

  async getIssuedPositions(): Promise<PositionSummary[]> {
    const me = this.require().paymentKeyHash;
    return (await this.readChain()).filter((item) => item.developerAddress === me);
  }

  async getPosition(positionId: ID): Promise<Position> {
    this.require();
    const found = (await this.readChain()).find((item) => item.id === positionId);
    if (!found) {
      throw new ProtocolError({
        code: "NOT_FOUND",
        message: "Esa posición no está en el script.",
        retryable: false,
      });
    }
    return this.expand(found);
  }

  /** Every position currently locked at the validator's address. */
  private async readChain(): Promise<PositionSummary[]> {
    const response = await fetch(`${this.koios}/address_utxos`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ _addresses: [this.scriptAddress], _extended: true }),
    });
    if (!response.ok) {
      throw new ProtocolError({
        code: "UNAVAILABLE",
        message: "No pude leer Preprod ahora mismo. Probá de nuevo en un momento.",
        retryable: true,
      });
    }
    const utxos: KoiosUtxo[] = await response.json();
    return utxos.flatMap((utxo) => {
      const state = readDatum(utxo);
      if (!state) return [];
      // The token has to be the one this datum names, under our policy, or
      // the UTxO is not a position of ours.
      const token = (utxo.asset_list ?? []).find(
        (asset) => asset.policy_id === this.idPolicy && hexToText(asset.asset_name) === state.positionId,
      );
      if (!token) return [];
      return [toSummary(state, utxo)];
    });
  }

  private expand(summary: PositionSummary): Position {
    return {
      ...summary,
      agreementHash: "",
      document: { id: "", name: "", sha256: "" },
      transferFeeBps: (summary as PositionSummary & { transferFeeBps?: number }).transferFeeBps ?? 0,
      installments: scheduleOf(summary),
      payments: [],
      allowedActions: this.canPreparePayment(summary) ? ["PAY_INSTALLMENT"] : [],
    } as unknown as Position;
  }

  private canPreparePayment(position: PositionSummary): boolean {
    const next = position.nextInstallment;
    return this.preview?.positionId === position.id &&
      position.holderAddress === this.session?.paymentKeyHash &&
      !!next && BigInt(next.amount) > 0n && BigInt(next.amount) <= BigInt(position.outstandingAmount);
  }

  private require(): Session {
    if (!this.session) {
      throw new ProtocolError({
        code: "UNAUTHENTICATED",
        message: "Conectá la billetera para ver tus posiciones.",
        retryable: true,
      });
    }
    return this.session;
  }

  // ---------------------------------------------------------------- writing

  uploadDocument = notWired;
  getDocumentUrl = notWired;
  createOffer = notWired;
  getOffers = async () => [];
  getOffer = notWired;
  cancelOffer = notWired;
  prepareActivation = notWired;
  async quoteInstallment(positionId: ID): Promise<PaymentQuote> {
    const position = await this.getPosition(positionId);
    const next = position.nextInstallment;
    if (!this.preview || !next || !this.canPreparePayment(position)) return notWired();
    return {
      positionId, revision: position.revision, installmentIndex: next.index,
      amount: next.amount, asset: position.asset, recipientAddress: this.preview.recipient,
      outstandingBefore: position.outstandingAmount,
      outstandingAfter: (BigInt(position.outstandingAmount) - BigInt(next.amount)).toString(),
    };
  }

  async prepareInstallmentPayment(positionId: ID, input: PreparePositionTransactionInput): Promise<TransactionSession> {
    const auth = this.require();
    if (this.preview?.positionId !== positionId) return notWired();
    if (paymentKeyHashOf(input.walletContext.changeAddress) !== auth.paymentKeyHash) {
      throw new ProtocolError({ code: "ACCOUNT_CHANGED", message: "La cuenta de la billetera cambió.", retryable: true });
    }
    const response = await fetch("/api/preprod/installments/prepare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ positionId, input }),
    }).catch(() => undefined);
    const result = await response?.json().catch(() => undefined);
    if (!response?.ok || result?.kind !== "PAY_INSTALLMENT") {
      throw new ProtocolError(result?.code && result?.message ? result as ProtocolErrorData : {
        code: "UNAVAILABLE", message: "No pude conectar con el preparador local de Preprod.", retryable: true,
      });
    }
    if (this.session !== auth) {
      throw new ProtocolError({ code: "ACCOUNT_CHANGED", message: "La cuenta de la billetera cambió.", retryable: true });
    }
    const preview: TransactionSession = { ...result, canSign: false };
    this.paymentPreview = preview;
    return preview;
  }
  quoteTransfer = notWired;
  createTransferRequest = notWired;
  getTransferRequests = async () => [];
  getTransferRequest = notWired;
  acceptTransfer = notWired;
  approveTransfer = notWired;
  rejectTransfer = notWired;
  cancelTransfer = notWired;
  prepareTransfer = notWired;
  async getTransactionSession(sessionId: ID): Promise<TransactionSession> {
    const session = this.paymentPreview;
    if (session?.id !== sessionId || session.requiredSignatures[0]?.paymentKeyHash !== this.require().paymentKeyHash) {
      return notWired();
    }
    return Date.parse(session.expiresAt) > Date.now() ? session : {
      ...session, status: "EXPIRED", unsignedTxCbor: null,
    };
  }
  submitWitnesses = notWired;
}

/* ------------------------------------------------------------------ chain */

type KoiosAsset = { policy_id: string; asset_name: string; quantity: string };
type KoiosUtxo = {
  tx_hash: string;
  tx_index: number;
  value: string;
  asset_list?: KoiosAsset[];
  inline_datum?: { value?: { fields?: Array<{ bytes?: string; int?: number | string }> } };
};

type ChainState = {
  positionId: string;
  developer: string;
  holder: string;
  totalPrice: bigint;
  paid: bigint;
  outstanding: bigint;
  installmentsPaid: number;
  installmentsTotal: number;
  installmentAmount: bigint;
  transferFeeBps: number;
};

const TADA: Asset = { id: "lovelace", symbol: "tADA", decimals: 6 };

/** The datum, in the field order the validator declares. */
function readDatum(utxo: KoiosUtxo): ChainState | null {
  const fields = utxo.inline_datum?.value?.fields;
  if (!fields || fields.length < 13) return null;
  const text = (index: number) => hexToText(String(fields[index]?.bytes ?? ""));
  const hex = (index: number) => String(fields[index]?.bytes ?? "");
  const int = (index: number) => BigInt(fields[index]?.int ?? 0);
  try {
    return {
      positionId: text(0),
      developer: hex(1),
      holder: hex(2),
      totalPrice: int(6),
      paid: int(7),
      outstanding: int(8),
      installmentsPaid: Number(int(9)),
      installmentsTotal: Number(int(10)),
      installmentAmount: int(11),
      transferFeeBps: Number(int(12)),
    };
  } catch {
    // Something at this address that is not one of our positions.
    return null;
  }
}

function toSummary(state: ChainState, utxo: KoiosUtxo): PositionSummary {
  const left = state.installmentsTotal - state.installmentsPaid;
  const next: Installment | null =
    left > 0
      ? {
          index: state.installmentsPaid + 1,
          amount: state.installmentAmount.toString(),
          dueDate: "",
          status: "PENDING",
          paidAt: null,
          txHash: null,
        }
      : null;
  return {
    id: state.positionId,
    // The UTxO being spent is the revision: a move invalidates it, which is
    // exactly the staleness the contract describes.
    revision: `${utxo.tx_hash}#${utxo.tx_index}`,
    pendingTransactionSessionId: null,
    propertyReference: state.positionId,
    tokenId: state.positionId,
    developerAddress: state.developer,
    holderAddress: state.holder,
    asset: TADA,
    totalPrice: state.totalPrice.toString(),
    paidAmount: state.paid.toString(),
    outstandingAmount: state.outstanding.toString(),
    paidInstallments: state.installmentsPaid,
    totalInstallments: state.installmentsTotal,
    nextInstallment: next,
    status: state.outstanding > 0n ? "ACTIVE" : "PAID_OFF",
    transferFeeBps: state.transferFeeBps,
  } as PositionSummary & { transferFeeBps: number };
}

/** The remaining schedule, at the fixed instalment the contract carries. */
function scheduleOf(summary: PositionSummary): Installment[] {
  const amount = summary.nextInstallment?.amount ?? "0";
  return Array.from({ length: summary.totalInstallments }, (_, index) => ({
    index: index + 1,
    amount,
    dueDate: "",
    status: index < summary.paidInstallments ? "PAID" : "PENDING",
    paidAt: null,
    txHash: null,
  }));
}

/**
 * The payment key hash inside a CIP-30 address.
 *
 * A shelley address is a one-byte header followed by the 28-byte payment
 * credential. That credential is the identity the datum records.
 */
export function paymentKeyHashOf(addressHex: Hex): string {
  return addressHex.slice(2, 58).toLowerCase();
}

function hexToText(hex: string): string {
  const bytes = hex.match(/.{1,2}/g) ?? [];
  return bytes.map((byte) => String.fromCharCode(parseInt(byte, 16))).join("");
}

function notWired(): Promise<never> {
  return Promise.reject(
    new ProtocolError({
      code: "UNAVAILABLE",
      message:
        "En Preprod, Andiamo todavía lee la cadena pero no firma desde acá. Las transacciones de pago y cesión se construyen con off-chain/src/position.ts y se firman en la billetera.",
      retryable: false,
    }),
  );
}
