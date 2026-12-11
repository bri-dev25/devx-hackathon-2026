# Frontend Integration Contract — v2.1

Documento de integración para Bri, Luis y sus agentes. Sustituye v2.0 y las propuestas anteriores de la conversación. Las interfaces compilables de `sdk/types.ts` y `sdk/protocol.ts` son la fuente estructural; este MD define su semántica. El bloque de tipos se incluye para que Bri pueda leer este documento de forma independiente; no copiar una segunda implementación. Cualquier divergencia se resuelve entre ambos antes de cambiar código.

## 1. Alcance y responsabilidades

- Bri: diseño libre en Stitch, frontend responsive, navegación, formularios, integración CIP-30 (detección, conexión, lectura de datos públicos, `signData` y `signTx`), estados visuales e invocación del SDK. La wallet firma localmente tras una acción explícita del usuario.
- Luis: contrato e implementación del SDK de negocio real, verificación de autenticación, persistencia, documentos, construcción de transacciones, verificación y ensamblado de witnesses, envío a Cardano, contratos on-chain, consultas y confirmación. No solicita firmas directamente a las wallets ni custodia claves.
- No implementar marketplace, inventario, administración de proyectos inmobiliarios, KYC automatizado, débitos automáticos ni ajustes CAC. Los participantes se conocen fuera del sistema.
- No diseñar el frontend alrededor de endpoints HTTP, datums, redeemers, UTxOs ni proveedores blockchain. Las operaciones de negocio usan exclusivamente `ProtocolSDK`; la integración de wallet usa exclusivamente un adaptador CIP-30 de navegador, responsabilidad de Bri. El FE no construye transacciones, selecciona UTxOs para gastar, calcula fees ni combina firmas.
- No usar claves privadas, seeds ni credenciales del proveedor blockchain en el frontend. La wallet conserva sus claves.
- Stack propuesto para el MVP: React + TypeScript + Vite. Se permite cualquier librería visual.
- Separar `MockProtocolSDK` y `MockWalletAdapter` de las implementaciones reales. Ambas parejas deben ser sustituibles sin cambiar pantallas, tipos ni lógica de navegación.
- Arquitectura no custodial: FE solicita firmas, backend construye/verifica/ensambla/envía, Cardano valida. El SDK de negocio no importa MeshJS ni accede a `window.cardano`.

## 2. Convenciones obligatorias

- TypeScript. Importar los tipos de `sdk/types.ts` y la interfaz de `sdk/protocol.ts`; adaptar la ubicación únicamente si el scaffold lo exige y acordarlo con Luis. No duplicarlos.
- IDs opacos (`string`); no derivar identidad ni permisos de ellos. `positionId` identifica una posición de manera estable incluso después de una cesión.
- Dinero: `Amount` es un string decimal entero no negativo en unidades mínimas del activo (p. ej. `"2000000000"` representa 2.000 unidades de un activo con 6 decimales). Nunca usar `number` para almacenar dinero ni hacer aritmética monetaria con floats. Mostrar moneda usando `decimals`.
- Para el demo usar un activo de prueba configurable con 6 decimales y símbolo `tUSD`; no presentarlo como USD real ni asumir que ADA equivale a USD. Las comisiones de red se muestran separadamente en lovelace.
- `feeBps`: entero de 0 a 10000; 100 = 1%. Comisión de cesión descontada del precio del vendedor, redondeada hacia abajo a unidades mínimas. La cotización del SDK es la autoridad.
- Fechas de vencimiento: `YYYY-MM-DD` interpretada en `America/Argentina/Buenos_Aires`. Timestamps: ISO 8601 UTC. El SDK transforma vencimientos en condiciones temporales del contrato.
- Los importes, titularidad, permisos, comisiones y estado definitivo proceden del SDK. El FE solo envía intenciones; no calcula saldos autoritativos ni acepta un rol autodeclarado.
- No introducir dependencias de producción en servicios externos desde los mocks.

## 3. Tipos compartidos

```ts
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
```

