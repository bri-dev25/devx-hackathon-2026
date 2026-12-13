import type { ProtocolSDK } from "./protocol";
import type {
  Asset, AuthChallenge, CreateOfferInput, CreateTransferRequestInput, DocumentRef, Hex, ID,
  Offer, PaymentQuote, Position, PositionSummary, PreparePositionTransactionInput,
  PrepareTransactionInput, ProtocolError, ProtocolErrorData, Session, SubmitWitnessesInput,
  TransactionSession, TransferQuote, TransferRequest, VerifyAuthInput,
} from "./types";

export class HttpProtocolSDK implements ProtocolSDK {
  private readonly base: string;

  constructor(baseUrl: string, private readonly fetcher: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.base = baseUrl.replace(/\/+$/, "");
  }

  requestAuthChallenge(addressHex: Hex, networkId: number) {
    return this.post<AuthChallenge>("/auth/challenge", { addressHex, networkId });
  }
  verifyAuth(input: VerifyAuthInput) { return this.post<Session>("/auth/verify", input); }
  getSession() { return this.get<Session | null>("/auth/session"); }
  async logout() { await this.post("/auth/logout"); }
  getPaymentAssets() { return this.get<Asset[]>("/assets"); }

  async uploadDocument(file: File) {
    const form = new FormData();
    form.set("file", file);
    const response = await this.request("/documents", { method: "POST", body: form });
    return response.json() as Promise<DocumentRef>;
  }
  async getDocumentUrl(documentId: ID) {
    const path = `/documents/${encodeURIComponent(documentId)}`;
    // Check access now so SDK callers receive a structured error. The download
    // endpoint rechecks the HttpOnly session when the browser opens the link.
    await (await this.request(path)).body?.cancel();
    return `${this.base}/api${path}`;
  }

  createOffer(input: CreateOfferInput) { return this.post<Offer>("/offers", input); }
  getOffers() { return this.get<Offer[]>("/offers"); }
  getOffer(id: ID) { return this.get<Offer>(resource("offers", id)); }
  cancelOffer(id: ID) { return this.post<Offer>(resource("offers", id, "cancel")); }
  prepareActivation(id: ID, input: PrepareTransactionInput) {
    return this.post<TransactionSession>(resource("offers", id, "activation"), input);
  }

  getPositions() { return this.get<PositionSummary[]>("/positions"); }
  getIssuedPositions() { return this.get<PositionSummary[]>("/issued-positions"); }
  getPosition(id: ID) { return this.get<Position>(resource("positions", id)); }
  quoteInstallment(id: ID) { return this.get<PaymentQuote>(resource("positions", id, "quote")); }
  prepareInstallmentPayment(id: ID, input: PreparePositionTransactionInput) {
    return this.post<TransactionSession>(resource("positions", id, "payment"), input);
  }

  quoteTransfer(input: CreateTransferRequestInput) { return this.post<TransferQuote>("/transfers/quote", input); }
  createTransferRequest(input: CreateTransferRequestInput) { return this.post<TransferRequest>("/transfers", input); }
  getTransferRequests() { return this.get<TransferRequest[]>("/transfers"); }
  getTransferRequest(id: ID) { return this.get<TransferRequest>(resource("transfers", id)); }
  acceptTransfer(id: ID) { return this.post<TransferRequest>(resource("transfers", id, "accept")); }
  approveTransfer(id: ID) { return this.post<TransferRequest>(resource("transfers", id, "approve")); }
  rejectTransfer(id: ID) { return this.post<TransferRequest>(resource("transfers", id, "reject")); }
  cancelTransfer(id: ID) { return this.post<TransferRequest>(resource("transfers", id, "cancel")); }
  prepareTransfer(id: ID, input: PreparePositionTransactionInput) {
    return this.post<TransactionSession>(resource("transfers", id, "settlement"), input);
  }
  getTransactionSession(id: ID) { return this.get<TransactionSession>(resource("transactions", id)); }
  submitWitnesses(input: SubmitWitnessesInput) {
    return this.post<TransactionSession>(resource("transactions", input.sessionId, "witnesses"), {
      witnessesCbor: input.witnessesCbor,
    });
  }

  private async get<T>(path: string): Promise<T> { return this.json<T>(await this.request(path)); }
  private async post<T>(path: string, body: unknown = {}): Promise<T> {
    return this.json<T>(await this.request(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }));
  }
  private async json<T>(response: Response): Promise<T> {
    try { return await response.json() as T; }
    catch { throw protocolError({ code: "UNAVAILABLE", message: "Invalid protocol response", retryable: true }); }
  }
  private async request(path: string, init?: RequestInit): Promise<Response> {
    let response: Response;
    try { response = await this.fetcher(`${this.base}/api${path}`, { ...init, credentials: "include" }); }
    catch { throw protocolError({ code: "UNAVAILABLE", message: "Protocol service unavailable", retryable: true }); }
    if (!response.ok) {
      const error = await this.json<ProtocolErrorData | null>(response);
      if (error && typeof error.message === "string" && typeof error.code === "string" &&
          typeof error.retryable === "boolean") throw protocolError(error);
      throw protocolError({ code: "UNAVAILABLE", message: "Protocol service unavailable", retryable: true });
    }
    return response;
  }
}

function resource(group: string, id: ID, action?: string) {
  return `/${group}/${encodeURIComponent(id)}${action ? `/${action}` : ""}`;
}

function protocolError(data: ProtocolErrorData): ProtocolError {
  return Object.assign(new Error(data.message), { name: "ProtocolError", ...data });
}
