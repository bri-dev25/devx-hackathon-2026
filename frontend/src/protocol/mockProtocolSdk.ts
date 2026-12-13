import type { ProtocolSDK } from "../../../sdk/protocol";
import type {
  Address,
  Asset,
  AuthChallenge,
  CreateOfferInput,
  CreateTransferRequestInput,
  DocumentRef,
  ID,
  Installment,
  Offer,
  OfferAction,
  PaymentQuote,
  Position,
  PositionAction,
  PositionSummary,
  PreparePositionTransactionInput,
  PrepareTransactionInput,
  Session,
  SubmitWitnessesInput,
  TransactionCosts,
  TransactionSession,
  TransactionStatus,
  TransferAction,
  TransferQuote,
  TransferRequest,
  TransferStatus,
  VerifyAuthInput,
} from "../../../sdk/types";

import { canonicalAgreement } from "../demo/agreement";
import { DEMO_ASSET, actorByAddress, actorByHex } from "../demo/actors";
import type { DemoStore, StoredTransaction, World } from "../demo/store";
import { mockDataSignature, mockUnsigned, mockWitness } from "../demo/witness";
import { isoDateInBuenosAires } from "../lib/dates";
import { fail } from "../lib/errors";
import { randomHex, sha256Hex } from "../lib/hash";

const COSTS: TransactionCosts = {
  networkFeeLovelace: "180000",
  additionalMinAdaLovelace: "1500000",
  collateralLovelace: "5000000",
};

const BLOCKING: ReadonlySet<TransferStatus> = new Set([
  "AWAITING_BUYER",
  "AWAITING_DEVELOPER",
  "READY_TO_SIGN",
  "SIGNING",
  "SUBMISSION_UNKNOWN",
  "SUBMITTED",
]);

const PRE_SIGN: ReadonlySet<TransferStatus> = new Set(["AWAITING_BUYER", "AWAITING_DEVELOPER", "READY_TO_SIGN"]);

type SdkOptions = {
  latencyMs?: number;
  submittedDelayMs?: number;
  confirmationDelayMs?: number;
};

/**
 * In-memory ProtocolSDK for the demo.
 *
 * Assumptions Luis can revise without changing screens:
 * - shareUrl is an app path: `/offers/:id?mode=demo` and `/transfers/:id?mode=demo`.
 * - cancelTransfer belongs to the current holder, only before a signing session.
 * - rejectTransfer belongs to the developer in those same pre-signing statuses.
 * - The installment signer uses role BUYER. The union has no HOLDER role.
 * - agreementHash is SHA-256 of a demo canonical text, not the production encoding.
 * - networkId 0 is accepted as the demo's Preprod. It is not treated as proof on the real adapter.
 * - Network costs below are fixed illustrations so the UI can show them separately.
 */
export class MockProtocolSDK implements ProtocolSDK {
  latencyMs: number;
  submittedDelayMs: number;
  confirmationDelayMs: number;
  now = () => Date.now();

  constructor(
    private readonly store: DemoStore,
    options: SdkOptions = {},
  ) {
    this.latencyMs = options.latencyMs ?? 0;
    this.submittedDelayMs = options.submittedDelayMs ?? 1_500;
    this.confirmationDelayMs = options.confirmationDelayMs ?? 4_500;
  }

  requestAuthChallenge(addressHex: string, networkId: number): Promise<AuthChallenge> {
    return this.run(async (world) => {
      if (networkId === 1) fail("WRONG_NETWORK", "La red principal no está habilitada.", true);
      if (networkId !== 0) {
        fail("WRONG_NETWORK", "La billetera no está en una red de prueba compatible con el demo.", true);
      }
      if (!actorByHex(addressHex)) fail("INVALID_INPUT", "Esa dirección no pertenece al demo.", true);
      const challenge: AuthChallenge = {
        id: `ch-${crypto.randomUUID()}`,
        addressHex,
        payloadHex: randomHex(32),
        expiresAt: new Date(this.now() + 5 * 60 * 1000).toISOString(),
      };
      world.challenges[challenge.id] = { challenge, networkId, used: false };
      return { ...challenge };
    });
  }

  verifyAuth(input: VerifyAuthInput): Promise<Session> {
    return this.run(async (world) => {
      const record = world.challenges[input.challengeId];
      if (!record || record.used) fail("INVALID_INPUT", "El ingreso no es válido o ya se usó.", true);
      if (Date.parse(record.challenge.expiresAt) <= this.now()) {
        fail("TRANSACTION_EXPIRED", "El ingreso expiró. Volvé a intentarlo.", true);
      }
      const actor = actorByHex(record.challenge.addressHex);
      const expected = mockDataSignature(record.challenge.addressHex, record.challenge.payloadHex);
      if (!actor || input.signature !== expected.signature || input.key !== expected.key) {
        fail("FORBIDDEN", "No se pudo verificar la firma de ingreso.", false);
      }
      record.used = true;
      const session: Session = {
        userId: `user:${actor.address}`,
        address: actor.address,
        paymentKeyHash: actor.paymentKeyHash,
        network: "PREPROD",
      };
      world.session = session;
      world.sessionAddressHex = actor.addressHex;
      world.selectedActorId = actor.id;
      return { ...session };
    });
  }

  getSession(): Promise<Session | null> {
    return this.run(async (world) => (world.session ? { ...world.session } : null));
  }

  logout(): Promise<void> {
    return this.run(async (world) => {
      world.session = null;
      world.sessionAddressHex = null;
    });
  }

  getPaymentAssets(): Promise<Asset[]> {
    return this.run(async (world) => {
      this.guard(world);
      return [{ ...DEMO_ASSET }];
    });
  }

