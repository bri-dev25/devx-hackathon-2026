import type { PositionProvider } from "devx-hackathon-2026-off-chain";
import type { Position, PositionSummary, Session } from "devx-hackathon-2026-sdk/types";
import { currentPositionOutput, matchesPositionOutput, revisionOf, type ChainOutput } from "../chain/positionRepository.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { PositionOutput } from "../transactions/activation.js";
import type { StoredOffer } from "./offers.js";
import type { StoredTransfer } from "./transfers.js";

export type StoredPosition = {
  position: Position;
  output: PositionOutput;
  txHash: string;
};

export function activationPosition(offer: StoredOffer, txHash: string, output: PositionOutput, paidAt: string): Position {
  const installments = offer.installments.map((term, index) => ({
    ...term, index: index + 1, status: "PENDING" as const, paidAt: null, txHash: null,
  }));
  return {
    id: offer.id,
    revision: revisionOf(txHash, output.outputIndex),
    pendingTransactionSessionId: null,
    propertyReference: offer.propertyReference,
    tokenId: output.unit,
    developerAddress: offer.developerAddress,
    holderAddress: offer.buyerAddress,
    asset: offer.asset,
    totalPrice: offer.totalPrice,
    paidAmount: offer.downPayment,
    outstandingAmount: (BigInt(offer.totalPrice) - BigInt(offer.downPayment)).toString(),
    paidInstallments: 0,
    totalInstallments: installments.length,
    nextInstallment: installments[0] ?? null,
    status: "ACTIVE",
    agreementHash: offer.agreementHash,
    document: offer.document,
    transferFeeBps: offer.transferFeeBps,
    installments,
    payments: BigInt(offer.downPayment) > 0n
      ? [{ kind: "DOWN_PAYMENT", amount: offer.downPayment, paidAt, txHash, installmentIndex: null }]
      : [],
    allowedActions: [],
  };
}

export class PositionService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly provider: Pick<PositionProvider, "fetchAddressUTxOs">,
  ) {}

  async current(stored: StoredPosition): Promise<ChainOutput> {
    const observed = await currentPositionOutput(this.provider, stored.output);
    if (!observed || !matchesPositionOutput(observed, stored.output, stored.txHash)) {
      throw new ProtocolErrorImpl("STALE_STATE", "Position changed on-chain. Refresh after reconciliation.", true);
    }
    return observed;
  }

  async list(actor: Session, role: "holder" | "developer" = "holder"): Promise<PositionSummary[]> {
    const state = await this.repository.read();
    const positions = Object.values(state.positions) as StoredPosition[];
    return Promise.all(positions.filter(({ position }) =>
      (role === "holder" ? position.holderAddress : position.developerAddress) === actor.address)
      .map(async (stored) => {
        await this.current(stored);
        const { installments, payments, allowedActions, agreementHash, document, transferFeeBps, ...summary } =
          this.project(stored.position, actor);
        return summary;
      }));
  }

  async get(actor: Session, id: string): Promise<Position> {
    return this.project((await this.require(actor, id)).position, actor);
  }

  async require(actor: Session, id: string): Promise<StoredPosition> {
    const state = await this.repository.read();
    const stored = Object.hasOwn(state.positions, id) ? state.positions[id] as StoredPosition : undefined;
    if (!stored) throw new ProtocolErrorImpl("NOT_FOUND", "Position not found", false);
    const { position } = stored;
    const invited = (Object.values(state.transfers) as StoredTransfer[]).some((request) =>
      request.positionId === id && request.newBuyerAddress === actor.address &&
      request.quote.revision === position.revision &&
      ["AWAITING_BUYER", "AWAITING_DEVELOPER", "READY_TO_SIGN", "SIGNING"].includes(request.status));
    if (position.holderAddress !== actor.address && position.developerAddress !== actor.address && !invited) {
      throw new ProtocolErrorImpl("FORBIDDEN", "Position access denied", false);
    }
    await this.current(stored);
    return stored;
  }

  private project(position: Position, actor: Session): Position {
    const today = new Date().toISOString().slice(0, 10);
    const installments = position.installments.map((term) =>
      term.status !== "PAID" && term.dueDate < today ? { ...term, status: "OVERDUE" as const } : term);
    return {
      ...position,
      installments,
      nextInstallment: installments[position.paidInstallments] ?? null,
      allowedActions: position.holderAddress === actor.address && !position.pendingTransactionSessionId
        ? position.status === "ACTIVE" ? ["PAY_INSTALLMENT", "CREATE_TRANSFER"] : ["CREATE_TRANSFER"]
        : [],
    };
  }
}