## 4. SDK de negocio

```ts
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
  getPositions(): Promise<PositionSummary[]>;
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
```


### Reglas adicionales obligatorias de v2.1

- **Roles contextuales:** no allowlist ni registro de desarrolladoras. Cualquier wallet autenticada puede emitir una oferta; el emisor de esa oferta es la desarrolladora a efectos del protocolo. Comprador designado y titular se derivan de cada recurso, por payment key hash. Un selector visual de modo de navegación no confiere permisos. No se verifica que el emisor sea una inmobiliaria real.
- **Ofertas inmutables:** después de crear una oferta no hay edición. Si cambia un término, cancelar la anterior cuando sea seguro y crear otra. `offerId` identifica la oferta revisada. Las ofertas y documentos son privados y sus enlaces no son credenciales. El documento cargado es inmutable. El uploader puede acceder a su documento; después, únicamente los participantes autorizados de oferta/posición/cesión. `getPosition` permite lectura a emisor, titular y cesionario designado con solicitud relevante (solo lectura para este último); `getPositions` lista únicamente posiciones del titular. El cedente anterior puede consultar su solicitud histórica y sus documentos asociados, no obtiene acceso indefinido al estado actual de la posición. El backend verifica estos permisos incluso con un enlace.
- **Compromisos:** `document.sha256` es el hash del archivo original; `agreementHash` es SHA-256 de una representación canónica versionada de términos, partes iniciales y documentHash, calculada por Luis. El hash no garantiza equivalencia semántica ni exigibilidad legal. No almacenar el hash de una transacción futura dentro del PDF original.
- **Revisiones:** `Position.revision` identifica el UTxO del estado vigente (opaco para Bri). `PaymentQuote.revision` y `TransferQuote.revision` reflejan el mismo estado. `quoteTransfer` y `createTransferRequest` reciben expectedRevision del detalle revisado; `prepareInstallmentPayment` y `prepareTransfer` reciben la revisión de su cotización. El backend rechaza `STALE_STATE` si no coincide. No se cambia el estado económico de una solicitud ya aceptada: se crea otra. `acceptTransfer` y `approveTransfer` verifican internamente que la solicitud fija sigue vigente.
- **Concurrencia:** no se requiere bloqueo global de posición. Una misma salida no se gasta dos veces; si se confirma otra operación sobre el estado, la cesión anterior pasa a STALE y sus firmas no se reutilizan. Puede limitarse la preparación simultánea desde la app para simplificar UX, sin venderlo como garantía on-chain. Si hay sesión de pago no terminal, reanudarla en lugar de duplicarla; el SDK conserva sesiones de cesión en sus solicitudes y expone las acciones disponibles. `pendingTransactionSessionId` identifica la sesión de pago pendiente del titular (no una txHash); si no hay ninguna, null. No usarlo como lock global.
- **Estados de sesión:** AWAITING_SIGNATURES → READY → SUBMITTED → CONFIRMED; READY puede pasar por SUBMISSION_UNKNOWN si el envío es incierto. FAILED solo para fallo definitivo; EXPIRED al vencer sin confirmación; STALE cuando inputs/estado ya no permiten esa transacción; CANCELLED para sesión abandonada por el backend antes de enviar, sin prometer revocación de firmas. READY/SUBMISSION_UNKNOWN/SUBMITTED requieren reconciliación antes de reintentar; comprobar txHash/cadena antes de clasificar stale o expirada para no confundir el consumo exitoso de sus propios inputs. El backend calcula txHash del cuerpo antes del envío y lo conserva en caso incierto. No reabrir una oferta mientras una activación firmada aún pueda ejecutarse. No se ofrece cancelación on-chain de transacciones confirmadas.
- **Confirmación:** backend verifica que el estado on-chain esperado fue observado y aplica una política de confirmación documentada. Refrescar estado de dominio después de CONFIRMED; no mostrar éxito por READY o SUBMITTED. Manejar rechazos de wallet sin perder la sesión vigente.
- **Resumen de firma:** todos los firmantes ven TransactionSession.review y costs antes de confirmar. El backend verifica que el resumen corresponda al cuerpo de transacción, no al formulario; la wallet muestra su propio diálogo. El FE no puede modificar los datos de la transacción.
- **Token protegido:** obtener posiciones con SDK, no con listado de NFTs de la wallet. El token identificador y estado están protegidos por script o mecanismo equivalente que impida transferir sin las reglas de la posición. La wallet controla la posición mediante su clave, no necesariamente custodia el NFT en una dirección personal.
- **Unicidad:** una oferta debe tener un compromiso de activación único (ver ARCHITECTURE.md). Esto no acredita que el inmueble sea único o legítimo fuera del protocolo. El FE no hace verificaciones de emisión; solo muestra el resultado confirmado.
- **Wallet:** verificar cuenta y red al recuperar foco y antes de firmar; tratar errores CIP-30 de cambio de cuenta como ACCOUNT_CHANGED. getConnection no promete eventos universales. getBalance es informativo, no prueba de solvencia. Para el demo se limita a una clave de pago por actor/input seleccionado; cualquier incompatibilidad se comunica, no se improvisa un cambio de contrato.
- **Recuperación:** prepare* idempotente para la misma intención y estado vigente; submitWitnesses idempotente por sesión y witness. No hacer reintento automático de una operación económica incierta. Un request de cesión solo activo por posición es una regla de coordinación off-chain, no una restricción global de la cadena.

