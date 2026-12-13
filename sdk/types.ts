// Integration contract v2.1 — shared, owned by Luis; coordinate changes.
export type ID = string;
export type Address = string; // dirección de pago Cardano en bech32
export type Amount = string;  // entero no negativo en unidades mínimas
export type ISODate = string;
export type Timestamp = string;
export type Network = 'PREPROD';

export interface Asset {
  id: string; // identificador del activo, tratado como opaco por el FE
  symbol: string;
  decimals: number;
}

// Hex sin prefijo 0x. Valores serializados por CIP-30; no inventar ni reconstruir CBOR.
export type Hex = string;
export type CborHex = string;

export interface WalletInfo {
  id: string;
  name: string;
  icon?: string;
}
export interface WalletConnection {
  walletId: string;
  networkId: number;
  changeAddress: Hex;
}
export interface WalletBalance {
  lovelace: Amount;
  assets: { assetId: string; amount: Amount }[];
}
export interface WalletContext {
  networkId: number; // CIP-30: 0 testnet, 1 mainnet; 0 no identifica Preprod por sí solo
  changeAddress: Hex; // dirección de pago en hex, no bech32
  usedAddresses: Hex[];
  unusedAddresses: Hex[];
  utxos: CborHex[]; // datos públicos, sin selección de inputs por el FE
  collateral: CborHex[]; // [] si no disponible; el backend decide si necesita más
}
export interface DataSignature {
  signature: CborHex; // COSE_Sign1
  key: CborHex; // COSE_Key
}
// Adaptador de navegador propiedad de Bri; no pertenece a ProtocolSDK.
export interface WalletAdapter {
  listAvailableWallets(): Promise<WalletInfo[]>;
  connect(walletId: string): Promise<void>; // llama a enable() en la extensión
  disconnect(): Promise<void>; // olvida conexión local; no promete revocar permisos en la extensión
  getConnection(): Promise<WalletConnection | null>;
  getContext(): Promise<WalletContext>;
  getBalance(): Promise<WalletBalance>;
  signData(addressHex: Hex, payloadHex: Hex): Promise<DataSignature>;
  signTx(unsignedTxCbor: CborHex, partialSign: true): Promise<CborHex>;
}
// signTx devuelve un transaction witness set, no una transacción completa.
// El adaptador usa CIP-30 directamente o una librería que preserve esta semántica.
export interface AuthChallenge {
  id: ID;
  addressHex: Hex;
  payloadHex: Hex;
  expiresAt: Timestamp;
}
export interface VerifyAuthInput extends DataSignature {
  challengeId: ID;
}
export interface PrepareTransactionInput {
  walletContext: WalletContext;
}
export interface PreparePositionTransactionInput extends PrepareTransactionInput {
  expectedRevision: string; // referencia opaca al estado revisado
}
export interface SubmitWitnessesInput {
  sessionId: ID;
  witnessesCbor: CborHex;
}

export interface Session {
  userId: ID;
  address: Address;
  paymentKeyHash: Hex; // identidad de pago autenticada; sin roles globales
  network: Network;
}
export interface DocumentRef {
  id: ID;
  name: string;
  sha256: string;
}
export interface InstallmentTerm {
  amount: Amount;
  dueDate: ISODate;
}
export interface OfferTerms {
  // Enlace público del inmueble publicado por la desarrolladora. Informativo:
  // no sustituye al enlace privado de la oferta ni acredita titularidad.
  propertyUrl?: string;
  propertyReference: string;
  buyerAddress: Address;
  assetId: string;
  totalPrice: Amount;
  downPayment: Amount;
  installments: InstallmentTerm[]; // orden ascendente de vencimiento
  transferFeeBps: number;
  contractDocumentId: ID;
}
export type CreateOfferInput = OfferTerms;
export type OfferStatus = 'OPEN' | 'ACTIVATING' | 'ACTIVE' | 'CANCELLED';
export interface Offer extends OfferTerms {
  id: ID;
  developerAddress: Address;
  asset: Asset;
  document: DocumentRef;
  agreementHash: string; // hash canónico de términos + hash documento + partes iniciales
  status: OfferStatus;
  shareUrl: string;
  positionId: ID | null;
  createdAt: Timestamp;
  allowedActions: OfferAction[];
  transactionSessionId: ID | null; // referencia de backend, no txHash
}
export type OfferAction = 'START_ACTIVATION' | 'SIGN_ACTIVATION' | 'CANCEL_OFFER';

