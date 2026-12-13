import { PositionContract, type PositionProvider, type SettingsRef } from "devx-hackathon-2026-off-chain";
import type { PaymentQuote, Position, PreparePositionTransactionInput, Session } from "devx-hackathon-2026-sdk/types";
import type { StoredOffer } from "../domain/offers.js";
import type { PositionService, StoredPosition } from "../domain/positions.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import { initialDatum, positionOutput, signingDeadline, signingRole, verifiedPayer, type PositionNetwork } from "./activation.js";
import type { TransactionSessionService } from "./sessionService.js";

export function paymentQuote(position: Position, actor: Session): PaymentQuote {
  if (position.holderAddress !== actor.address) {
    throw new ProtocolErrorImpl("FORBIDDEN", "Only the holder can pay the next installment", false);
  }
  const next = position.installments[position.paidInstallments];
  if (!next || position.status === "PAID_OFF") {
    throw new ProtocolErrorImpl("CONFLICT", "Position is already paid off", false);
  }
  return {
    positionId: position.id,
    revision: position.revision,
    installmentIndex: next.index,
    amount: next.amount,
    asset: position.asset,
    recipientAddress: position.developerAddress,
    outstandingBefore: position.outstandingAmount,
    outstandingAfter: (BigInt(position.outstandingAmount) - BigInt(next.amount)).toString(),
  };
}

export function assertRevision(position: Position, expected: string): void {
  if (position.revision !== expected) {
    throw new ProtocolErrorImpl("STALE_STATE", "The position has changed since it was reviewed", true);
  }
}

export function positionDatum(offer: StoredOffer, position: Position) {
  return {
    ...initialDatum(offer),
    holder: position.holderAddress,
    paidInstallments: BigInt(position.paidInstallments),
    paidAmount: BigInt(position.paidAmount),
    outstandingAmount: BigInt(position.outstandingAmount),
  };
}

export class InstallmentService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly positions: PositionService,
    private readonly sessions: TransactionSessionService,
    private readonly provider: PositionProvider,
    private readonly network: PositionNetwork,
    private readonly settings: SettingsRef,
  ) {}

  async quote(actor: Session, positionId: string) {
    return paymentQuote(await this.positions.get(actor, positionId), actor);
  }

  async prepare(actor: Session, positionId: string, input: PreparePositionTransactionInput) {
    const stored = await this.positions.require(actor, positionId);
    const { position, output } = stored;
    assertRevision(position, input.expectedRevision);
    const quote = paymentQuote(position, actor);
    if (position.pendingTransactionSessionId) {
      const session = await this.sessions.get(actor, position.pendingTransactionSessionId);
      if (session.kind === "PAY_INSTALLMENT") return session;
      throw new ProtocolErrorImpl("CONFLICT", "A different operation is already pending", true);
    }
    const state = await this.repository.read();
    const payer = await verifiedPayer(actor, input, this.provider);
    const utxo = await this.positions.current(stored);
    const datum = positionDatum(state.offers[positionId] as StoredOffer, position);
    const contract = new PositionContract({ payer, network: this.network, provider: this.provider, settings: this.settings });
    const { built } = await contract.payInstallment(utxo, datum, await signingDeadline(this.network, this.provider));
    const successor = positionOutput(built.tx, output.address, output.unit);
    return this.sessions.create(actor, {
      idempotencyKey: `installment:${positionId}:${position.revision}`,
      kind: "PAY_INSTALLMENT", referenceId: positionId,
      unsignedTxCbor: built.tx, txBodyHash: built.txHash,
      requiredKeyHashes: built.signers.keyHashes,
      requiredSignatures: [signingRole(position.holderAddress, "BUYER")],
      feeLovelace: built.fee,
      additionalMinAdaLovelace: built.outputs
        .filter((item) => item.outputIndex !== successor.outputIndex && !built.change.some(
          (change) => change.outputIndex === item.outputIndex))
        .reduce((sum, item) => sum + item.value.lovelace, 0n)
        - (datum.paymentPolicy === "" ? datum.installmentAmount : 0n),
      collateralLovelace: built.collateral?.total ?? 0n,
      review: { kind: "PAY_INSTALLMENT", payment: quote },
      feePayerAddress: actor.address,
      expiresAt: built.validity?.until === undefined ? undefined : new Date(built.validity.until),
    }, (draft, transaction) => {
      const current = (draft.positions[positionId] as StoredPosition).position;
      assertRevision(current, position.revision);
      if (current.pendingTransactionSessionId) {
        throw new ProtocolErrorImpl("CONFLICT", "A transaction is already pending", true);
      }
      current.pendingTransactionSessionId = transaction.id;
      transaction.continuation = { positionId, revision: position.revision, output: successor };
    });
  }
}