### Semántica de integración


- Conexión y autenticación: Bri implementa `wallet.listAvailableWallets`, `wallet.connect`, `wallet.getConnection`, `wallet.getBalance` y `wallet.getContext`; solicita un challenge al SDK usando la dirección de cambio (dirección de pago controlada por clave) y networkId; llama a `wallet.signData(challenge.addressHex, challenge.payloadHex)` y entrega el resultado a `sdk.verifyAuth`. Luis valida la prueba CIP-8/CIP-30, dirección, expiración, uso único, sesión e identidad. El backend debe validar la correspondencia con el payment key hash y usarlo como identidad, no roles globales. El FE conserva el addressHex autenticado localmente para comparar con getConnection; si cambia, cierra sesión y reautentica. CIP-30 distingue mainnet/testnet, no necesariamente Preprod de Preview; el SDK real consulta y valida UTxOs contra Preprod. No dar por válida la red solo por `networkId === 0`.
- `createOffer`, `createTransferRequest`, `acceptTransfer`, `approveTransfer`, `rejectTransfer`, `cancelTransfer`, `cancelOffer`: operaciones off-chain autenticadas. No abrir popup de firma de transacción por estas acciones.
- `prepareActivation`, `prepareInstallmentPayment`, `prepareTransfer`: preparan o recuperan una sesión. El actor que aporta fondos (comprador inicial, titular o nuevo comprador respectivamente) envía su `WalletContext` vigente; el backend verifica que corresponda a su identidad y selecciona inputs, colateral, cambio y fees. Para el MVP ese actor paga también fees y aporta el colateral necesario. Los demás firmantes no necesitan aportar UTxOs ni colateral. Nunca aceptar datos de wallet como prueba de fondos o autorización sin validarlos.
- Firma: tras confirmación explícita, si `canSign` es true y `unsignedTxCbor` está disponible, el FE llama a `wallet.signTx(unsignedTxCbor, true)` y pasa el witness set devuelto intacto a `sdk.submitWitnesses({ sessionId, witnessesCbor })`. Para la demo se usa el mismo flujo con la wallet simulada. No confundir el witness set con una transacción firmada. No modificar el cuerpo de la transacción ni combinar witnesses en el FE.
- El backend verifica que cada witness corresponda al cuerpo y firmante autorizados, preserva witnesses de scripts y demás datos necesarios, reúne todos los testigos y envía la transacción completa cuando estén todas las firmas. `READY` significa firmas completas pendientes de envío. `SUBMITTED` no equivale a confirmado. Los envíos son responsabilidad de Luis, no de `wallet.submitTx`.
- Todos los participantes firman el mismo cuerpo de transacción; si cambia el cuerpo, se crea otra sesión y se pierden las firmas anteriores. Si los UTxOs se consumen o la vigencia expira, se reconstruye con contexto actualizado del financiador. Un participante puede recuperar la sesión desde su enlace sin que los demás estén conectados.
- `getTransactionSession`: recuperar el ID desde `Offer.transactionSessionId`, `Position.pendingTransactionSessionId` o `TransferRequest.transactionSessionId`; consultar periódicamente mientras exista una sesión no terminal (por ejemplo cada 3 segundos, detener al desmontar pantalla). Al confirmar, refrescar oferta/posición/cesión. No mostrar éxito definitivo antes de `CONFIRMED`.
- Si el estado es `SUBMISSION_UNKNOWN`, consultar la sesión y no reconstruir ni asumir fallo. Si falla definitivamente, queda `STALE` o expira, mostrar el error y permitir reconstrucción mediante la acción inicial si el SDK lo autoriza. Nunca reutilizar firmas de otra sesión. Si la wallet rechaza la firma, conservar la sesión y permitir reintentar mientras esté vigente; no marcar la operación completa como fallida automáticamente.
- Si cambia la cuenta o wallet, llamar a `sdk.logout()`, desconectar el adaptador local, limpiar datos privados y autenticar nuevamente. Verificar la cuenta conectada antes de cada firma. Una sesión de transacción válida se puede recuperar tras reautenticarse como la misma identidad.
- Mutaciones: bloquear doble clic durante la llamada. El SDK real será responsable de idempotencia y concurrencia; no reenviar automáticamente una operación económica de resultado incierto.

