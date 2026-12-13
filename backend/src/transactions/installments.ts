import { prepareDeployedInstallment, type PositionProvider } from "devx-hackathon-2026-off-chain";
import type { PaymentQuote, Position, PreparePositionTransactionInput, Session } from "devx-hackathon-2026-sdk/types";
import type { PositionService, StoredPosition } from "../domain/positions.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import { deployedReference, positionOutput, signingDeadline, signingRole, verifiedPayer, walletFunding } from "./activation.js";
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

export class InstallmentService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly positions: PositionService,
    private readonly sessions: TransactionSessionService,
    private readonly provider: PositionProvider,
    private readonly validitySeconds = 1200,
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
    const payer = await verifiedPayer(actor, input, this.provider);
    await this.positions.current(stored);
    const deadline = await signingDeadline(this.provider, this.validitySeconds);
    const built = await prepareDeployedInstallment({ provider: this.provider }, {
      ...walletFunding(payer), ...deployedReference(output.unit, position.revision),
      developerAddress: position.developerAddress,
      preprodInvalidHereafter: deadline.slot,
    });
    const successor = positionOutput(built.tx, output.address, output.unit);
    return this.sessions.create(actor, {
      idempotencyKey: `installment:${positionId}:${position.revision}`,
      kind: "PAY_INSTALLMENT", referenceId: positionId,
      unsignedTxCbor: built.tx, txBodyHash: built.txHash,
      requiredKeyHashes: built.requiredKeyHashes,
      requiredSignatures: [signingRole(position.holderAddress, "BUYER")],
      feeLovelace: built.fee,
      additionalMinAdaLovelace: 0n,
      collateralLovelace: built.collateral,
      review: { kind: "PAY_INSTALLMENT", payment: quote },
      feePayerAddress: actor.address,
      expiresAt: deadline.expiresAt,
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
