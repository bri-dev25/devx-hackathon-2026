import type { PositionProvider } from "devx-hackathon-2026-off-chain";
import type { StoredOffer } from "../domain/offers.js";
import { activationPosition, type StoredPosition } from "../domain/positions.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { StoredTransactionSession } from "../transactions/sessionService.js";
import { currentPositionOutput, matchesPositionOutput, revisionOf } from "./positionRepository.js";
import type { StoredTransfer } from "../domain/transfers.js";
import { grantDocumentParticipant } from "../documents/service.js";

const confirmable = new Set(["READY", "SUBMISSION_UNKNOWN", "SUBMITTED"]);

export class Reconciler {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly provider: Pick<PositionProvider, "fetchAddressUTxOs" | "fetchTxInfo" | "fetchBlockInfo">,
    private readonly devnetSlotTime?: (slot: number) => number | Promise<number>,
  ) {}

  async reconcile(sessionId: string): Promise<void> {
    const state = await this.repository.read();
    if (!Object.hasOwn(state.transactionSessions, sessionId)) return;
    const candidate = state.transactionSessions[sessionId] as StoredTransactionSession;
    const expected = candidate.activation ?? candidate.continuation;
    if (!expected || !confirmable.has(candidate.status)) return;
    const { output } = expected;
    const observed = await currentPositionOutput(this.provider, output);
    if (!matchesPositionOutput(observed, output, candidate.txBodyHash)) return;
    const tx = await this.provider.fetchTxInfo(candidate.txBodyHash);
    if (!tx || tx.validContract === false) return;
    let timestamp: number;
    if (tx.block) {
      const seconds = tx.blockTime ?? (await this.provider.fetchBlockInfo(tx.block)).time;
      timestamp = Number(seconds) * 1_000;
    } else if (this.devnetSlotTime && /^[0-9]+$/.test(tx.slot) && Number.isSafeInteger(Number(tx.slot))) {
      // Some Yaci Store versions expose the transaction's slot, but omit its
      // block hash. The exact live output has already been verified above.
      timestamp = await this.devnetSlotTime(Number(tx.slot));
    } else {
      return;
    }
    if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > 8.64e15) return;
    const paidAt = new Date(timestamp).toISOString();
    await this.repository.update((draft) => {
      const session = draft.transactionSessions[sessionId] as StoredTransactionSession;
      if (!confirmable.has(session.status)) return;
      if (session.continuation) {
        const position = draft.positions[session.continuation.positionId] as StoredPosition;
        if (position.position.revision !== session.continuation.revision ||
            position.position.pendingTransactionSessionId !== sessionId) return;
        if (session.review.kind === "PAY_INSTALLMENT") {
          const { payment } = session.review;
          const term = position.position.installments[payment.installmentIndex - 1];
          term.status = "PAID";
          term.paidAt = paidAt;
          term.txHash = session.txBodyHash;
          position.position.paidInstallments = payment.installmentIndex;
          position.position.paidAmount = (BigInt(position.position.paidAmount) + BigInt(payment.amount)).toString();
          position.position.outstandingAmount = payment.outstandingAfter;
          position.position.status = payment.outstandingAfter === "0" ? "PAID_OFF" : "ACTIVE";
          position.position.payments.push({
            kind: "INSTALLMENT", amount: payment.amount, paidAt,
            txHash: session.txBodyHash, installmentIndex: payment.installmentIndex,
          });
        }
        if (session.review.kind === "TRANSFER_POSITION") {
          const transfer = draft.transfers[session.referenceId] as StoredTransfer;
          transfer.status = "COMPLETED";
          position.position.holderAddress = transfer.newBuyerAddress;
          grantDocumentParticipant(draft, position.position.document.id, transfer.newBuyerAddress);
        }
        position.position.revision = revisionOf(session.txBodyHash, output.outputIndex);
        position.position.pendingTransactionSessionId = null;
        position.output = output;
        position.txHash = session.txBodyHash;
      } else {
      const offer = draft.offers[session.referenceId] as StoredOffer | undefined;
      if (!offer || offer.transactionSessionId !== session.id || offer.status !== "ACTIVATING") return;
      const position = activationPosition(offer, candidate.txBodyHash, output, paidAt);
      const stored: StoredPosition = { position, output, txHash: candidate.txBodyHash };
      draft.positions[position.id] = stored;
      offer.status = "ACTIVE";
      offer.positionId = position.id;
      }
      session.status = "CONFIRMED";
      session.txHash = session.txBodyHash;
      session.error = null;
    });
  }
}