### Ejemplo de integración (normativo en el orden, no en el diseño)

```ts
await wallet.connect(walletId);
const context = await wallet.getContext();
const challenge = await sdk.requestAuthChallenge(context.changeAddress, context.networkId);
const proof = await wallet.signData(challenge.addressHex, challenge.payloadHex);
const session = await sdk.verifyAuth({ challengeId: challenge.id, ...proof });

// Ejemplo: el titular revisa una cotización y luego inicia el pago.
const paymentQuote = await sdk.quoteInstallment(positionId);
// Mostrar paymentQuote y esperar aceptación antes de preparar.
const tx = await sdk.prepareInstallmentPayment(positionId, {
  walletContext: await wallet.getContext(),
  expectedRevision: paymentQuote.revision,
});
// Ejecutar estas líneas solo tras confirmación explícita del usuario.
if (tx.canSign && tx.unsignedTxCbor) {
  const witnessesCbor = await wallet.signTx(tx.unsignedTxCbor, true);
  await sdk.submitWitnesses({ sessionId: tx.id, witnessesCbor });
}
// Consultar getTransactionSession(tx.id) y refrescar posición al confirmar.
```

Para firmantes posteriores en activación o cesión, recuperar la sesión con `getTransactionSession` y ejecutar únicamente el paso de firma y envío de witnesses; no volver a preparar la transacción. Los nombres `sdk` y `wallet` son instancias distintas, inyectadas en el frontend.

## 5. Las ocho pantallas y su contrato funcional

No se prescribe diseño, layout, framework visual ni textos exactos. Se pueden usar modales o subrutas; conservar todas las capacidades siguientes.

