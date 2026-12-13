import type {
  Asset,
  AuthChallenge,
  CreateOfferInput,
  CreateTransferRequestInput,
  DocumentRef,
  Hex,
  ID,
  Offer,
  PaymentQuote,
  Position,
  PositionSummary,
  PreparePositionTransactionInput,
  PrepareTransactionInput,
  Session,
  SubmitWitnessesInput,
  TransactionSession,
  TransferQuote,
  TransferRequest,
  VerifyAuthInput,
  WalletAdapter
} from "./types";

export interface ProtocolSDK {
  // Autenticación: el FE firma el challenge con su WalletAdapter
  requestAuthChallenge(addressHex: Hex, networkId: number): Promise<AuthChallenge>;
  verifyAuth(input: VerifyAuthInput): Promise<Session>;
  getSession(): Promise<Session | null>;
  logout(): Promise<void>;
  getPaymentAssets(): Promise<Asset[]>;

  // Documentos (privados)
  uploadDocument(file: File): Promise<DocumentRef>;
  getDocumentUrl(documentId: ID): Promise<string>;

  // Ofertas
  createOffer(input: CreateOfferInput): Promise<Offer>;
  getOffers(): Promise<Offer[]>; // ofertas emitidas o recibidas por la identidad actual
  getOffer(offerId: ID): Promise<Offer>;
  cancelOffer(offerId: ID): Promise<Offer>;
  prepareActivation(offerId: ID, input: PrepareTransactionInput): Promise<TransactionSession>;

  // Posiciones
  getPositions(): Promise<PositionSummary[]>; // posiciones de las que la identidad actual es titular
  getIssuedPositions(): Promise<PositionSummary[]>; // posiciones emitidas por la identidad actual
  getPosition(positionId: ID): Promise<Position>;
  quoteInstallment(positionId: ID): Promise<PaymentQuote>;
  prepareInstallmentPayment(positionId: ID, input: PreparePositionTransactionInput): Promise<TransactionSession>;

  // Cesiones privadas
  quoteTransfer(input: CreateTransferRequestInput): Promise<TransferQuote>;
  createTransferRequest(input: CreateTransferRequestInput): Promise<TransferRequest>;
  getTransferRequests(): Promise<TransferRequest[]>;
  getTransferRequest(requestId: ID): Promise<TransferRequest>;
  acceptTransfer(requestId: ID): Promise<TransferRequest>;
  approveTransfer(requestId: ID): Promise<TransferRequest>;
  rejectTransfer(requestId: ID): Promise<TransferRequest>;
  cancelTransfer(requestId: ID): Promise<TransferRequest>;
  prepareTransfer(requestId: ID, input: PreparePositionTransactionInput): Promise<TransactionSession>;

  // Transacciones: patrón común a todas las operaciones on-chain
  getTransactionSession(sessionId: ID): Promise<TransactionSession>;
  submitWitnesses(input: SubmitWitnessesInput): Promise<TransactionSession>;
}
