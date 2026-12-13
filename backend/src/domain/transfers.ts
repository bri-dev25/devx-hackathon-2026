import { randomUUID } from "node:crypto";
import { Address, CredentialType } from "@meshsdk/core-cst";
import type { CreateTransferRequestInput, Position, Session, TransferAction, TransferRequest } from "devx-hackathon-2026-sdk/types";
import { grantDocumentParticipant } from "../documents/service.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import { assertRevision } from "../transactions/installments.js";
import type { PositionService, StoredPosition } from "./positions.js";

export type StoredTransfer = Omit<TransferRequest, "allowedActions">;
const terminal = new Set(["COMPLETED", "REJECTED", "CANCELLED", "STALE"]);

export function transferQuote(position: Position, actor: Session, input: CreateTransferRequestInput) {
  if (position.holderAddress !== actor.address) throw forbidden();
  assertRevision(position, input.expectedRevision);
  try {
    const address = Address.fromBech32(input.newBuyerAddress);
    const payment = address.getProps().paymentPart;
    if (!input.newBuyerAddress.startsWith("addr_test1") || address.toBech32() !== input.newBuyerAddress ||
        address.getNetworkId() !== 0 || payment?.type !== CredentialType.KeyHash ||
        [position.holderAddress, position.developerAddress].some((party) =>
          Address.fromBech32(party).getProps().paymentPart?.hash === payment.hash)) throw new Error();
  } catch {
    throw new ProtocolErrorImpl("INVALID_INPUT", "Use a distinct testnet payment address", false);
  }
  if (typeof input.transferPrice !== "string" || !/^[1-9][0-9]{0,19}$/.test(input.transferPrice)) {
    throw new ProtocolErrorImpl("INVALID_INPUT", "Transfer price must be a positive integer", false);
  }
  const price = BigInt(input.transferPrice);
  const fee = price * BigInt(position.transferFeeBps) / 10_000n;
  return {
    revision: position.revision, transferPrice: price.toString(), developerFee: fee.toString(),
    sellerProceeds: (price - fee).toString(), buyerPayment: price.toString(),
    outstandingAmount: position.outstandingAmount, paidAmount: position.paidAmount,
    remainingInstallments: position.installments.slice(position.paidInstallments), asset: position.asset,
  };
}

function project(request: StoredTransfer, actor: Session): TransferRequest {
  const isBuyer = request.newBuyerAddress === actor.address;
  const isDeveloper = request.developerAddress === actor.address;
  const isSeller = request.sellerAddress === actor.address;
  const allowedActions: TransferAction[] = [];
  if (request.status === "AWAITING_BUYER" && isBuyer) allowedActions.push("ACCEPT");
  if (request.status === "AWAITING_DEVELOPER" && isDeveloper) allowedActions.push("APPROVE");
  if (["AWAITING_DEVELOPER", "READY_TO_SIGN"].includes(request.status) && isDeveloper) allowedActions.push("REJECT");
  if (["AWAITING_BUYER", "AWAITING_DEVELOPER", "READY_TO_SIGN"].includes(request.status) && isSeller) allowedActions.push("CANCEL");
  if (request.status === "READY_TO_SIGN" && isBuyer) allowedActions.push("START_SETTLEMENT");
  if (request.status === "SIGNING") allowedActions.push("SIGN_SETTLEMENT");
  return { ...request, allowedActions };
}

function participant(request: StoredTransfer, actor: Session) {
  return [request.sellerAddress, request.newBuyerAddress, request.developerAddress].includes(actor.address);
}

function forbidden() {
  return new ProtocolErrorImpl("FORBIDDEN", "Transfer access denied", false);
}

export class TransferService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly positions: PositionService,
    private readonly frontendOrigin: string,
  ) {}

  async quote(actor: Session, input: CreateTransferRequestInput) {
    return transferQuote(await this.positions.get(actor, input.positionId), actor, input);
  }

  async create(actor: Session, input: CreateTransferRequestInput) {
    const position = await this.positions.get(actor, input.positionId);
    const quote = transferQuote(position, actor, input);
    return this.repository.update((state) => {
      const current = (state.positions[position.id] as StoredPosition).position;
      assertRevision(current, quote.revision);
      if (Object.values(state.transfers).some((value) => {
        const request = value as StoredTransfer;
        return request.positionId === position.id && request.quote.revision === quote.revision && !terminal.has(request.status);
      })) throw new ProtocolErrorImpl("CONFLICT", "This position already has an active transfer", false);
      const id = randomUUID();
      const request: StoredTransfer = {
        id, positionId: position.id, propertyReference: position.propertyReference,
        sellerAddress: actor.address, newBuyerAddress: input.newBuyerAddress,
        developerAddress: position.developerAddress, quote, status: "AWAITING_BUYER",
        buyerAccepted: false, developerApproved: false,
        shareUrl: new URL(`/transfers/${id}`, this.frontendOrigin).href,
        transactionSessionId: null, createdAt: new Date().toISOString(),
      };
      grantDocumentParticipant(state, position.document.id, request.newBuyerAddress);
      state.transfers[id] = request;
      return project(request, actor);
    });
  }

  async list(actor: Session) {
    const state = await this.repository.read();
    return (Object.values(state.transfers) as StoredTransfer[])
      .filter((request) => participant(request, actor)).map((request) => project(request, actor));
  }

  async get(actor: Session, id: string) {
    return project(this.require(await this.repository.read(), actor, id), actor);
  }

  async change(actor: Session, id: string, action: "ACCEPT" | "APPROVE" | "REJECT" | "CANCEL") {
    const request = await this.get(actor, id);
    if (!request.allowedActions.includes(action)) throw forbidden();
    if (action === "ACCEPT" || action === "APPROVE") {
      // The developer is already a participant in the position.
      const state = await this.repository.read();
      const stored = state.positions[request.positionId] as StoredPosition;
      await this.positions.current(stored);
    }
    return this.repository.update((state) => {
      const current = this.require(state, actor, id);
      if (!project(current, actor).allowedActions.includes(action)) throw forbidden();
      const position = (state.positions[current.positionId] as StoredPosition).position;
      assertRevision(position, current.quote.revision);
      if (action === "ACCEPT") {
        current.buyerAccepted = true;
        current.status = "AWAITING_DEVELOPER";
      } else if (action === "APPROVE") {
        current.developerApproved = true;
        current.status = "READY_TO_SIGN";
      } else {
        current.status = action === "REJECT" ? "REJECTED" : "CANCELLED";
      }
      return project(current, actor);
    });
  }

  private require(state: ProtocolState, actor: Session, id: string) {
    if (!Object.hasOwn(state.transfers, id)) throw new ProtocolErrorImpl("NOT_FOUND", "Transfer not found", false);
    const request = state.transfers[id] as StoredTransfer;
    if (!participant(request, actor)) throw forbidden();
    return request;
  }
}