| # | Pantalla | Datos / funciones | Acciones y condiciones |
|---|---|---|---|
| 1 | Conexión de wallet | `wallet.listAvailableWallets`, `wallet.connect`, `wallet.getContext`, `wallet.getConnection`, `wallet.getBalance`, `requestAuthChallenge`, `wallet.signData`, `verifyAuth`, `getSession`, `logout`, `wallet.disconnect` | Seleccionar wallet, conectar, mostrar red e identidad; cualquier wallet autenticada puede crear ofertas. Las acciones sobre cada recurso dependen de su relación con ese contrato. |
| 2 | Creación de oferta contractual | `getPaymentAssets`, `uploadDocument`, `createOffer`, `getOffers`, `cancelOffer` | Formulario con todos los campos de `CreateOfferInput`; mostrar enlace privado y ofertas propias para retomar activaciones. No emitir token en esta pantalla. |
| 3 | Revisión y aceptación del contrato | `getOffer`, `getDocumentUrl`, `prepareActivation`, `getTransactionSession`, `wallet.signTx`, `submitWitnesses` | Mostrar documento, anticipo, calendario, precio y comisión. Confirmación explícita del comprador. Comprador inicia sesión de activación; comprador y desarrolladora firman el mismo cuerpo. La desarrolladora accede a esta vista desde sus ofertas. |
| 4 | Mis posiciones | `getPositions` | Listado exclusivamente de posiciones del titular actual. Mostrar capital pagado, deuda, próxima cuota y estado. Acceso a detalle. |
| 5 | Detalle de posición | `getPosition`, `getDocumentUrl`, `quoteInstallment`, `prepareInstallmentPayment`, `getTransactionSession`, `wallet.signTx`, `submitWitnesses` | Mostrar token, documento, condiciones, cronograma e historial. Permitir pagar próxima cuota y crear cesión según `allowedActions`. Mostrar cotización y el resumen de sesión con costes antes de firmar. |
| 6 | Crear solicitud de cesión | `getPosition`, `quoteTransfer`, `createTransferRequest` | Capturar únicamente posición, wallet del nuevo comprador y precio de cesión. Mostrar deuda, cuotas, comisión y neto desde cotización. Generar enlace privado. |
| 7 | Solicitudes de cesión | `getTransferRequests`, `getTransferRequest`, `approveTransfer`, `rejectTransfer` | Desarrolladora revisa solicitudes y aprueba/rechaza off-chain tras verificaciones externas. Comprador/vendedor pueden reutilizar el listado como «Mis cesiones». |
| 8 | Detalle y ejecución de cesión | `getTransferRequest`, `getPosition`, `getDocumentUrl`, `acceptTransfer`, `approveTransfer`, `rejectTransfer`, `cancelTransfer`, `prepareTransfer`, `getTransactionSession`, `wallet.signTx`, `submitWitnesses` | Mostrar partes, precio, comisión, neto, deuda y calendario, acuerdo original y costes de la sesión. Aceptación explícita del nuevo comprador; aprobación administrativa; preparación por nuevo comprador; firmas finales de vendedor, comprador y desarrolladora; seguimiento hasta confirmación. |

### Rutas sugeridas (no obligatorias)

`/connect`, `/offers/new`, `/offers/:id`, `/positions`, `/positions/:id`, `/positions/:id/transfer/new`, `/transfers`, `/transfers/:id`. Los enlaces privados devueltos por el SDK deben usarse tal cual. Conservar destino al conectar wallet. Un enlace no otorga acceso: el SDK valida identidad y participación.

## 6. Flujos y estados

### 6.1 Activación inicial

1. Desarrolladora sube documento y crea oferta `OPEN`; copia enlace al comprador designado.
2. Comprador abre oferta, acepta condiciones y llama `prepareActivation` con su contexto de wallet. SDK crea sesión `AWAITING_SIGNATURES`; oferta pasa a `ACTIVATING`.
3. Cada participante recupera la misma sesión y firma desde su propia wallet con `signTx(..., true)`; remite el witness set con `submitWitnesses`. La firma de la desarrolladora autoriza la emisión y los términos; la del comprador acepta términos y anticipo.
4. SDK envía al reunir ambas firmas. Mostrar pendiente de red.
5. Tras confirmación, oferta `ACTIVE`, `positionId` disponible. Posición emitida con anticipo contabilizado y saldo pendiente correcto. Si falla definitivamente o expira, el SDK devuelve oferta a `OPEN` solo si la activación anterior no puede confirmarse y la oferta sigue válida.
6. Una oferta solo puede activar una posición. La interfaz nunca simula éxito antes de la confirmación, salvo dentro del mock explícito.

