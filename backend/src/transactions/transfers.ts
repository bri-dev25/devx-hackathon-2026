import { prepareDeployedTransfer, type PositionProvider } from "devx-hackathon-2026-off-chain";
import type { PreparePositionTransactionInput, Session } from "devx-hackathon-2026-sdk/types";
import type { PositionService, StoredPosition } from "../domain/positions.js";
import type { StoredTransfer, TransferService } from "../domain/transfers.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import { deployedReference, paymentKeyHash, positionOutput, signingDeadline, signingRole, verifiedPayer, walletFunding } from "./activation.js";
import { assertRevision } from "./installments.js";
import type { TransactionSessionService } from "./sessionService.js";

export class TransferSettlementService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly transfers: TransferService,
    private readonly positions: PositionService,
    private readonly sessions: TransactionSessionService,
    private readonly provider: PositionProvider,
    private readonly validitySeconds = 1200,
  ) {}

  async prepare(actor: Session, id: string, input: PreparePositionTransactionInput) {
    const request = await this.transfers.get(actor, id);
    if (request.transactionSessionId) return this.sessions.get(actor, request.transactionSessionId);
    if (!request.allowedActions.includes("START_SETTLEMENT")) {
      throw new ProtocolErrorImpl("FORBIDDEN", "Only the approved buyer can prepare settlement", false);
    }
    const state = await this.repository.read();
    const stored = state.positions[request.positionId] as StoredPosition;
    const { position, output } = stored;
    assertRevision(position, input.expectedRevision);
    assertRevision(position, request.quote.revision);
    if (position.pendingTransactionSessionId) throw pending();
    const payer = await verifiedPayer(actor, input, this.provider);
    await this.positions.current(stored);
    const deadline = await signingDeadline(this.provider, this.validitySeconds);
    const built = await prepareDeployedTransfer({ provider: this.provider }, {
      ...walletFunding(payer), ...deployedReference(output.unit, position.revision),
      sellerAddress: request.sellerAddress, developerAddress: request.developerAddress,
      newHolder: paymentKeyHash(request.newBuyerAddress), price: BigInt(request.quote.transferPrice),
      preprodInvalidHereafter: deadline.slot,
    });
    const successor = positionOutput(built.tx, output.address, output.unit);
    return this.sessions.create(actor, {
      idempotencyKey: `transfer:${id}`,
      kind: "TRANSFER_POSITION", referenceId: id,
      unsignedTxCbor: built.tx, txBodyHash: built.txHash,
      requiredKeyHashes: built.requiredKeyHashes,
      requiredSignatures: [
        signingRole(request.developerAddress, "DEVELOPER"),
        signingRole(request.sellerAddress, "SELLER"),
        signingRole(request.newBuyerAddress, "BUYER"),
      ],
      feeLovelace: built.fee,
      additionalMinAdaLovelace: 0n,
      collateralLovelace: built.collateral,
      review: {
        kind: "TRANSFER_POSITION", requestId: id, quote: request.quote,
        sellerAddress: request.sellerAddress, newBuyerAddress: request.newBuyerAddress,
        developerAddress: request.developerAddress,
      },
      feePayerAddress: actor.address,
      expiresAt: deadline.expiresAt,
    }, (draft, transaction) => {
      const current = (draft.positions[position.id] as StoredPosition).position;
      assertRevision(current, position.revision);
      const transfer = draft.transfers[id] as StoredTransfer;
      if (current.pendingTransactionSessionId || transfer.status !== "READY_TO_SIGN") throw pending();
      transfer.status = "SIGNING";
      transfer.transactionSessionId = transaction.id;
      current.pendingTransactionSessionId = transaction.id;
      transaction.continuation = { positionId: position.id, revision: position.revision, output: successor };
    });
  }
}

function pending(): ProtocolErrorImpl {
  return new ProtocolErrorImpl("CONFLICT", "Another transaction is pending or this transfer changed", true);
}