  uploadDocument(file: File): Promise<DocumentRef> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sha256 = await sha256Hex(bytes);
      const ref: DocumentRef = {
        id: `doc-${crypto.randomUUID()}`,
        name: file.name || "documento",
        sha256,
      };
      let binary = "";
      const chunk = 0x8000;
      for (let index = 0; index < bytes.length; index += chunk) {
        binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
      }
      world.documents[ref.id] = {
        ref,
        dataUrl: `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`,
        ownerAddress: session.address,
      };
      return { ...ref };
    });
  }

  getDocumentUrl(documentId: ID): Promise<string> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const document = world.documents[documentId];
      if (!document) fail("NOT_FOUND", "No encontramos ese documento.", false);
      if (!canReadDocument(world, documentId, session.address)) {
        fail("FORBIDDEN", "No tenés acceso a este documento.", false);
      }
      return document.dataUrl;
    });
  }

  createOffer(input: CreateOfferInput): Promise<Offer> {
    return this.run(async (world) => {
      const session = this.guard(world);
      validateOffer(world, input, session.address);
      const document = world.documents[input.contractDocumentId];
      const id = `offer-${crypto.randomUUID()}`;
      const agreementHash = await sha256Hex(
        canonicalAgreement({
          propertyReference: input.propertyReference.trim(),
          developerAddress: session.address,
          buyerAddress: input.buyerAddress.trim(),
          assetId: input.assetId,
          totalPrice: input.totalPrice,
          downPayment: input.downPayment,
          transferFeeBps: input.transferFeeBps,
          documentSha256: document.ref.sha256,
          installments: input.installments,
        }),
      );
      const offer: Offer = {
        ...input,
        propertyReference: input.propertyReference.trim(),
        propertyUrl: cleanListingUrl(input.propertyUrl),
        buyerAddress: input.buyerAddress.trim(),
        installments: input.installments.map((term) => ({ ...term })),
        id,
        developerAddress: session.address,
        asset: { ...DEMO_ASSET },
        document: { ...document.ref },
        agreementHash,
        status: "OPEN",
        shareUrl: `/offers/${id}?mode=demo`,
        positionId: null,
        createdAt: new Date(this.now()).toISOString(),
        allowedActions: [],
        transactionSessionId: null,
      };
      world.offers[id] = offer;
      return this.presentOffer(world, offer);
    });
  }

  getOffers(): Promise<Offer[]> {
    return this.run(async (world) => {
      const session = this.guard(world);
      return Object.values(world.offers)
        .filter((offer) => offer.developerAddress === session.address || offer.buyerAddress === session.address)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map((offer) => this.presentOffer(world, offer));
    });
  }

  getOffer(offerId: ID): Promise<Offer> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const offer = this.requireOffer(world, offerId);
      if (offer.developerAddress !== session.address && offer.buyerAddress !== session.address) {
        fail("FORBIDDEN", "No tenés acceso a esta oferta.", false);
      }
      return this.presentOffer(world, offer);
    });
  }

  cancelOffer(offerId: ID): Promise<Offer> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const offer = this.requireOffer(world, offerId);
      if (offer.developerAddress !== session.address) {
        fail("FORBIDDEN", "Solo quien emitió la oferta puede cancelarla.", false);
      }
      if (offer.status !== "OPEN") {
        fail("CONFLICT", "Solo se puede cancelar una oferta abierta, sin una activación en curso.", false);
      }
      offer.status = "CANCELLED";
      return this.presentOffer(world, offer);
    });
  }

  prepareActivation(offerId: ID, input: PrepareTransactionInput): Promise<TransactionSession> {
    return this.run(async (world) => {
      const session = this.guard(world);
      this.assertContext(world, input.walletContext);
      const offer = this.requireOffer(world, offerId);
      if (offer.buyerAddress !== session.address) {
        fail("FORBIDDEN", "Solo el comprador designado puede iniciar la activación.", false);
      }
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a abrir la oferta.", true);
      }
      if (offer.status === "ACTIVE" || offer.positionId) {
        fail("CONFLICT", "Esta oferta ya activó una posición.", false);
      }
      const reusable = this.reusableSession(world, offer.transactionSessionId);
      if (reusable) return this.presentTx(world, reusable);
      if (offer.status !== "OPEN") fail("CONFLICT", "La oferta no está disponible para activar.", false);
      this.assertFunds(world, offer.downPayment);
      const outstandingAfter = (BigInt(offer.totalPrice) - BigInt(offer.downPayment)).toString();
      const tx = await this.createSession(world, {
        kind: "ACTIVATE_POSITION",
        referenceId: offer.id,
        feePayerAddress: offer.buyerAddress,
        signatures: [
          { address: offer.buyerAddress, role: "BUYER" },
          { address: offer.developerAddress, role: "DEVELOPER" },
        ],
        hashMaterial: `ACTIVATE|${offer.id}|${offer.agreementHash}`,
        review: {
          kind: "ACTIVATE_POSITION",
          offerId: offer.id,
          agreementHash: offer.agreementHash,
          asset: { ...offer.asset },
          downPayment: offer.downPayment,
          outstandingAfter,
          developerAddress: offer.developerAddress,
          buyerAddress: offer.buyerAddress,
        },
      });
      offer.status = "ACTIVATING";
      offer.transactionSessionId = tx.id;
      return this.presentTx(world, tx);
    });
  }

  getPositions(): Promise<PositionSummary[]> {
    return this.run(async (world) => {
      const session = this.guard(world);
      return Object.values(world.positions)
        .filter((position) => position.holderAddress === session.address)
        .sort((left, right) => left.propertyReference.localeCompare(right.propertyReference))
        .map((position) => summarize(this.presentPosition(world, position)));
    });
  }

  /**
   * The contracts this account issued.
   *
   * `getPositions` answers "what do I hold", which leaves a developer with an
   * empty workspace: they issue positions, they do not hold them. Reading them
   * one by one from each offer's `positionId` worked, but cost a request per
   * offer; the question is asked directly instead.
   */
  getIssuedPositions(): Promise<PositionSummary[]> {
    return this.run(async (world) => {
      const session = this.guard(world);
      return Object.values(world.positions)
        .filter((position) => position.developerAddress === session.address)
        .sort((left, right) => left.propertyReference.localeCompare(right.propertyReference))
        .map((position) => summarize(this.presentPosition(world, position)));
    });
  }

  getPosition(positionId: ID): Promise<Position> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const position = this.requirePosition(world, positionId);
      if (!canReadPosition(world, position, session.address)) {
        fail("FORBIDDEN", "No tenés acceso a esta posición.", false);
      }
      return this.presentPosition(world, position);
    });
  }

  quoteInstallment(positionId: ID): Promise<PaymentQuote> {
    return this.run(async (world) => {
      const session = this.guard(world);
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a cargar la posición.", true);
      }
      const position = this.requirePosition(world, positionId);
      if (position.holderAddress !== session.address) {
        fail("FORBIDDEN", "Solo el titular puede cotizar una cuota.", false);
      }
      return this.quoteNext(position);
    });
  }

  prepareInstallmentPayment(positionId: ID, input: PreparePositionTransactionInput): Promise<TransactionSession> {
    return this.run(async (world) => {
      const session = this.guard(world);
      this.assertContext(world, input.walletContext);
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a cotizar la cuota.", true);
      }
      const position = this.requirePosition(world, positionId);
      if (position.holderAddress !== session.address) {
        fail("FORBIDDEN", "Solo el titular puede pagar la cuota.", false);
      }
      const reusable = this.reusableSession(world, position.pendingTransactionSessionId);
      if (reusable?.status === "CONFIRMED") return this.presentTx(world, reusable);
      if (
        reusable &&
        reusable.review.kind === "PAY_INSTALLMENT" &&
        reusable.review.payment.revision === position.revision &&
        input.expectedRevision === position.revision
      ) {
        return this.presentTx(world, reusable);
      }
      if (input.expectedRevision !== position.revision) {
        fail("STALE_STATE", "La posición cambió desde la cotización. Volvé a cotizar la cuota.", true);
      }
      const payment = this.quoteNext(position);
      this.assertFunds(world, payment.amount);
      const tx = await this.createSession(world, {
        kind: "PAY_INSTALLMENT",
        referenceId: position.id,
        feePayerAddress: position.holderAddress,
        signatures: [{ address: position.holderAddress, role: "BUYER" }],
        hashMaterial: `PAY|${position.id}|${position.revision}|${payment.installmentIndex}`,
        review: { kind: "PAY_INSTALLMENT", payment },
      });
      position.pendingTransactionSessionId = tx.id;
      return this.presentTx(world, tx);
    });
  }

  quoteTransfer(input: CreateTransferRequestInput): Promise<TransferQuote> {
    return this.run(async (world) => {
      const session = this.guard(world);
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a cargar la posición.", true);
      }
      const position = this.requirePosition(world, input.positionId);
      this.assertTransferInput(position, session.address, input);
      return this.buildQuote(position, input.transferPrice);
    });
  }

  createTransferRequest(input: CreateTransferRequestInput): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a cotizar la cesión.", true);
      }
      const position = this.requirePosition(world, input.positionId);
      this.assertTransferInput(position, session.address, input);
      const blocking = Object.values(world.transfers).find(
        (transfer) => transfer.positionId === position.id && BLOCKING.has(transfer.status),
      );
      if (blocking) fail("CONFLICT", "Ya hay una cesión en curso para esta posición.", false);
      const id = `transfer-${crypto.randomUUID()}`;
      const request: TransferRequest = {
        id,
        positionId: position.id,
        propertyReference: position.propertyReference,
        sellerAddress: position.holderAddress,
        newBuyerAddress: input.newBuyerAddress.trim(),
        developerAddress: position.developerAddress,
        quote: this.buildQuote(position, input.transferPrice),
        status: "AWAITING_BUYER",
        buyerAccepted: false,
        developerApproved: false,
        shareUrl: `/transfers/${id}?mode=demo`,
        transactionSessionId: null,
        createdAt: new Date(this.now()).toISOString(),
        allowedActions: [],
      };
      world.transfers[id] = request;
      return this.presentTransfer(world, request);
    });
  }

  getTransferRequests(): Promise<TransferRequest[]> {
    return this.run(async (world) => {
      const session = this.guard(world);
      return Object.values(world.transfers)
        .filter((transfer) => isTransferParty(transfer, session.address))
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map((transfer) => this.presentTransfer(world, transfer));
    });
  }

  getTransferRequest(requestId: ID): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const transfer = this.requireTransfer(world, requestId);
      if (!isTransferParty(transfer, session.address)) {
        fail("FORBIDDEN", "No tenés acceso a esta cesión.", false);
      }
      return this.presentTransfer(world, transfer);
    });
  }

  acceptTransfer(requestId: ID): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const transfer = this.requireTransfer(world, requestId);
      if (transfer.newBuyerAddress !== session.address) {
        fail("FORBIDDEN", "Solo el nuevo comprador puede aceptar la cesión.", false);
      }
      if (transfer.status !== "AWAITING_BUYER") {
        fail("CONFLICT", "Esta cesión ya no está esperando la aceptación.", false);
      }
      this.ensureFresh(world, transfer);
      transfer.buyerAccepted = true;
      transfer.status = "AWAITING_DEVELOPER";
      return this.presentTransfer(world, transfer);
    });
  }

  approveTransfer(requestId: ID): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const transfer = this.requireTransfer(world, requestId);
      if (transfer.developerAddress !== session.address) {
        fail("FORBIDDEN", "Solo la desarrolladora de esta posición puede aprobar la cesión.", false);
      }
      if (transfer.status !== "AWAITING_DEVELOPER") {
        fail("CONFLICT", "Esta cesión no está pendiente de aprobación.", false);
      }
      this.ensureFresh(world, transfer);
      transfer.developerApproved = true;
      transfer.status = "READY_TO_SIGN";
      return this.presentTransfer(world, transfer);
    });
  }

  rejectTransfer(requestId: ID): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const transfer = this.requireTransfer(world, requestId);
      if (transfer.developerAddress !== session.address) {
        fail("FORBIDDEN", "Solo la desarrolladora de esta posición puede rechazar la cesión.", false);
      }
      if (!PRE_SIGN.has(transfer.status) || transfer.transactionSessionId) {
        fail("CONFLICT", "Esta cesión ya no se puede rechazar.", false);
      }
      transfer.status = "REJECTED";
      return this.presentTransfer(world, transfer);
    });
  }

  cancelTransfer(requestId: ID): Promise<TransferRequest> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const transfer = this.requireTransfer(world, requestId);
      if (transfer.sellerAddress !== session.address) {
        fail("FORBIDDEN", "Solo el titular que pidió la cesión puede cancelarla.", false);
      }
      if (!PRE_SIGN.has(transfer.status) || transfer.transactionSessionId) {
        fail("CONFLICT", "Esta cesión ya no se puede cancelar.", false);
      }
      transfer.status = "CANCELLED";
      return this.presentTransfer(world, transfer);
    });
  }

  prepareTransfer(requestId: ID, input: PreparePositionTransactionInput): Promise<TransactionSession> {
    return this.run(async (world) => {
      const session = this.guard(world);
      this.assertContext(world, input.walletContext);
      const transfer = this.requireTransfer(world, requestId);
      if (transfer.newBuyerAddress !== session.address) {
        fail("FORBIDDEN", "El nuevo comprador inicia la liquidación porque aporta los fondos.", false);
      }
      if (this.consume("STALE_STATE")) {
        fail("STALE_STATE", "El estado está desactualizado. Volvé a abrir la cesión.", true);
      }
      this.ensureFresh(world, transfer);
      const reusable = this.reusableSession(world, transfer.transactionSessionId);
      if (reusable?.status === "CONFIRMED") return this.presentTx(world, reusable);
      if (reusable && input.expectedRevision === transfer.quote.revision) {
        return this.presentTx(world, reusable);
      }
      if (input.expectedRevision !== transfer.quote.revision) {
        fail("STALE_STATE", "La cotización no coincide con esta solicitud.", true);
      }
      if (transfer.status !== "READY_TO_SIGN") {
        fail("CONFLICT", "La cesión todavía no está lista para firmar.", false);
      }
      this.assertFunds(world, transfer.quote.buyerPayment);
      const tx = await this.createSession(world, {
        kind: "TRANSFER_POSITION",
        referenceId: transfer.id,
        feePayerAddress: transfer.newBuyerAddress,
        signatures: [
          { address: transfer.sellerAddress, role: "SELLER" },
          { address: transfer.newBuyerAddress, role: "BUYER" },
          { address: transfer.developerAddress, role: "DEVELOPER" },
        ],
        hashMaterial: `TRANSFER|${transfer.id}|${transfer.quote.revision}|${transfer.quote.transferPrice}`,
        review: {
          kind: "TRANSFER_POSITION",
          requestId: transfer.id,
          quote: structuredClone(transfer.quote),
          sellerAddress: transfer.sellerAddress,
          newBuyerAddress: transfer.newBuyerAddress,
          developerAddress: transfer.developerAddress,
        },
      });
      transfer.status = "SIGNING";
      transfer.transactionSessionId = tx.id;
      return this.presentTx(world, tx);
    });
  }

  getTransactionSession(sessionId: ID): Promise<TransactionSession> {
    return this.run(async (world) => {
      this.guard(world);
      const tx = world.transactions[sessionId];
      if (!tx) fail("NOT_FOUND", "No encontramos esa operación.", false);
      this.advance(world, tx);
      this.assertCanReadTx(world, tx);
      return this.presentTx(world, tx);
    });
  }

  submitWitnesses(input: SubmitWitnessesInput): Promise<TransactionSession> {
    return this.run(async (world) => {
      const session = this.guard(world);
      const tx = world.transactions[input.sessionId];
      if (!tx) fail("NOT_FOUND", "No encontramos esa operación.", false);
      this.assertCanReadTx(world, tx);
      if (tx.witnesses.some((witness) => witness.witnessesCbor === input.witnessesCbor)) {
        return this.presentTx(world, tx);
      }
      const expiring = tx.status === "AWAITING_SIGNATURES" || tx.status === "READY";
      if (expiring && (this.consume("TRANSACTION_EXPIRED") || Date.parse(tx.expiresAt) <= this.now())) {
        this.expire(world, tx);
        fail("TRANSACTION_EXPIRED", "La operación venció antes de juntar las firmas.", true);
      }
      if (tx.status !== "AWAITING_SIGNATURES") {
        fail("CONFLICT", "Esta operación ya no acepta firmas.", false);
      }
      const required = tx.requiredSignatures.find((signature) => signature.paymentKeyHash === session.paymentKeyHash);
      if (!required) fail("FORBIDDEN", "Esta billetera no firma esta operación.", false);
      if (required.signed) fail("CONFLICT", "Esta billetera ya firmó la operación.", false);
      if (input.witnessesCbor !== mockWitness(session.paymentKeyHash, tx.txBodyHash)) {
        fail("INVALID_INPUT", "La firma no corresponde a esta operación.", false);
      }
      required.signed = true;
      tx.witnesses.push({ paymentKeyHash: session.paymentKeyHash, witnessesCbor: input.witnessesCbor });
      if (tx.requiredSignatures.every((signature) => signature.signed)) {
        tx.status = "READY";
        tx.readyAt = this.now();
      }
      return this.presentTx(world, tx);
    });
  }

  private async run<T>(fn: (world: World) => Promise<T>): Promise<T> {
    return this.store.exclusive(async () => {
      if (this.latencyMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
      }
      return fn(this.store.current);
    });
  }

  private guard(world: World): Session {
    if (!world.session) fail("UNAUTHENTICATED", "Tenés que ingresar con tu billetera.", true);
    if (this.consume("FORBIDDEN")) fail("FORBIDDEN", "No tenés acceso a este recurso.", false);
    return world.session;
  }

  private consume(fault: NonNullable<DemoStore["fault"]>): boolean {
    if (this.store.fault !== fault) return false;
    this.store.fault = null;
    return true;
  }

  private assertContext(world: World, context: PrepareTransactionInput["walletContext"]): void {
    if (!world.sessionAddressHex) fail("UNAUTHENTICATED", "Tenés que ingresar con tu billetera.", true);
    if (context.networkId === 1) {
      fail("WRONG_NETWORK", "La billetera está en la red principal. Esta aplicación usa la red de prueba.", true);
    }
    if (context.changeAddress !== world.sessionAddressHex) {
      fail("FORBIDDEN", "El contexto de la billetera no corresponde a la sesión.", false);
    }
    if (context.utxos.length === 0) {
      fail("INSUFFICIENT_FUNDS", "La billetera no informó fondos para armar la operación.", true);
    }
  }

  private assertFunds(world: World, assetAmount: string): void {
    if (this.consume("INSUFFICIENT_FUNDS")) {
      fail("INSUFFICIENT_FUNDS", "Saldo insuficiente para esta operación.", true);
    }
    const balance = world.session ? world.balances[world.session.address] : undefined;
    const ada = BigInt(COSTS.networkFeeLovelace) + BigInt(COSTS.additionalMinAdaLovelace) + BigInt(COSTS.collateralLovelace);
    if (!balance || BigInt(balance.tusd) < BigInt(assetAmount) || BigInt(balance.lovelace) < ada) {
      fail("INSUFFICIENT_FUNDS", "Saldo insuficiente para esta operación.", true);
    }
  }

  private requireOffer(world: World, offerId: string): Offer {
    const offer = world.offers[offerId];
    if (!offer) fail("NOT_FOUND", "No encontramos esa oferta.", false);
    return offer;
  }

  private requirePosition(world: World, positionId: string): Position {
    const position = world.positions[positionId];
    if (!position) fail("NOT_FOUND", "No encontramos esa posición.", false);
    return position;
  }

  private requireTransfer(world: World, requestId: string): TransferRequest {
    const transfer = world.transfers[requestId];
    if (!transfer) fail("NOT_FOUND", "No encontramos esa cesión.", false);
    return transfer;
  }

  private reusableSession(world: World, sessionId: string | null): StoredTransaction | null {
    if (!sessionId) return null;
    const existing = world.transactions[sessionId];
    if (!existing) return null;
    this.advance(world, existing);
    if (
      existing.status === "CONFIRMED" ||
      existing.status === "AWAITING_SIGNATURES" ||
      existing.status === "READY" ||
      existing.status === "SUBMITTED" ||
      existing.status === "SUBMISSION_UNKNOWN"
    ) {
      return existing;
    }
    return null;
  }

  private quoteNext(position: Position): PaymentQuote {
    if (position.status !== "ACTIVE") fail("CONFLICT", "Esta posición no tiene cuotas pendientes.", false);
    const next = position.installments.find((installment) => installment.status !== "PAID");
    if (!next) fail("CONFLICT", "Esta posición no tiene cuotas pendientes.", false);
    const outstandingAfter = (BigInt(position.outstandingAmount) - BigInt(next.amount)).toString();
    return {
      positionId: position.id,
      revision: position.revision,
      installmentIndex: next.index,
      amount: next.amount,
      asset: { ...position.asset },
      recipientAddress: position.developerAddress,
      outstandingBefore: position.outstandingAmount,
      outstandingAfter,
    };
  }

  private assertTransferInput(position: Position, address: Address, input: CreateTransferRequestInput): void {
    if (position.holderAddress !== address) fail("FORBIDDEN", "Solo el titular puede ceder la posición.", false);
    if (position.status !== "ACTIVE") fail("CONFLICT", "Esta posición no se puede ceder.", false);
    if (input.expectedRevision !== position.revision) {
      fail("STALE_STATE", "La posición cambió. Volvé a abrir el detalle antes de cotizar.", true);
    }
    const fieldErrors: Record<string, string> = {};
    const buyer = input.newBuyerAddress.trim();
    if (!buyer) fieldErrors.newBuyerAddress = "Indicá la billetera del nuevo comprador.";
    else if (buyer === position.holderAddress || buyer === position.developerAddress) {
      fieldErrors.newBuyerAddress = "El nuevo comprador tiene que ser distinto del titular y de la desarrolladora.";
    }
    if (!/^\d+$/.test(input.transferPrice) || BigInt(input.transferPrice) <= 0n) {
      fieldErrors.transferPrice = "El precio de cesión tiene que ser positivo.";
    }
    if (Object.keys(fieldErrors).length) {
      fail("INVALID_INPUT", "La cesión tiene datos que no cierran.", true, fieldErrors);
    }
  }

  private buildQuote(position: Position, price: string): TransferQuote {
    const fee = (BigInt(price) * BigInt(position.transferFeeBps)) / 10_000n;
    const today = isoDateInBuenosAires(this.now());
    const remainingInstallments = position.installments
      .filter((installment) => installment.status !== "PAID")
      .map((installment) => ({
        ...installment,
        status: installment.dueDate < today ? ("OVERDUE" as const) : ("PENDING" as const),
        paidAt: null,
        txHash: null,
      }));
    return {
      revision: position.revision,
      transferPrice: price,
      developerFee: fee.toString(),
      sellerProceeds: (BigInt(price) - fee).toString(),
      buyerPayment: price,
      outstandingAmount: position.outstandingAmount,
      paidAmount: position.paidAmount,
      remainingInstallments,
      asset: { ...position.asset },
    };
  }

  private ensureFresh(world: World, transfer: TransferRequest): void {
    const position = world.positions[transfer.positionId];
    if (!position || position.revision !== transfer.quote.revision) {
      transfer.status = "STALE";
      if (transfer.transactionSessionId) {
        const tx = world.transactions[transfer.transactionSessionId];
        if (tx && (tx.status === "AWAITING_SIGNATURES" || tx.status === "READY")) {
          tx.status = "STALE";
          tx.error = {
            code: "STALE_STATE",
            message: "La posición cambió. Hay que crear otra solicitud.",
            retryable: false,
          };
        }
        transfer.transactionSessionId = null;
      }
      fail("STALE_STATE", "La posición cambió. Esta solicitud ya no sirve; hay que crear otra.", true, undefined, true);
    }
  }

  private async createSession(
    world: World,
    input: {
      kind: StoredTransaction["kind"];
      referenceId: string;
      feePayerAddress: Address;
      signatures: { address: Address; role: "DEVELOPER" | "BUYER" | "SELLER" }[];
      hashMaterial: string;
      review: StoredTransaction["review"];
    },
  ): Promise<StoredTransaction> {
    const id = `tx-${crypto.randomUUID()}`;
    const txBodyHash = await sha256Hex(`${input.hashMaterial}|${id}`);
    const tx: StoredTransaction = {
      id,
      kind: input.kind,
      status: "AWAITING_SIGNATURES",
      requiredSignatures: await Promise.all(
        input.signatures.map(async (signature) => ({
          address: signature.address,
          paymentKeyHash: await paymentKeyHashFor(signature.address),
          role: signature.role,
          signed: false,
        })),
      ),
      canSign: false,
      unsignedTxCbor: mockUnsigned(id, txBodyHash),
      txBodyHash,
      costs: { ...COSTS },
      review: input.review,
      feePayerAddress: input.feePayerAddress,
      expiresAt: new Date(this.now() + 30 * 60 * 1000).toISOString(),
      txHash: `mocktx-${txBodyHash.slice(0, 20)}`,
      error: null,
      referenceId: input.referenceId,
      readyAt: null,
      witnesses: [],
      effectsApplied: false,
      holdUnknown: false,
    };
    world.transactions[id] = tx;
    return tx;
  }

  private advance(world: World, tx: StoredTransaction): void {
    if (
      tx.holdUnknown ||
      tx.status === "CONFIRMED" ||
      tx.status === "FAILED" ||
      tx.status === "EXPIRED" ||
      tx.status === "STALE" ||
      tx.status === "CANCELLED"
    ) {
      return;
    }
    const now = this.now();
    const expiring = tx.status === "AWAITING_SIGNATURES" || tx.status === "READY";
    if (expiring && this.consume("TRANSACTION_EXPIRED")) {
      this.expire(world, tx);
      return;
    }
    if (expiring && Date.parse(tx.expiresAt) <= now) {
      this.expire(world, tx);
      return;
    }
    if (tx.status === "READY" && tx.readyAt !== null && now >= tx.readyAt + this.submittedDelayMs) {
      if (this.consume("SUBMISSION_UNKNOWN")) {
        tx.status = "SUBMISSION_UNKNOWN";
        tx.holdUnknown = true;
        return;
      }
      tx.status = "SUBMITTED";
      return;
    }
    if (tx.status === "SUBMITTED" && tx.readyAt !== null && now >= tx.readyAt + this.confirmationDelayMs) {
      this.apply(world, tx, now);
      tx.status = "CONFIRMED";
      tx.error = null;
    }
  }

  private expire(world: World, tx: StoredTransaction): void {
    tx.status = "EXPIRED";
    tx.error = {
      code: "TRANSACTION_EXPIRED",
      message: "La operación venció antes de confirmarse. Si sigue disponible, se puede preparar de nuevo.",
      retryable: true,
    };
    if (tx.kind === "ACTIVATE_POSITION") {
      const offer = world.offers[tx.referenceId];
      if (offer && offer.transactionSessionId === tx.id && offer.status === "ACTIVATING") {
        offer.status = "OPEN";
        offer.transactionSessionId = null;
      }
    }
    if (tx.kind === "PAY_INSTALLMENT") {
      const position = world.positions[tx.referenceId];
      if (position?.pendingTransactionSessionId === tx.id) position.pendingTransactionSessionId = null;
    }
    if (tx.kind === "TRANSFER_POSITION") {
      const transfer = world.transfers[tx.referenceId];
      if (transfer && transfer.transactionSessionId === tx.id && transfer.status === "SIGNING") {
        transfer.status = "READY_TO_SIGN";
        transfer.transactionSessionId = null;
      }
    }
  }

  private apply(world: World, tx: StoredTransaction, now: number): void {
    if (tx.effectsApplied) return;
    tx.effectsApplied = true;
    const paidAt = new Date(now).toISOString();
    const txHash = tx.txHash ?? "";
    if (tx.kind === "ACTIVATE_POSITION") {
      const offer = world.offers[tx.referenceId];
      if (!offer || offer.positionId) return;
      const positionId = `pos-${crypto.randomUUID()}`;
      const installments: Installment[] = offer.installments.map((term, index) => ({
        ...term,
        index: index + 1,
        status: "PENDING",
        paidAt: null,
        txHash: null,
      }));
      const outstanding = (BigInt(offer.totalPrice) - BigInt(offer.downPayment)).toString();
      world.positions[positionId] = {
        id: positionId,
        revision: `mock-utxo-${positionId}#0`,
        pendingTransactionSessionId: null,
        propertyReference: offer.propertyReference,
        tokenId: `token-${positionId}`,
        developerAddress: offer.developerAddress,
        holderAddress: offer.buyerAddress,
        asset: { ...offer.asset },
        totalPrice: offer.totalPrice,
        paidAmount: offer.downPayment,
        outstandingAmount: outstanding,
        paidInstallments: 0,
        totalInstallments: installments.length,
        nextInstallment: installments[0] ?? null,
        status: outstanding === "0" ? "PAID_OFF" : "ACTIVE",
        agreementHash: offer.agreementHash,
        document: { ...offer.document },
        transferFeeBps: offer.transferFeeBps,
        installments,
        payments: [
          {
            kind: "DOWN_PAYMENT",
            amount: offer.downPayment,
            paidAt,
            txHash,
            installmentIndex: null,
          },
        ],
        allowedActions: [],
      };
      offer.status = "ACTIVE";
      offer.positionId = positionId;
      offer.transactionSessionId = null;
      return;
    }
    const review = tx.review;
    if (tx.kind === "PAY_INSTALLMENT" && review.kind === "PAY_INSTALLMENT") {
      const position = world.positions[tx.referenceId];
      const target = position?.installments.find((item) => item.index === review.payment.installmentIndex);
      if (!position || !target || target.status === "PAID") return;
      target.status = "PAID";
      target.paidAt = paidAt;
      target.txHash = txHash;
      position.payments.push({
        kind: "INSTALLMENT",
        amount: target.amount,
        paidAt,
        txHash,
        installmentIndex: target.index,
      });
      position.paidAmount = (BigInt(position.paidAmount) + BigInt(target.amount)).toString();
      position.outstandingAmount = (BigInt(position.outstandingAmount) - BigInt(target.amount)).toString();
      position.paidInstallments += 1;
      position.pendingTransactionSessionId = null;
      position.revision = bumpRevision(position.revision);
      position.nextInstallment = position.installments.find((item) => item.status !== "PAID") ?? null;
      position.status = BigInt(position.outstandingAmount) === 0n ? "PAID_OFF" : "ACTIVE";
      this.staleOpenTransfers(world, position.id);
      return;
    }
    if (tx.kind === "TRANSFER_POSITION") {
      const transfer = world.transfers[tx.referenceId];
      const position = transfer ? world.positions[transfer.positionId] : undefined;
      if (!transfer || !position) return;
      position.holderAddress = transfer.newBuyerAddress;
      position.revision = bumpRevision(position.revision);
      transfer.status = "COMPLETED";
      transfer.transactionSessionId = null;
    }
  }

  private staleOpenTransfers(world: World, positionId: string): void {
    for (const transfer of Object.values(world.transfers)) {
      if (transfer.positionId !== positionId || !BLOCKING.has(transfer.status)) continue;
      if (transfer.status === "SUBMITTED" || transfer.status === "SUBMISSION_UNKNOWN") continue;
      transfer.status = "STALE";
      if (transfer.transactionSessionId) {
        const tx = world.transactions[transfer.transactionSessionId];
        if (tx && (tx.status === "AWAITING_SIGNATURES" || tx.status === "READY")) {
          tx.status = "STALE";
          tx.error = {
            code: "STALE_STATE",
            message: "La posición cambió. Hay que crear otra solicitud.",
            retryable: false,
          };
        }
      }
      transfer.transactionSessionId = null;
    }
  }

  private assertCanReadTx(world: World, tx: StoredTransaction): void {
    const address = world.session?.address;
    if (!address) fail("UNAUTHENTICATED", "Tenés que ingresar con tu billetera.", true);
    if (tx.kind === "ACTIVATE_POSITION") {
      const offer = world.offers[tx.referenceId];
      if (offer && (offer.developerAddress === address || offer.buyerAddress === address)) return;
    } else if (tx.kind === "PAY_INSTALLMENT") {
      const position = world.positions[tx.referenceId];
      if (position?.holderAddress === address) return;
    } else {
      const transfer = world.transfers[tx.referenceId];
      if (transfer && isTransferParty(transfer, address)) return;
    }
    fail("FORBIDDEN", "No tenés acceso a esta operación.", false);
  }

  private presentOffer(world: World, offer: Offer): Offer {
    return {
      ...structuredClone(offer),
      allowedActions: offerActions(world, offer),
    };
  }

  private presentPosition(world: World, position: Position): Position {
    const today = isoDateInBuenosAires(this.now());
    const installments = position.installments.map((installment) => {
      if (installment.status === "PAID") return { ...installment };
      return {
        ...installment,
        status: installment.dueDate < today ? ("OVERDUE" as const) : ("PENDING" as const),
      };
    });
    return {
      ...structuredClone(position),
      installments,
      nextInstallment: installments.find((installment) => installment.status !== "PAID") ?? null,
      allowedActions: positionActions(world, position),
    };
  }

  private presentTransfer(world: World, transfer: TransferRequest): TransferRequest {
    return {
      ...structuredClone(transfer),
      allowedActions: transferActions(world, transfer),
    };
  }

  private presentTx(world: World, tx: StoredTransaction): TransactionSession {
    const session = world.session;
    const canSign = Boolean(
      session &&
        tx.status === "AWAITING_SIGNATURES" &&
        tx.requiredSignatures.some((signature) => signature.paymentKeyHash === session.paymentKeyHash && !signature.signed),
    );
    const showHash: TransactionStatus[] = ["SUBMITTED", "SUBMISSION_UNKNOWN", "CONFIRMED"];
    return {
      id: tx.id,
      kind: tx.kind,
      status: tx.status,
      requiredSignatures: tx.requiredSignatures.map((signature) => ({ ...signature })),
      canSign,
      unsignedTxCbor: canSign ? tx.unsignedTxCbor : null,
      txBodyHash: tx.txBodyHash,
      costs: { ...tx.costs },
      review: structuredClone(tx.review),
      feePayerAddress: tx.feePayerAddress,
      expiresAt: tx.expiresAt,
      txHash: showHash.includes(tx.status) ? tx.txHash : null,
      error: tx.error ? { ...tx.error, fieldErrors: tx.error.fieldErrors ? { ...tx.error.fieldErrors } : undefined } : null,
      referenceId: tx.referenceId,
    };
  }
}