### 6.2 Pago de cuota

1. Obtener posición vigente y `quoteInstallment`. Solo se paga la siguiente cuota pendiente completa en este MVP; la cotización fija su revisión y se envía como expectedRevision; se permiten pagos anticipados y atrasados sin penalización automática.
2. Mostrar importe, destinatario, deuda antes/después y activo. Usuario llama `prepareInstallmentPayment` con su contexto de wallet, revisa la sesión y confirma; el FE llama a `wallet.signTx(..., true)` y `submitWitnesses`.
3. Solo firma el titular. Tras confirmación, actualizar historial, contador, deuda y próximo vencimiento. Si saldo cero, mostrar `PAID_OFF`. No incluye escrituración ni transferencia del título inmobiliario.

### 6.3 Cesión privada

```text
AWAITING_BUYER -> AWAITING_DEVELOPER -> READY_TO_SIGN
                                          |
                                          v
                                       SIGNING -> SUBMITTED -> COMPLETED
```

1. Titular crea solicitud privada. `AWAITING_BUYER`.
2. Nuevo comprador revisa y acepta precio y obligaciones. `AWAITING_DEVELOPER`.
3. Desarrolladora verifica al comprador fuera de la aplicación y aprueba. `READY_TO_SIGN` (todavía no hay autorización on-chain).
4. Nuevo comprador inicia `prepareTransfer` con su contexto de wallet para que el backend pueda seleccionar sus fondos. `SIGNING`.
5. Vendedor, nuevo comprador y desarrolladora recuperan la misma sesión, firman localmente con `wallet.signTx(..., true)` y envían witnesses mediante `submitWitnesses`. Al completarse las firmas, el backend ensambla y envía; marca `SUBMITTED` cuando la red acepta el envío.
6. Al confirmar: `COMPLETED`, el token/ID de posición se mantiene, titular cambia, vendedor recibe el neto y desarrolladora la comisión. La deuda y el cronograma no se alteran por el precio de cesión.
7. `REJECTED` y `CANCELLED` son terminales antes de iniciar la sesión de firma. `STALE` indica que el estado contractual cambió (ej.: se pagó una cuota desde la solicitud); invalidar sesión no enviada y crear otra solicitud con condiciones vigentes; se requieren nuevas aceptaciones, aprobaciones y firmas. Si una sesión expira sin cambio de términos y la operación anterior ya no puede confirmarse, el SDK puede volver a `READY_TO_SIGN` para reconstruirla y recolectar todas las firmas. No prometer cancelar una transacción ya firmada/enviada. `CANCELLED` de sesión significa abandono local, no revocación criptográfica.

La UI debe basar botones habilitados en `allowedActions` y `canSign`, no solo en estados. El SDK decide si una persona puede ejecutar una acción. No inventar botones para acciones no definidas.

## 7. Validaciones y reglas económicas

- Oferta: referencia no vacía, comprador diferente de desarrolladora, activo permitido, precio positivo, anticipo no superior al precio, cuotas positivas con fechas crecientes. `totalPrice = downPayment + sum(installments.amount)`. Para el MVP al menos una cuota.
- Cesión: titular actual como vendedor, nuevo comprador distinto de vendedor y desarrolladora, precio positivo para el MVP, una solicitud activa por posición. El backend comprueba revisión, saldo y permisos antes de construir; el validador comprueba las condiciones on-chain. El FE devuelve el expectedRevision de la posición/cotización consultada sin interpretarlo.
- La deuda pendiente representa pagos a la desarrolladora, no el precio de adquisición de segunda mano. `paidAmount + outstandingAmount = totalPrice`. El precio de cesión no modifica este balance.
- `sellerProceeds + developerFee = transferPrice`. `buyerPayment = transferPrice`, sin incluir fee de red. Los costes de red, minimum ADA adicional y colateral se muestran por separado desde TransactionSession.costs; el colateral no es una comisión normal.
- Los roles son contextuales; una wallet puede emitir un contrato y comprar otro. El frontend puede validar formatos para mejorar UX, pero el backend y validadores son autoridad. No confiar en importes derivados enviados por el usuario.
- No mostrar documento privado a terceros. La autorización se verifica por participante y recurso. No publicar documentos completos, DNI, solvencia ni referencias personales; las direcciones y movimientos on-chain sí son públicos.
- El token representa una posición contractual; no afirmar que acredita propiedad registral del inmueble. La eficacia jurídica depende de los acuerdos y consentimientos externos.

