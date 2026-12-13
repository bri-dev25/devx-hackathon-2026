import { randomUUID } from "node:crypto";

import { Address, AddressType, CredentialType } from "@meshsdk/core-cst";
import type {
  Asset,
  CreateOfferInput,
  Offer,
  OfferAction,
  Session,
} from "devx-hackathon-2026-sdk/types";

import type { DocumentService } from "../documents/service.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import { agreementHashV1 } from "./canonicalAgreement.js";

export type StoredOffer = Omit<Offer, "allowedActions">;

type OfferOptions = {
  asset: Asset;
  publicBaseUrl: string;
  now?: () => Date;
  id?: () => string;
};

export class OfferService {
  private readonly now: () => Date;
  private readonly id: () => string;
  private readonly baseUrl: string;

  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly documents: DocumentService,
    private readonly options: OfferOptions,
  ) {
    this.now = options.now ?? (() => new Date());
    this.id = options.id ?? (() => `offer_${randomUUID()}`);
    this.baseUrl = options.publicBaseUrl.replace(/\/$/, "");
  }

  async create(session: Session, input: CreateOfferInput): Promise<Offer> {
    const terms = validateTerms(input, session.address, this.options.asset);
    const document = await this.documents.get(
      session,
      terms.contractDocumentId,
    );
    const id = this.id();
    const stored: StoredOffer = {
      ...terms,
      id,
      developerAddress: session.address,
      asset: structuredClone(this.options.asset),
      document,
      agreementHash: agreementHashV1(terms, session.address, document.sha256),
      status: "OPEN",
      shareUrl: `${this.baseUrl}/offers/${encodeURIComponent(id)}`,
      positionId: null,
      createdAt: this.now().toISOString(),
      transactionSessionId: null,
    };

    await this.repository.update((state) => {
      if (state.offers[id]) {
        throw new ProtocolErrorImpl("CONFLICT", "Offer ID already exists", false);
      }
      this.documents.grantAccessInState(
        state,
        session,
        document.id,
        terms.buyerAddress,
      );
      state.offers[id] = stored;
    });
    return project(stored, session);
  }

  async list(session: Session): Promise<Offer[]> {
    const state = await this.repository.read();
    return Object.values(state.offers)
      .map((value) => value as StoredOffer)
      .filter(
        (offer) =>
          offer.developerAddress === session.address ||
          offer.buyerAddress === session.address,
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((offer) => project(offer, session));
  }

  async get(session: Session, offerId: string): Promise<Offer> {
    const state = await this.repository.read();
    const offer = state.offers[offerId] as StoredOffer | undefined;
    if (!offer) throw notFound();
    assertParticipant(offer, session);
    return project(offer, session);
  }

  async cancel(session: Session, offerId: string): Promise<Offer> {
    const offer = await this.repository.update((state) => {
      const current = state.offers[offerId] as StoredOffer | undefined;
      if (!current) throw notFound();
      if (current.developerAddress !== session.address) {
        throw new ProtocolErrorImpl("FORBIDDEN", "Only the developer can cancel", false);
      }
      if (current.status !== "OPEN") {
        throw new ProtocolErrorImpl(
          "CONFLICT",
          "Only an open offer can be cancelled",
          false,
        );
      }
      current.status = "CANCELLED";
      return structuredClone(current);
    });
    return project(offer, session);
  }
}