export type InstallmentStatus = 'PAID' | 'PENDING' | 'OVERDUE';
export interface Installment extends InstallmentTerm {
  index: number; // 1-based
  status: InstallmentStatus;
  paidAt: Timestamp | null;
  txHash: string | null;
}
export type PositionStatus = 'ACTIVE' | 'PAID_OFF';
export interface PositionSummary {
  id: ID;
  revision: string; // referencia del UTxO vigente, opaca para el FE
  pendingTransactionSessionId: ID | null; // sesión coordinada visible al actor
  propertyReference: string;
  tokenId: string;
  developerAddress: Address;
  holderAddress: Address;
  asset: Asset;
  totalPrice: Amount;
  paidAmount: Amount; // incluye anticipo; no incluye precio de cesión
  outstandingAmount: Amount;
  paidInstallments: number;
  totalInstallments: number;
  nextInstallment: Installment | null;
  status: PositionStatus;
}
export interface PaymentRecord {
  kind: 'DOWN_PAYMENT' | 'INSTALLMENT';
  amount: Amount;
  paidAt: Timestamp;
  txHash: string;
  installmentIndex: number | null;
}
export type PositionAction = 'PAY_INSTALLMENT' | 'CREATE_TRANSFER';
export interface Position extends PositionSummary {
  agreementHash: string;
  document: DocumentRef;
  transferFeeBps: number;
  installments: Installment[];
  payments: PaymentRecord[];
  allowedActions: PositionAction[];
}
export interface PaymentQuote {
  positionId: ID;
  revision: string;
  installmentIndex: number;
  amount: Amount;
  asset: Asset;
  recipientAddress: Address;
  outstandingBefore: Amount;
  outstandingAfter: Amount;
}
export interface CreateTransferRequestInput {
  positionId: ID;
  expectedRevision: string;
  newBuyerAddress: Address;
  transferPrice: Amount;
}
export interface TransferQuote {
  revision: string;
  transferPrice: Amount;
  developerFee: Amount;
  sellerProceeds: Amount;
  buyerPayment: Amount; // excluye fee de red
  outstandingAmount: Amount;
  paidAmount: Amount;
  remainingInstallments: Installment[];
  asset: Asset;
}
export type TransferStatus =
  | 'AWAITING_BUYER' | 'AWAITING_DEVELOPER' | 'READY_TO_SIGN'
  | 'SIGNING' | 'SUBMISSION_UNKNOWN' | 'SUBMITTED' | 'COMPLETED' | 'REJECTED'
  | 'CANCELLED' | 'STALE';
export type TransferAction = 'ACCEPT' | 'APPROVE' | 'REJECT' | 'CANCEL'
  | 'START_SETTLEMENT' | 'SIGN_SETTLEMENT';
export interface TransferRequest {
  id: ID;
  positionId: ID;
  propertyReference: string;
  sellerAddress: Address;
  newBuyerAddress: Address;
  developerAddress: Address;
  quote: TransferQuote;
  status: TransferStatus;
  buyerAccepted: boolean;
  developerApproved: boolean; // aprobación administrativa, NO firma final
  shareUrl: string;
  transactionSessionId: ID | null; // referencia de backend, no txHash
  createdAt: Timestamp;
  allowedActions: TransferAction[];
}
export type TransactionKind = 'ACTIVATE_POSITION' | 'PAY_INSTALLMENT' | 'TRANSFER_POSITION';
export type TransactionStatus = 'AWAITING_SIGNATURES' | 'READY' | 'SUBMISSION_UNKNOWN' | 'SUBMITTED' | 'CONFIRMED' | 'FAILED' | 'EXPIRED' | 'STALE' | 'CANCELLED';
export interface TransactionCosts {
  networkFeeLovelace: Amount;
  additionalMinAdaLovelace: Amount; // ADA adicional inmovilizado en outputs, no fee
  collateralLovelace: Amount; // cantidad de colateral en riesgo, no fee normal
}
export type TransactionReview =
  | { kind: 'ACTIVATE_POSITION'; offerId: ID; agreementHash: string; asset: Asset; downPayment: Amount; outstandingAfter: Amount; developerAddress: Address; buyerAddress: Address }
  | { kind: 'PAY_INSTALLMENT'; payment: PaymentQuote }
  | { kind: 'TRANSFER_POSITION'; requestId: ID; quote: TransferQuote; sellerAddress: Address; newBuyerAddress: Address; developerAddress: Address }; 
export interface RequiredSignature {
  address: Address;
  paymentKeyHash: Hex; // identidad criptográfica requerida, no nombre de wallet
  role: 'DEVELOPER' | 'BUYER' | 'SELLER';
  signed: boolean;
}
export interface TransactionSession {
  id: ID;
  kind: TransactionKind;
  status: TransactionStatus;
  requiredSignatures: RequiredSignature[];
  canSign: boolean; // calculado por SDK para la sesión autenticada actual
  unsignedTxCbor: CborHex | null; // transacción completa sin firmas de usuario, disponible para firmantes autorizados mientras procede firmar
  txBodyHash: Hex; // inmutable para esta sesión
  costs: TransactionCosts;
  review: TransactionReview;
  feePayerAddress: Address; // comprador inicial/nuevo comprador o titular que paga cuota
  expiresAt: Timestamp;
  txHash: string | null;
  error: ProtocolErrorData | null;
  referenceId: ID; // offerId, positionId o transferRequestId según kind
}
export type ErrorCode = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND'
  | 'INVALID_INPUT' | 'WRONG_NETWORK' | 'WALLET_REJECTED'
  | 'INSUFFICIENT_FUNDS' | 'INSUFFICIENT_COLLATERAL' | 'ACCOUNT_CHANGED' | 'CONFLICT' | 'STALE_STATE'
  | 'TRANSACTION_EXPIRED' | 'TRANSACTION_FAILED' | 'UNAVAILABLE' | 'UNKNOWN';
export interface ProtocolErrorData {
  code: ErrorCode;
  message: string;
  retryable: boolean;
  fieldErrors?: Record<string, string>;
}
// Las promesas fallidas rechazan con un Error que expone estos campos.
export interface ProtocolError extends Error, ProtocolErrorData {}