## 8. Datos ficticios para mocks

Usar un único fixture coherente para todas las pantallas. Las direcciones siguientes son etiquetas ficticias deliberadamente inválidas; en modo mock no validarlas como direcciones reales ni enviarlas a la red.

```ts
const demoAsset: Asset = { id: 'demo-tusd', symbol: 'tUSD', decimals: 6 };
const demoActors = {
  developer: 'mock_developer',
  seller: 'mock_buyer_a',
  buyer: 'mock_buyer_b',
};
const demoTerms: CreateOfferInput = {
  propertyReference: 'Palermo Residence · 4B',
  buyerAddress: demoActors.seller,
  assetId: demoAsset.id,
  totalPrice: '100000000000', // 100.000 tUSD
  downPayment: '20000000000', // 20.000 tUSD
  installments: Array.from({ length: 40 }, (_, i) => ({
    amount: '2000000000', // 2.000 tUSD
    dueDate: new Date(Date.UTC(2027, 1 + i, 1)).toISOString().slice(0, 10),
  })),
  transferFeeBps: 100,
  contractDocumentId: 'doc-demo-001',
};
const demoTransferInput: CreateTransferRequestInput = {
  positionId: 'pos-demo-001',
  expectedRevision: 'mock-utxo-001#0',
  newBuyerAddress: demoActors.buyer,
  transferPrice: '35000000000', // 35.000 tUSD
};
```

Caso de prueba con posición ya activada y 10 cuotas pagadas (además del anticipo):

| Campo | Valor en tUSD | Valor `Amount` |
|---|---:|---|
| Precio contractual | 100.000 | `100000000000` |
| Anticipo | 20.000 | `20000000000` |
| Capital abonado | 40.000 | `40000000000` |
| Deuda pendiente | 60.000 | `60000000000` |
| Cuota | 2.000 | `2000000000` |
| Precio de cesión | 35.000 | `35000000000` |
| Comisión desarrolladora (1%) | 350 | `350000000` |
| Neto vendedor | 34.650 | `34650000000` |
| Pago del nuevo comprador | 35.000 | `35000000000` |

Después de la cesión, la posición conserva 10 cuotas pagadas de 40 y deuda de 60.000 tUSD. Después de una cuota adicional por el nuevo titular, deuda de 58.000 tUSD y 11 cuotas pagadas. El vendedor anterior deja de ver la posición en `getPositions`, pero conserva acceso a su solicitud histórica.

## 9. Instrucciones explícitas para el agente de código de Bri