function validateTerms(
  input: CreateOfferInput,
  developerAddress: string,
  asset: Asset,
): CreateOfferInput {
  const propertyReference = input.propertyReference.trim();
  if (!propertyReference) fail("propertyReference", "Property reference is required");
  if (input.buyerAddress === developerAddress) {
    fail("buyerAddress", "Buyer must differ from developer");
  }
  assertPreprodPaymentAddress(input.buyerAddress);
  if (input.assetId !== asset.id) fail("assetId", "Payment asset is not allowed");
  const total = amount(input.totalPrice, "totalPrice", false);
  const down = amount(input.downPayment, "downPayment", true);
  if (input.installments.length === 0) {
    fail("installments", "At least one installment is required");
  }
  let previousDate = "";
  let installmentAmount: bigint | undefined;
  let installmentTotal = 0n;
  const installments = input.installments.map((installment, index) => {
    const currentAmount = amount(
      installment.amount,
      `installments.${index}.amount`,
      false,
    );
    if (installmentAmount !== undefined && currentAmount !== installmentAmount) {
      fail("installments", "All installments must have the same amount");
    }
    installmentAmount = currentAmount;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(installment.dueDate)) {
      fail(`installments.${index}.dueDate`, "Due date must use YYYY-MM-DD");
    }
    const parsed = new Date(`${installment.dueDate}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== installment.dueDate) {
      fail(`installments.${index}.dueDate`, "Due date is invalid");
    }
    if (previousDate && installment.dueDate <= previousDate) {
      fail("installments", "Installment due dates must increase strictly");
    }
    previousDate = installment.dueDate;
    installmentTotal += currentAmount;
    return { amount: currentAmount.toString(), dueDate: installment.dueDate };
  });
  if (down + installmentTotal !== total) {
    fail("totalPrice", "Total price must equal down payment plus installments");
  }
  if (
    !Number.isSafeInteger(input.transferFeeBps) ||
    input.transferFeeBps < 0 ||
    input.transferFeeBps > 10_000
  ) {
    fail("transferFeeBps", "Transfer fee must be an integer from 0 to 10000");
  }
  if (!input.contractDocumentId.trim()) {
    fail("contractDocumentId", "Contract document is required");
  }
  return {
    propertyReference,
    buyerAddress: input.buyerAddress,
    assetId: input.assetId,
    totalPrice: total.toString(),
    downPayment: down.toString(),
    installments,
    transferFeeBps: input.transferFeeBps,
    contractDocumentId: input.contractDocumentId,
  };
}

function assertPreprodPaymentAddress(value: string): void {
  try {
    const address = Address.fromBech32(value);
    const props = address.getProps();
    const types = new Set([
      AddressType.BasePaymentKeyStakeKey,
      AddressType.BasePaymentKeyStakeScript,
      AddressType.PointerKey,
      AddressType.EnterpriseKey,
    ]);
    if (
      address.getNetworkId() !== 0 ||
      !types.has(address.getType()) ||
      !props.paymentPart ||
      props.paymentPart.type !== CredentialType.KeyHash
    ) {
      throw new Error("Not a Preprod payment-key address");
    }
  } catch {
    fail("buyerAddress", "Buyer must be a Preprod payment-key address");
  }
}

function amount(value: string, field: string, zeroAllowed: boolean): bigint {
  if (!/^(?:0|[1-9]\d*)$/.test(value)) {
    fail(field, "Amount must be a canonical non-negative integer string");
  }
  const parsed = BigInt(value);
  if (!zeroAllowed && parsed === 0n) fail(field, "Amount must be positive");
  return parsed;
}

function project(offer: StoredOffer, session: Session): Offer {
  const actions: OfferAction[] = [];
  if (offer.status === "OPEN") {
    if (offer.buyerAddress === session.address) actions.push("START_ACTIVATION");
    if (offer.developerAddress === session.address) actions.push("CANCEL_OFFER");
  }
  if (offer.status === "ACTIVATING") actions.push("SIGN_ACTIVATION");
  return { ...structuredClone(offer), allowedActions: actions };
}

function assertParticipant(offer: StoredOffer, session: Session): void {
  if (
    offer.developerAddress !== session.address &&
    offer.buyerAddress !== session.address
  ) {
    throw new ProtocolErrorImpl("FORBIDDEN", "Offer access denied", false);
  }
}

function fail(field: string, message: string): never {
  throw new ProtocolErrorImpl("INVALID_INPUT", message, false, {
    [field]: message,
  });
}

function notFound(): ProtocolErrorImpl {
  return new ProtocolErrorImpl("NOT_FOUND", "Offer not found", false);
}