function validateOffer(world: World, input: CreateOfferInput, developer: string): void {
  const fieldErrors: Record<string, string> = {};
  if (!input.propertyReference.trim()) fieldErrors.propertyReference = "Indicá la referencia del inmueble.";
  if (input.propertyUrl !== undefined && input.propertyUrl.trim() !== "" && cleanListingUrl(input.propertyUrl) === undefined) {
    fieldErrors.propertyUrl = "El enlace del inmueble tiene que ser una dirección https.";
  }
  if (!input.buyerAddress.trim()) fieldErrors.buyerAddress = "Indicá la billetera del comprador.";
  else if (input.buyerAddress.trim() === developer) {
    fieldErrors.buyerAddress = "El comprador tiene que ser otra billetera.";
  }
  if (input.assetId !== DEMO_ASSET.id) fieldErrors.assetId = "Ese activo no está habilitado.";
  if (!/^\d+$/.test(input.totalPrice) || BigInt(input.totalPrice) <= 0n) {
    fieldErrors.totalPrice = "El precio tiene que ser positivo.";
  }
  if (!/^\d+$/.test(input.downPayment)) fieldErrors.downPayment = "El anticipo tiene que ser un importe válido.";
  else if (/^\d+$/.test(input.totalPrice) && BigInt(input.downPayment) > BigInt(input.totalPrice)) {
    fieldErrors.downPayment = "El anticipo no puede superar el precio.";
  }
  if (!Number.isInteger(input.transferFeeBps) || input.transferFeeBps < 0 || input.transferFeeBps > 10_000) {
    fieldErrors.transferFeeBps = "La comisión tiene que estar entre 0% y 100%.";
  }
  const document = world.documents[input.contractDocumentId];
  if (!document) fieldErrors.contractDocumentId = "Subí el documento del contrato.";
  else if (document.ownerAddress !== developer) {
    fieldErrors.contractDocumentId = "Ese documento no fue cargado por esta billetera.";
  }
  if (!Array.isArray(input.installments) || input.installments.length < 1) {
    fieldErrors.installments = "Hace falta al menos una cuota.";
  } else {
    let previous = "";
    let sum = 0n;
    for (const installment of input.installments) {
      if (!/^\d+$/.test(installment.amount) || BigInt(installment.amount) <= 0n) {
        fieldErrors.installments = "Cada cuota tiene que ser positiva.";
        break;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(installment.dueDate) || (previous && installment.dueDate <= previous)) {
        fieldErrors.installments = "Las cuotas tienen que tener fechas crecientes.";
        break;
      }
      previous = installment.dueDate;
      sum += BigInt(installment.amount);
    }
    if (!fieldErrors.installments && /^\d+$/.test(input.totalPrice) && /^\d+$/.test(input.downPayment)) {
      if (sum + BigInt(input.downPayment) !== BigInt(input.totalPrice)) {
        fieldErrors.installments = "La suma del anticipo y las cuotas tiene que ser igual al precio.";
      }
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    fail("INVALID_INPUT", "La oferta tiene datos que no cierran.", true, fieldErrors);
  }
}

function summarize(position: Position): PositionSummary {
  return {
    id: position.id,
    revision: position.revision,
    pendingTransactionSessionId: position.pendingTransactionSessionId,
    propertyReference: position.propertyReference,
    tokenId: position.tokenId,
    developerAddress: position.developerAddress,
    holderAddress: position.holderAddress,
    asset: position.asset,
    totalPrice: position.totalPrice,
    paidAmount: position.paidAmount,
    outstandingAmount: position.outstandingAmount,
    paidInstallments: position.paidInstallments,
    totalInstallments: position.totalInstallments,
    nextInstallment: position.nextInstallment,
    status: position.status,
  };
}

function offerActions(world: World, offer: Offer): OfferAction[] {
  const address = world.session?.address;
  if (!address) return [];
  const actions: OfferAction[] = [];
  if (offer.status === "OPEN" && offer.buyerAddress === address) actions.push("START_ACTIVATION");
  if (offer.status === "OPEN" && offer.developerAddress === address) actions.push("CANCEL_OFFER");
  if (offer.status === "ACTIVATING" && offer.transactionSessionId) {
    const tx = world.transactions[offer.transactionSessionId];
    if (tx?.status === "AWAITING_SIGNATURES" && owesSignature(tx, address)) actions.push("SIGN_ACTIVATION");
  }
  return actions;
}

function positionActions(world: World, position: Position): PositionAction[] {
  const address = world.session?.address;
  if (!address || address !== position.holderAddress || position.status !== "ACTIVE") return [];
  const actions: PositionAction[] = [];
  if (position.installments.some((installment) => installment.status !== "PAID")) actions.push("PAY_INSTALLMENT");
  const blocked = Object.values(world.transfers).some(
    (transfer) => transfer.positionId === position.id && BLOCKING.has(transfer.status),
  );
  if (!blocked && BigInt(position.outstandingAmount) > 0n) actions.push("CREATE_TRANSFER");
  return actions;
}

function transferActions(world: World, transfer: TransferRequest): TransferAction[] {
  const address = world.session?.address;
  if (!address) return [];
  const actions: TransferAction[] = [];
  if (transfer.status === "AWAITING_BUYER" && transfer.newBuyerAddress === address) actions.push("ACCEPT");
  if (transfer.status === "AWAITING_DEVELOPER" && transfer.developerAddress === address) actions.push("APPROVE");
  if (PRE_SIGN.has(transfer.status) && !transfer.transactionSessionId && transfer.developerAddress === address) {
    actions.push("REJECT");
  }
  if (PRE_SIGN.has(transfer.status) && !transfer.transactionSessionId && transfer.sellerAddress === address) {
    actions.push("CANCEL");
  }
  if (transfer.status === "READY_TO_SIGN" && transfer.newBuyerAddress === address) actions.push("START_SETTLEMENT");
  if (transfer.status === "SIGNING" && transfer.transactionSessionId) {
    const tx = world.transactions[transfer.transactionSessionId];
    if (tx?.status === "AWAITING_SIGNATURES" && owesSignature(tx, address)) actions.push("SIGN_SETTLEMENT");
  }
  return actions;
}

function owesSignature(tx: StoredTransaction, address: string): boolean {
  return tx.requiredSignatures.some((signature) => signature.address === address && !signature.signed);
}

function isTransferParty(transfer: TransferRequest, address: string): boolean {
  return (
    transfer.sellerAddress === address ||
    transfer.newBuyerAddress === address ||
    transfer.developerAddress === address
  );
}

function canReadPosition(world: World, position: Position, address: string): boolean {
  if (position.developerAddress === address || position.holderAddress === address) return true;
  return Object.values(world.transfers).some(
    (transfer) =>
      transfer.positionId === position.id &&
      transfer.newBuyerAddress === address &&
      transfer.status !== "CANCELLED",
  );
}

function canReadDocument(world: World, documentId: string, address: string): boolean {
  const document = world.documents[documentId];
  if (!document) return false;
  if (document.ownerAddress === address) return true;
  for (const offer of Object.values(world.offers)) {
    if (offer.document.id === documentId && (offer.developerAddress === address || offer.buyerAddress === address)) {
      return true;
    }
  }
  for (const position of Object.values(world.positions)) {
    if (position.document.id === documentId && (position.developerAddress === address || position.holderAddress === address)) {
      return true;
    }
  }
  for (const transfer of Object.values(world.transfers)) {
    const position = world.positions[transfer.positionId];
    if (position?.document.id === documentId && isTransferParty(transfer, address)) return true;
  }
  return false;
}

async function paymentKeyHashFor(address: string): Promise<string> {
  return actorByAddress(address)?.paymentKeyHash ?? (await sha256Hex(`pkh:${address}`)).slice(0, 56);
}

function bumpRevision(revision: string): string {
  const match = /#(\d+)$/.exec(revision);
  if (!match) return `${revision}#1`;
  return `${revision.slice(0, match.index)}#${Number(match[1]) + 1}`;
}

/**
 * The developer's listing link, kept only when it is a plain https address.
 *
 * It opens from a page the holder is signed in to, so http would downgrade
 * the connection and anything other than a URL is not a link at all.
 */
function cleanListingUrl(raw: string | undefined): string | undefined {
  const value = (raw ?? "").trim();
  if (!value) return undefined;
  try {
    return new URL(value).protocol === "https:" ? value : undefined;
  } catch {
    return undefined;
  }
}