1. Implementar `MockProtocolSDK implements ProtocolSDK` con estado compartido persistente durante la demo (localStorage o equivalente), sin backend real. Implementar `MockWalletAdapter implements WalletAdapter` y el adaptador CIP-30 real de navegador. No dispersar fixtures dentro de componentes. Los valores hex/CBOR ficticios son opacos y solo válidos en modo mock; no enviarlos a una wallet o red real. El mock vincula los witnesses simulados al actor y `txBodyHash` de la sesión.
2. Implementar un selector de actor exclusivo de modo demo, con las tres identidades anteriores. Cambiar de actor debe conservar el estado global de ofertas, posiciones, cesiones y sesiones, pero recalcular permisos. No exponer ese selector en modo real.
3. Proveer un flujo desde oferta nueva y otro fixture con posición parcialmente pagada. No confundir ambos escenarios ni duplicar IDs.
4. Simular latencia, challenge de autenticación, firmas parciales mediante `MockWalletAdapter` y confirmación asíncrona. Simular rechazo de wallet, saldo insuficiente, expiración, estado desactualizado y acceso prohibido. La firma simulada no requiere una wallet real. Etiquetar claramente «Modo demo / datos simulados».
5. Usar un único punto de inyección para SDK y wallet (contexto o equivalente); mock y real deben implementar exactamente las interfaces respectivas. No implementar el SDK real de forma especulativa. No mezclar wallet real con SDK mock ni viceversa. El adaptador real puede usar CIP-30 o MeshJS si devuelve los datos definidos; comprobar la semántica de firma parcial.
6. Mantener formularios y componentes visuales independientes del SDK. Implementar las interacciones de wallet (detección, conexión, autenticación, firma) en un servicio/hook de Bri, no repetirlas por pantalla. No generar rutas REST propias, tablas de backend, contratos Aiken, construcción de transacciones ni lógica de blockchain alternativa.
7. Mostrar loading, vacío, error recuperable, conexión requerida, permisos insuficientes, firma pendiente, confirmación pendiente, éxito y fallo. No considerar `SUBMITTED` como éxito definitivo.
8. Mostrar cantidades humanizadas, pero convertir entradas a `Amount` sin floats. Los formularios deben incluir moneda y no permitir más decimales que los del activo.
9. Usar `allowedActions` para acciones de dominio; `canSign` para firma. Refrescar estado al volver a pantalla o cambiar de actor; detener polling al salir.
10. Si falta un campo necesario para la UX, comunicarlo a Luis; no modificar silenciosamente el contrato. Los campos decorativos pueden ser propios del FE, pero no convertirse en requisitos de integración.

## 10. Criterios de aceptación de integración

- [ ] Las ocho capacidades de pantalla están implementadas sin marketplace ni gestión de proyectos.
- [ ] Los mocks cumplen `ProtocolSDK` y `WalletAdapter`; ambos se consumen por el punto de inyección.
- [ ] Adaptador CIP-30 real implementa conexión, lectura de contexto, `signData` y firma parcial `signTx`. No envía transacciones a Cardano ni expone claves.
- [ ] La autenticación usa challenge del SDK y firma local; no existen roles globales ni privilegios por selección.
- [ ] El FE entrega witnesses intactos al SDK, usa la misma sesión para todos los firmantes y no muestra éxito antes de `CONFIRMED`.
- [ ] Desarrolladora crea una oferta y comparte enlace; comprador revisa documento y condiciones.
- [ ] Dos firmas simuladas activan la posición; la oferta no genera dos posiciones válidas.
- [ ] Un pago simulado actualiza deuda e historial solo al confirmar.
- [ ] Titular inicia cesión, comprador acepta, desarrolladora aprueba; cada actor ve sus acciones correspondientes.
- [ ] Las tres firmas simuladas liquidan la cesión y conservan deuda y cronograma; el nuevo titular puede pagar la siguiente cuota.
- [ ] Se pueden demostrar rechazo de firma, expiración, acceso no autorizado y solicitud desactualizada.
- [ ] Al sustituir ambos mocks por SDK y adaptador reales no se requiere rediseñar formularios ni cambiar modelos de datos.

## 11. Límites y pendientes técnicos

Los detalles de las herramientas, implementación del validador, wallets compatibles y política de confirmación deben verificarse en el repositorio real. Las decisiones de simplificación del MVP están en `DECISIONS.md`. No se han ejecutado transacciones, verificado contratos ni comprobado el scaffold al redactar este documento. El contrato es una propuesta consolidada para congelar tras revisión de ambos; no es una API ya implementada. Ver `HACKATHON.md` para criterios de entrega.

## 12. Prompt para Bri

Leer `BRI_PROMPT.md`. Implementar mocks y adaptador real de wallet, no el backend. El SDK real lo entrega Luis. El frontend de entrega debe usar la red Preprod, no el modo mock.
