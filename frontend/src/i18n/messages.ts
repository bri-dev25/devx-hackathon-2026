import type { ErrorCode, InstallmentStatus, OfferStatus, PositionStatus, TransactionStatus, TransferStatus } from "../../../sdk/types";

import type { ScheduleErrorCode } from "../lib/schedule";

export type Locale = "es" | "en" | "pt";

export const LOCALES: Locale[] = ["es", "en", "pt"];

type StatusCopy = {
  offer: Record<OfferStatus, string>;
  position: Record<PositionStatus, string>;
  installment: Record<InstallmentStatus, string>;
  transfer: Record<TransferStatus, string>;
  transaction: Record<TransactionStatus, string>;
  role: Record<"DEVELOPER" | "BUYER" | "SELLER", string>;
};

type ErrorCopy = Record<ErrorCode, { title: string; message: string }>;

export type Messages = {
  langLabel: string;
  brand: string;
  nav: { offers: string; positions: string; transfers: string; account: string };
  demo: {
    banner: string;
    roleLabel: string;
    scenarios: string;
    clear: string;
    next: string;
    reject: string;
    rejectArmed: string;
    reset: string;
    exit: string;
    switchFailed: string;
    faults: Record<"INSUFFICIENT_FUNDS" | "TRANSACTION_EXPIRED" | "STALE_STATE" | "FORBIDDEN" | "SUBMISSION_UNKNOWN", string>;
  };
  actors: Record<"mock_developer" | "mock_buyer_a" | "mock_buyer_b", { name: string; short: string; hint: string }>;
  home: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    signIn: string;
    signing: string;
    helper: string;
    howTitle: string;
    steps: { title: string; body: string }[];
    faqTitle: string;
    faqs: { q: string; a: string }[];
  };
  wallet: { choose: string; none: string; install: string; enterDemo: string; network: string; demoChoose: string };
  account: {
    title: string;
    lede: string;
    identity: string;
    network: string;
    walletNetwork: string;
    mainnet: string;
    testnet: string;
    ada: string;
    tusdNote: string;
    positions: string;
    logout: string;
  };
  positions: {
    eyebrow: string;
    title: string;
    capital: string;
    emptyTitle: string;
    emptyBody: string;
    view: string;
    contributed: string;
    nextDue: string;
    noneDue: string;
  };
  pills: { building: string; offPlan: string; current: string; transfer: string; paidOff: string; overdue: string; verified: string };
  specs: { place: string; rooms: string; floor: string; delivery: string; installments: string };
  detail: {
    back: string;
    contract: string;
    plans: string;
    contact: string;
    paidLine: string;
    location: string;
    seeMap: string;
    mapNote: string;
    recent: string;
    downPayment: string;
    installmentN: string;
    receipt: string;
    receiptTitle: string;
    receiptDemo: string;
    explorer: string;
    requestTransfer: string;
    pay: string;
    quoteTitle: string;
    quoteLine: string;
    recipient: string;
    before: string;
    after: string;
    prepare: string;
    preparing: string;
    planTitle: string;
    planCaption: string;
    contactTitle: string;
    contactBody: string;
    copyAddress: string;
    copied: string;
    contractTitle: string;
    document: string;
    agreement: string;
    openDocument: string;
    hashNote: string;
    close: string;
  };
  transfers: {
    developerEyebrow: string;
    developerTitle: string;
    buyerEyebrow: string;
    buyerTitle: string;
    lede: string;
    notice: string;
    feeNote: string;
    yourFee: string;
    fee: string;
    seller: string;
    buyer: string;
    reject: string;
    approve: string;
    open: string;
    emptyTitle: string;
    emptyBody: string;
    upToDate: string;
  };
  transfer: {
    approved: string;
    title: string;
    deliver: string;
    pay: string;
    commission: string;
    autoFee: string;
    signs: string;
    close: string;
    accept: string;
    approve: string;
    reject: string;
    cancel: string;
    prepare: string;
    preparing: string;
    link: string;
    linkHint: string;
    debt: string;
    paid: string;
    price: string;
    net: string;
    buyerPays: string;
    continues: string;
    due: string;
    amount: string;
    original: string;
    viewDoc: string;
    viewPosition: string;
    noPosition: string;
    signClose: string;
  };
  offers: {
    title: string;
    lede: string;
    create: string;
    emptyTitle: string;
    emptyBody: string;
    issued: string;
    designated: string;
    open: string;
    down: string;
  };
  offer: {
    lede: string;
    link: string;
    linkHint: string;
    contract: string;
    price: string;
    down: string;
    fee: string;
    developer: string;
    buyer: string;
    agreement: string;
    document: string;
    hashNote: string;
    installments: string;
    due: string;
    amount: string;
    accept: string;
    preparing: string;
    cancel: string;
    viewPosition: string;
    created: string;
  };
  offerForm: {
    title: string;
    lede: string;
    reference: string;
    buyer: string;
    asset: string;
    total: string;
    down: string;
    count: string;
    firstDue: string;
    fee: string;
    feeSet: string;
    feeHint: string;
    schedule: string;
    installment: string;
    due: string;
    amount: string;
    document: string;
    file: string;
    fileHint: string;
    submit: string;
    creating: string;
  };
  schedule: Record<ScheduleErrorCode, string>;
  transferForm: {
    title: string;
    lede: string;
    debt: string;
    paidCount: string;
    revision: string;
    buyer: string;
    price: string;
    invalidPrice: string;
    quote: string;
    quoting: string;
    fee: string;
    net: string;
    buyerPays: string;
    debtContinues: string;
    remaining: string;
    feeNote: string;
    create: string;
    creating: string;
    link: string;
    open: string;
  };
  signing: {
    title: string;
    expires: string;
    confirmedTitle: string;
    confirmed: string;
    submittedTitle: string;
    submitted: string;
    unknownTitle: string;
    unknown: string;
    readyTitle: string;
    ready: string;
    costs: string;
    networkFee: string;
    reserved: string;
    collateral: string;
    collateralNote: string;
    payer: string;
    signatures: string;
    signed: string;
    pending: string;
    sign: string;
    signing: string;
    already: string;
    cannot: string;
    reference: string;
    down: string;
    outstanding: string;
    installment: string;
    amount: string;
    recipient: string;
    before: string;
    after: string;
    price: string;
    fee: string;
    net: string;
    buyerPays: string;
    debt: string;
    seller: string;
    newBuyer: string;
    developer: string;
  };
  common: { loading: string; preparing: string; copy: string; copied: string; close: string };
  errors: ErrorCopy;
  network: { blockedMainnet: string; blockedOther: string; preview: string };
  notFound: { title: string; lede: string };
  legal: string;
  legalDemo: string;
  status: StatusCopy;
};

const statusEs: StatusCopy = {
  offer: { OPEN: "Abierta", ACTIVATING: "En activación", ACTIVE: "Activa", CANCELLED: "Cancelada" },
  position: { ACTIVE: "Activa", PAID_OFF: "Saldada" },
  installment: { PAID: "Pagada", PENDING: "Pendiente", OVERDUE: "Vencida" },
  transfer: {
    AWAITING_BUYER: "Esperando comprador",
    AWAITING_DEVELOPER: "Pendiente de aprobación",
    READY_TO_SIGN: "Aprobada",
    SIGNING: "En firma",
    SUBMISSION_UNKNOWN: "Envío incierto",
    SUBMITTED: "Enviada",
    COMPLETED: "Completada",
    REJECTED: "Rechazada",
    CANCELLED: "Cancelada",
    STALE: "Desactualizada",
  },
  transaction: {
    AWAITING_SIGNATURES: "Esperando firmas",
    READY: "Firmas completas",
    SUBMISSION_UNKNOWN: "Envío incierto",
    SUBMITTED: "Enviada",
    CONFIRMED: "Confirmada",
    FAILED: "Fallida",
    EXPIRED: "Expirada",
    STALE: "Desactualizada",
    CANCELLED: "Cancelada",
  },
  role: { DEVELOPER: "Desarrolladora", BUYER: "Nuevo comprador", SELLER: "Vendedor" },
};

const errorsEs: ErrorCopy = {
  UNAUTHENTICATED: { title: "Ingreso requerido", message: "Volvé a ingresar con tu firma digital." },
  FORBIDDEN: { title: "Sin acceso", message: "Esta cuenta no participa en este contrato." },
  NOT_FOUND: { title: "No encontrado", message: "No encontramos esa oferta, departamento o cesión." },
  INVALID_INPUT: { title: "Revisá los datos", message: "Hay un dato para corregir antes de seguir." },
  WRONG_NETWORK: { title: "Red incorrecta", message: "Cambiá a la red de prueba para continuar." },
  WALLET_REJECTED: { title: "Firma rechazada", message: "La firma se canceló. La operación sigue vigente." },
  INSUFFICIENT_FUNDS: { title: "Saldo insuficiente", message: "No alcanza el saldo para esta operación." },
  INSUFFICIENT_COLLATERAL: { title: "Garantía insuficiente", message: "Falta la garantía de red que pide esta operación." },
  ACCOUNT_CHANGED: { title: "La cuenta cambió", message: "La cuenta de la firma cambió. Volvé a ingresar." },
  CONFLICT: { title: "No se puede continuar", message: "Hay otra operación en curso sobre este contrato." },
  STALE_STATE: { title: "Datos desactualizados", message: "El contrato cambió. Volvé a consultar antes de firmar." },
  TRANSACTION_EXPIRED: { title: "La operación expiró", message: "El plazo de esta operación venció. Podés prepararla de nuevo." },
  TRANSACTION_FAILED: { title: "La operación falló", message: "No se confirmó. Podés empezar de nuevo si el contrato lo permite." },
  UNAVAILABLE: { title: "Servicio no disponible", message: "El servicio de contratos todavía no está conectado. Podés recorrer el modo demo." },
  UNKNOWN: { title: "No se pudo completar", message: "Ocurrió un error inesperado." },
};

export const es: Messages = {
  langLabel: "Idioma",
  brand: "Cedo mi pozo",
  nav: { offers: "Ofertas", positions: "Departamentos", transfers: "Cesiones", account: "Cuenta" },
  demo: {
    banner: "Modo demo / datos simulados",
    roleLabel: "Identidad de demostración",
    scenarios: "Escenarios de prueba",
    clear: "Quitar escenario",
    next: "Próxima operación: {code}",
    reject: "Rechazar la próxima firma",
    rejectArmed: "La próxima firma se rechaza.",
    reset: "Restablecer datos demo",
    exit: "Salir del modo demo",
    switchFailed: "No se pudo cambiar la identidad demo.",
    faults: {
      INSUFFICIENT_FUNDS: "Saldo insuficiente",
      TRANSACTION_EXPIRED: "Sesión expirada",
      STALE_STATE: "Estado desactualizado",
      FORBIDDEN: "Acceso prohibido",
      SUBMISSION_UNKNOWN: "Envío incierto",
    },
  },
  actors: {
    mock_developer: { name: "Desarrolladora", short: "Desarrolladora", hint: "Emite la oferta de ejemplo y aprueba cesiones" },
    mock_buyer_a: { name: "Comprador A", short: "Comp. A", hint: "Titular de Palermo Residence · 4B" },
    mock_buyer_b: { name: "Comprador B", short: "Comp. B", hint: "Puede recibir la cesión de ejemplo" },
  },
  home: {
    eyebrow: "Respaldo inmobiliario y pagos verificados",
    headline: "Comprá en pozo, pagá tus cuotas y cedé tu boleto sin burocracia",
    subtitle: "El departamento sigue en obra. Tus pagos quedan registrados y la cesión del boleto pide la aprobación de la desarrolladora.",
    signIn: "Ingresar con firma digital",
    signing: "Firmando ingreso…",
    helper: "Cualquier persona puede emitir un contrato. Lo que podés hacer lo define cada departamento.",
    howTitle: "Cómo funciona",
    steps: [
      { title: "Ingresá con tu firma", body: "La firma demuestra que la cuenta es tuya. No pedimos la semilla ni guardamos claves." },
      { title: "Pagá las cuotas del departamento", body: "Cada pago queda asociado al boleto y el saldo se actualiza solo cuando la operación se confirma." },
      { title: "Cedé el boleto con aprobación", body: "Elegís al nuevo comprador. La desarrolladora aprueba y las tres partes confirman. Las cuotas que faltan siguen igual." },
    ],
    faqTitle: "Preguntas frecuentes",
    faqs: [
      { q: "¿Qué respalda el departamento?", a: "Un contrato con la desarrolladora y los pagos confirmados de esa posición. No reemplaza la escritura ni acredita el dominio registral del inmueble." },
      { q: "¿La desarrolladora aprueba cada cesión?", a: "Sí. Ninguna cesión se cierra sin su aprobación. Después, las tres partes confirman la misma operación." },
      { q: "¿Puedo vender antes de la entrega?", a: "Sí. Podés ceder el boleto mientras la obra sigue. Quien compra continúa con las cuotas que faltan." },
    ],
  },
  wallet: {
    choose: "Elegí con qué aplicación firmar el ingreso.",
    none: "No encontramos una aplicación de firma en este navegador.",
    install: "Instalá Lace, Eternl, Nami o Vespr, dejala en la red de prueba y volvé a esta página. Si preferís mirar el recorrido con datos de ejemplo, entrá al modo demo.",
    enterDemo: "Entrar al modo demo",
    network: "La firma prueba que controlás la cuenta. No pedimos la semilla. La red de trabajo es la de prueba.",
    demoChoose: "Elegí una identidad de demostración para firmar el ingreso.",
  },
  account: {
    title: "Tu cuenta",
    lede: "La firma ya ingresó. Los permisos salen de cada contrato.",
    identity: "Identidad",
    network: "Red prevista",
    walletNetwork: "Red de la firma",
    mainnet: "Principal",
    testnet: "Prueba",
    ada: "ADA en la cuenta",
    tusdNote: "No es USD.",
    positions: "Ir a mis departamentos",
    logout: "Cerrar sesión",
  },
  positions: {
    eyebrow: "Comprador · {who}",
    title: "Mis departamentos",
    capital: "Capital aportado: {amount}",
    emptyTitle: "Todavía no tenés departamentos",
    emptyBody: "Cuando se confirme un boleto a tu nombre, el departamento aparece acá.",
    view: "Ver cuotas y detalle",
    contributed: "Capital aportado",
    nextDue: "Próximo vencimiento",
    noneDue: "—",
  },
  pills: {
    building: "En construcción",
    offPlan: "En pozo",
    current: "Al día",
    transfer: "Cesión en curso",
    paidOff: "Saldado",
    overdue: "Cuota vencida",
    verified: "Desarrolladora verificada",
  },
  specs: {
    place: "{neighborhood}, {city}",
    rooms: "{count} amb",
    floor: "{floor}° piso",
    delivery: "Entrega {when}",
    installments: "{paid} de {total} cuotas",
  },
  detail: {
    back: "← Mis departamentos",
    contract: "Ver contrato",
    plans: "Ver planos",
    contact: "Contacto",
    paidLine: "Pagado: {paid} · Restante: {remaining}",
    location: "Ubicación",
    seeMap: "Ver en Google Maps",
    mapNote: "Vista ilustrativa del barrio. La dirección de la obra se pacta en el contrato.",
    recent: "Últimas cuotas",
    downPayment: "Anticipo",
    installmentN: "Cuota {n}",
    receipt: "Comprobante",
    receiptTitle: "Comprobante inmutable",
    receiptDemo: "Código de demostración. No es un envío de la red.",
    explorer: "Ver en el explorador de la red de prueba",
    requestTransfer: "Solicitar cesión del boleto",
    pay: "Pagar cuota #{n} ({amount})",
    quoteTitle: "Esta cuota",
    quoteLine: "Cuota {n} · {amount}. La deuda pasa de {before} a {after}.",
    recipient: "Destinatario",
    before: "Deuda antes",
    after: "Deuda después",
    prepare: "Confirmar y preparar el pago",
    preparing: "Preparando…",
    planTitle: "Planta ilustrativa",
    planCaption: "Es un esquema de lectura. El plano que vale es el del contrato.",
    contactTitle: "Contacto",
    contactBody: "Las partes se conocen fuera de esta pantalla. Esta es la desarrolladora del contrato.",
    copyAddress: "Copiar identidad",
    copied: "Copiado",
    contractTitle: "Contrato",
    document: "Documento",
    agreement: "Huella del acuerdo",
    openDocument: "Abrir documento",
    hashNote: "La huella verifica los bytes del acuerdo. No acredita exigibilidad legal ni la propiedad del inmueble.",
    close: "Cerrar",
  },
  transfers: {
    developerEyebrow: "Desarrolladora",
    developerTitle: "Aprobación de cesiones",
    buyerEyebrow: "Cesiones",
    buyerTitle: "Mis cesiones",
    lede: "La aprobación administrativa no reemplaza la firma final.",
    notice: "Ninguna cesión ocurre sin tu aprobación",
    feeNote: "Tu comisión se descuenta sola del precio cuando la cesión se confirma.",
    yourFee: "Tu comisión",
    fee: "Comisión",
    seller: "Vendedor actual",
    buyer: "Nuevo comprador",
    reject: "Rechazar",
    approve: "✓ Aprobar cesión",
    open: "Ver detalle",
    emptyTitle: "No hay cesiones",
    emptyBody: "Cuando un titular cree una solicitud y te incluya, vas a verla acá.",
    upToDate: "Al día",
  },
  transfer: {
    approved: "Aprobado por la desarrolladora",
    title: "Detalle y cierre de cesión",
    deliver: "1. Qué entrega el vendedor",
    pay: "2. Qué paga el nuevo comprador",
    commission: "3. Comisión automática de la desarrolladora",
    autoFee: "Se descuenta del precio del vendedor. La cotización del sistema es la que vale.",
    signs: "Estado de las 3 firmas",
    close: "Confirmar y cerrar cesión ({amount})",
    accept: "Aceptar cesión",
    approve: "✓ Aprobar cesión",
    reject: "Rechazar",
    cancel: "Cancelar solicitud",
    prepare: "Preparando…",
    preparing: "Preparando…",
    link: "Enlace privado",
    linkHint: "Compartilo solo con quien participa. El enlace no autoriza a otra persona.",
    debt: "Deuda que se mantiene",
    paid: "Capital ya abonado",
    price: "Precio de la cesión",
    net: "Neto del vendedor",
    buyerPays: "Pago del nuevo comprador",
    continues: "Cuotas que continúan",
    due: "Vencimiento",
    amount: "Importe",
    original: "Acuerdo original",
    viewDoc: "Ver documento",
    viewPosition: "Ver departamento",
    noPosition: "El estado actual del departamento no está disponible para esta cuenta. La solicitud histórica sigue visible.",
    signClose: "Confirmar y cerrar cesión ({amount})",
  },
  offers: {
    title: "Ofertas",
    lede: "Contratos privados que emitiste o que te designaron. Crear una oferta no mueve fondos.",
    create: "Nueva oferta",
    emptyTitle: "Todavía no hay ofertas",
    emptyBody: "Cuando emitas un contrato, o te designen como comprador, va a aparecer acá.",
    issued: "La emitiste",
    designated: "Te designaron como comprador",
    open: "Abrir",
    down: "Anticipo {amount}",
  },
  offer: {
    lede: "Revisá el documento y los términos antes de firmar. La oferta no se edita.",
    link: "Enlace privado",
    linkHint: "Compartilo con el comprador designado. El enlace no le da acceso a otra persona.",
    contract: "Contrato",
    price: "Precio",
    down: "Anticipo",
    fee: "Comisión de cesión",
    developer: "Desarrolladora",
    buyer: "Comprador",
    agreement: "Huella del acuerdo",
    document: "Documento",
    hashNote: "La huella verifica los bytes del acuerdo. No acredita exigibilidad legal ni la propiedad del inmueble.",
    installments: "Cuotas",
    due: "Vencimiento",
    amount: "Importe",
    accept: "Aceptar y preparar activación",
    preparing: "Preparando…",
    cancel: "Cancelar oferta",
    viewPosition: "Ver departamento",
    created: "Creada {when}",
  },
  offerForm: {
    title: "Nuevo contrato",
    lede: "El contrato queda fijo al crearlo. Si cambia un término, cancelá esta oferta y emití otra.",
    reference: "Referencia del inmueble",
    buyer: "Identidad del comprador",
    asset: "Activo",
    total: "Precio total ({symbol})",
    down: "Anticipo",
    count: "Cantidad de cuotas",
    firstDue: "Primera cuota",
    fee: "Comisión de cesión (%)",
    feeSet: "Queda pactada en {fee}.",
    feeHint: "Se descuenta de quien cede y la cotización del sistema manda.",
    schedule: "Cuotas",
    installment: "Cuota",
    due: "Vencimiento",
    amount: "Importe",
    document: "Documento",
    file: "Contrato",
    fileHint: "El archivo queda inmutable. El enlace privado no autoriza a un tercero a verlo.",
    submit: "Crear oferta",
    creating: "Creando…",
  },
  schedule: {
    invalid_money: "Precio y anticipo tienen que ser importes válidos.",
    need_installment: "Hace falta al menos una cuota.",
    invalid_date: "La primera cuota necesita una fecha válida.",
    price_positive: "El precio tiene que ser positivo.",
    down_too_high: "El anticipo no puede superar el precio.",
    remainder_positive: "El saldo a cuotas tiene que ser positivo.",
    installment_too_small: "Hay demasiadas cuotas para el saldo. Cada cuota tiene que ser positiva.",
  },
  transferForm: {
    title: "Ceder el boleto",
    lede: "{unit}. El precio de la cesión no reduce la deuda con la desarrolladora.",
    debt: "Deuda que se transfiere",
    paidCount: "Cuotas pagas",
    revision: "Revisión",
    buyer: "Identidad del nuevo comprador",
    price: "Precio de cesión ({symbol})",
    invalidPrice: "El precio no es válido para este activo.",
    quote: "Cotizar",
    quoting: "Cotizando…",
    fee: "Comisión de la desarrolladora",
    net: "Neto de quien cede",
    buyerPays: "Pago del nuevo comprador",
    debtContinues: "Deuda que continúa",
    remaining: "Cuotas restantes",
    feeNote: "La comisión de red se muestra aparte, cuando se prepara la operación.",
    create: "Crear solicitud",
    creating: "Creando…",
    link: "Enlace privado",
    open: "Abrir la solicitud",
  },
  signing: {
    title: "Confirmación",
    expires: "Vence {when}",
    confirmedTitle: "Confirmada",
    confirmed: "El resultado ya está reflejado. No se muestra como exitosa antes de esta confirmación.",
    submittedTitle: "Enviada, todavía sin confirmar",
    submitted: "La red recibió la operación. El saldo y la titularidad se actualizan solo cuando quede confirmada.",
    unknownTitle: "Envío incierto",
    unknown: "No reintentamos esta operación. Seguimos consultando el resultado.",
    readyTitle: "Firmas completas",
    ready: "Falta el envío. Todavía no está confirmada.",
    costs: "Costes de red",
    networkFee: "Comisión de red",
    reserved: "ADA adicional reservado",
    collateral: "Garantía de red",
    collateralNote: "No es una comisión.",
    payer: "Quien aporta los fondos",
    signatures: "Firmas",
    signed: "Firmada",
    pending: "Pendiente",
    sign: "Confirmar con firma digital",
    signing: "Firmando…",
    already: "Tu firma ya está registrada. La operación sigue su curso.",
    cannot: "Esta cuenta no tiene una firma pendiente en esta operación.",
    reference: "Referencia de envío",
    down: "Anticipo",
    outstanding: "Saldo después del anticipo",
    installment: "Cuota",
    amount: "Importe",
    recipient: "Destinatario",
    before: "Deuda antes",
    after: "Deuda después",
    price: "Precio de cesión",
    fee: "Comisión de la desarrolladora",
    net: "Neto de quien cede",
    buyerPays: "Pago del comprador",
    debt: "Deuda que se mantiene",
    seller: "Vendedor",
    newBuyer: "Nuevo comprador",
    developer: "Desarrolladora",
  },
  common: { loading: "Cargando", preparing: "Preparando la sesión", copy: "Copiar enlace", copied: "Copiado", close: "Cerrar" },
  errors: errorsEs,
  network: {
    blockedMainnet: "Esta aplicación no usa la red principal.",
    blockedOther: "La red configurada tiene que ser la de prueba (ahora es {network}).",
    preview: "La configuración local dice preview. El producto apunta a la red de prueba Preprod.",
  },
  notFound: { title: "No encontramos esa página", lede: "El enlace no corresponde a una oferta, departamento o cesión." },
  legal: "El identificador de la posición no acredita la propiedad registral del inmueble. La cesión jurídica depende de los acuerdos entre las partes.",
  legalDemo: " Los importes de esta vista son tUSD de prueba, no dólares.",
  status: statusEs,
};

const statusEn: StatusCopy = {
  offer: { OPEN: "Open", ACTIVATING: "Activating", ACTIVE: "Active", CANCELLED: "Cancelled" },
  position: { ACTIVE: "Active", PAID_OFF: "Paid off" },
  installment: { PAID: "Paid", PENDING: "Pending", OVERDUE: "Overdue" },
  transfer: {
    AWAITING_BUYER: "Waiting for buyer",
    AWAITING_DEVELOPER: "Waiting for approval",
    READY_TO_SIGN: "Approved",
    SIGNING: "Signing",
    SUBMISSION_UNKNOWN: "Sending unclear",
    SUBMITTED: "Sent",
    COMPLETED: "Completed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    STALE: "Out of date",
  },
  transaction: {
    AWAITING_SIGNATURES: "Waiting for signatures",
    READY: "Signatures complete",
    SUBMISSION_UNKNOWN: "Sending unclear",
    SUBMITTED: "Sent",
    CONFIRMED: "Confirmed",
    FAILED: "Failed",
    EXPIRED: "Expired",
    STALE: "Out of date",
    CANCELLED: "Cancelled",
  },
  role: { DEVELOPER: "Developer", BUYER: "New buyer", SELLER: "Seller" },
};

const errorsEn: ErrorCopy = {
  UNAUTHENTICATED: { title: "Sign-in required", message: "Sign in again with your digital signature." },
  FORBIDDEN: { title: "No access", message: "This account is not part of this contract." },
  NOT_FOUND: { title: "Not found", message: "We could not find that offer, apartment, or transfer." },
  INVALID_INPUT: { title: "Check the details", message: "Something needs to be corrected before continuing." },
  WRONG_NETWORK: { title: "Wrong network", message: "Switch to the test network to continue." },
  WALLET_REJECTED: { title: "Signature declined", message: "The signature was cancelled. The operation is still open." },
  INSUFFICIENT_FUNDS: { title: "Not enough balance", message: "The balance does not cover this operation." },
  INSUFFICIENT_COLLATERAL: { title: "Not enough guarantee", message: "The network guarantee for this operation is missing." },
  ACCOUNT_CHANGED: { title: "Account changed", message: "The signing account changed. Sign in again." },
  CONFLICT: { title: "Cannot continue", message: "Another operation is already in progress on this contract." },
  STALE_STATE: { title: "Out of date", message: "The contract changed. Review it again before signing." },
  TRANSACTION_EXPIRED: { title: "Operation expired", message: "This operation timed out. You can prepare it again." },
  TRANSACTION_FAILED: { title: "Operation failed", message: "It was not confirmed. You can start again if the contract allows it." },
  UNAVAILABLE: { title: "Service unavailable", message: "The contract service is not connected yet. You can walk through demo mode." },
  UNKNOWN: { title: "Could not finish", message: "Something unexpected happened." },
};

export const en: Messages = {
  langLabel: "Language",
  brand: "Cedo mi pozo",
  nav: { offers: "Offers", positions: "Apartments", transfers: "Transfers", account: "Account" },
  demo: {
    banner: "Demo mode / simulated data",
    roleLabel: "Demo identity",
    scenarios: "Test scenarios",
    clear: "Clear scenario",
    next: "Next operation: {code}",
    reject: "Decline the next signature",
    rejectArmed: "The next signature will be declined.",
    reset: "Reset demo data",
    exit: "Leave demo mode",
    switchFailed: "Could not switch the demo identity.",
    faults: {
      INSUFFICIENT_FUNDS: "Not enough balance",
      TRANSACTION_EXPIRED: "Session expired",
      STALE_STATE: "Out of date",
      FORBIDDEN: "Access denied",
      SUBMISSION_UNKNOWN: "Sending unclear",
    },
  },
  actors: {
    mock_developer: { name: "Developer", short: "Developer", hint: "Issues the sample offer and approves transfers" },
    mock_buyer_a: { name: "Buyer A", short: "Buyer A", hint: "Holds Palermo Residence · 4B" },
    mock_buyer_b: { name: "Buyer B", short: "Buyer B", hint: "Can receive the sample transfer" },
  },
  home: {
    eyebrow: "Real-estate backing and verified payments",
    headline: "Buy off-plan, pay your installments, and transfer your contract without the paperwork",
    subtitle: "The apartment is still under construction. Your payments stay on record, and transferring the contract needs the developer’s approval.",
    signIn: "Sign in with digital signature",
    signing: "Signing in…",
    helper: "Anyone can issue a contract. What you can do depends on each apartment.",
    howTitle: "How it works",
    steps: [
      { title: "Sign in with your signature", body: "The signature shows the account is yours. We never ask for a seed phrase or store keys." },
      { title: "Pay the apartment installments", body: "Each payment stays attached to the contract, and the balance updates only after it is confirmed." },
      { title: "Transfer the contract with approval", body: "You choose the new buyer. The developer approves, and all three parties confirm. The remaining installments stay the same." },
    ],
    faqTitle: "Common questions",
    faqs: [
      { q: "What backs the apartment?", a: "A contract with the developer and the confirmed payments on that position. It does not replace the deed or prove registered ownership of the property." },
      { q: "Does the developer approve every transfer?", a: "Yes. No transfer closes without their approval. After that, all three parties confirm the same operation." },
      { q: "Can I sell before delivery?", a: "Yes. You can transfer the contract while construction continues. The new holder takes the remaining installments." },
    ],
  },
  wallet: {
    choose: "Choose which app will sign you in.",
    none: "We could not find a signature app in this browser.",
    install: "Install Lace, Eternl, Nami, or Vespr, set it to the test network, and come back. If you only want to walk through the product, enter demo mode.",
    enterDemo: "Enter demo mode",
    network: "The signature proves you control the account. We never ask for a seed phrase. This product uses the test network.",
    demoChoose: "Choose a demo identity to sign in.",
  },
  account: {
    title: "Your account",
    lede: "You are signed in. What you can do comes from each contract.",
    identity: "Identity",
    network: "Expected network",
    walletNetwork: "Signature network",
    mainnet: "Main",
    testnet: "Test",
    ada: "ADA in the account",
    tusdNote: "This is not USD.",
    positions: "Go to my apartments",
    logout: "Sign out",
  },
  positions: {
    eyebrow: "Buyer · {who}",
    title: "My apartments",
    capital: "Capital contributed: {amount}",
    emptyTitle: "You do not have apartments yet",
    emptyBody: "When a contract is confirmed in your name, the apartment shows up here.",
    view: "View installments and details",
    contributed: "Capital contributed",
    nextDue: "Next due date",
    noneDue: "—",
  },
  pills: {
    building: "Under construction",
    offPlan: "Off-plan",
    current: "Up to date",
    transfer: "Transfer in progress",
    paidOff: "Paid off",
    overdue: "Installment overdue",
    verified: "Verified developer",
  },
  specs: {
    place: "{neighborhood}, {city}",
    rooms: "{count} rooms",
    floor: "Floor {floor}",
    delivery: "Delivery {when}",
    installments: "{paid} of {total} installments",
  },
  detail: {
    back: "← My apartments",
    contract: "View contract",
    plans: "Floor plan",
    contact: "Contact",
    paidLine: "Paid: {paid} · Remaining: {remaining}",
    location: "Location",
    seeMap: "View on Google Maps",
    mapNote: "Illustrated neighborhood view. The construction address lives in the contract.",
    recent: "Latest installments",
    downPayment: "Down payment",
    installmentN: "Installment {n}",
    receipt: "Receipt",
    receiptTitle: "Verified receipt",
    receiptDemo: "Demo code. This was not sent on the network.",
    explorer: "View on the test-network explorer",
    requestTransfer: "Request a contract transfer",
    pay: "Pay installment #{n} ({amount})",
    quoteTitle: "This installment",
    quoteLine: "Installment {n} · {amount}. The balance goes from {before} to {after}.",
    recipient: "Recipient",
    before: "Balance before",
    after: "Balance after",
    prepare: "Confirm and prepare payment",
    preparing: "Preparing…",
    planTitle: "Illustrated floor plan",
    planCaption: "This is a reading sketch. The plan that counts is the one in the contract.",
    contactTitle: "Contact",
    contactBody: "People know each other outside this screen. This is the developer on the contract.",
    copyAddress: "Copy identity",
    copied: "Copied",
    contractTitle: "Contract",
    document: "Document",
    agreement: "Agreement fingerprint",
    openDocument: "Open document",
    hashNote: "The fingerprint checks the agreement bytes. It does not prove legal enforceability or property ownership.",
    close: "Close",
  },
  transfers: {
    developerEyebrow: "Developer",
    developerTitle: "Transfer approvals",
    buyerEyebrow: "Transfers",
    buyerTitle: "My transfers",
    lede: "An administrative approval does not replace the final signature.",
    notice: "No transfer happens without your approval",
    feeNote: "Your fee comes out of the price automatically once the transfer is confirmed.",
    yourFee: "Your fee",
    fee: "Fee",
    seller: "Current seller",
    buyer: "New buyer",
    reject: "Reject",
    approve: "✓ Approve transfer",
    open: "View details",
    emptyTitle: "No transfers",
    emptyBody: "When a holder creates a request that includes you, it shows up here.",
    upToDate: "Up to date",
  },
  transfer: {
    approved: "Approved by the developer",
    title: "Transfer details and closing",
    deliver: "1. What the seller hands over",
    pay: "2. What the new buyer pays",
    commission: "3. Automatic developer fee",
    autoFee: "It comes out of the seller’s price. The system quote is the one that counts.",
    signs: "Status of the 3 signatures",
    close: "Confirm and close transfer ({amount})",
    accept: "Accept transfer",
    approve: "✓ Approve transfer",
    reject: "Reject",
    cancel: "Cancel request",
    prepare: "Preparing…",
    preparing: "Preparing…",
    link: "Private link",
    linkHint: "Share it only with the people involved. The link does not authorize anyone else.",
    debt: "Debt that stays",
    paid: "Capital already paid",
    price: "Transfer price",
    net: "Seller’s net",
    buyerPays: "New buyer’s payment",
    continues: "Installments that continue",
    due: "Due date",
    amount: "Amount",
    original: "Original agreement",
    viewDoc: "View document",
    viewPosition: "View apartment",
    noPosition: "The current apartment is not available to this account. The historical request is still visible.",
    signClose: "Confirm and close transfer ({amount})",
  },
  offers: {
    title: "Offers",
    lede: "Private contracts you issued or were named on. Creating an offer does not move funds.",
    create: "New offer",
    emptyTitle: "No offers yet",
    emptyBody: "When you issue a contract, or you are named as the buyer, it shows up here.",
    issued: "You issued it",
    designated: "You were named as the buyer",
    open: "Open",
    down: "Down payment {amount}",
  },
  offer: {
    lede: "Review the document and the terms before signing. The offer cannot be edited.",
    link: "Private link",
    linkHint: "Share it with the named buyer. The link does not give access to anyone else.",
    contract: "Contract",
    price: "Price",
    down: "Down payment",
    fee: "Transfer fee",
    developer: "Developer",
    buyer: "Buyer",
    agreement: "Agreement fingerprint",
    document: "Document",
    hashNote: "The fingerprint checks the agreement bytes. It does not prove legal enforceability or property ownership.",
    installments: "Installments",
    due: "Due date",
    amount: "Amount",
    accept: "Accept and prepare activation",
    preparing: "Preparing…",
    cancel: "Cancel offer",
    viewPosition: "View apartment",
    created: "Created {when}",
  },
  offerForm: {
    title: "New contract",
    lede: "The contract is fixed once you create it. If a term changes, cancel this offer and issue another.",
    reference: "Property reference",
    buyer: "Buyer identity",
    asset: "Asset",
    total: "Total price ({symbol})",
    down: "Down payment",
    count: "Number of installments",
    firstDue: "First installment",
    fee: "Transfer fee (%)",
    feeSet: "Agreed at {fee}.",
    feeHint: "It is deducted from the seller, and the system quote is the one that counts.",
    schedule: "Installments",
    installment: "Installment",
    due: "Due date",
    amount: "Amount",
    document: "Document",
    file: "Contract",
    fileHint: "The file stays unchanged. The private link does not let a third party read it.",
    submit: "Create offer",
    creating: "Creating…",
  },
  schedule: {
    invalid_money: "Price and down payment need to be valid amounts.",
    need_installment: "At least one installment is required.",
    invalid_date: "The first installment needs a valid date.",
    price_positive: "The price has to be greater than zero.",
    down_too_high: "The down payment cannot be higher than the price.",
    remainder_positive: "The amount left for installments has to be greater than zero.",
    installment_too_small: "There are too many installments for the balance. Each one has to be greater than zero.",
  },
  transferForm: {
    title: "Transfer the contract",
    lede: "{unit}. The transfer price does not reduce the debt owed to the developer.",
    debt: "Debt being transferred",
    paidCount: "Installments paid",
    revision: "Revision",
    buyer: "New buyer identity",
    price: "Transfer price ({symbol})",
    invalidPrice: "That price is not valid for this asset.",
    quote: "Get quote",
    quoting: "Quoting…",
    fee: "Developer fee",
    net: "Seller’s net",
    buyerPays: "New buyer’s payment",
    debtContinues: "Debt that continues",
    remaining: "Remaining installments",
    feeNote: "The network fee is shown separately, when the operation is prepared.",
    create: "Create request",
    creating: "Creating…",
    link: "Private link",
    open: "Open the request",
  },
  signing: {
    title: "Confirmation",
    expires: "Expires {when}",
    confirmedTitle: "Confirmed",
    confirmed: "The result is already reflected. It is not shown as successful before this confirmation.",
    submittedTitle: "Sent, not confirmed yet",
    submitted: "The network received the operation. The balance and the holder update only after confirmation.",
    unknownTitle: "Sending unclear",
    unknown: "We do not retry this operation. We keep checking the result.",
    readyTitle: "Signatures complete",
    ready: "It still needs to be sent. It is not confirmed yet.",
    costs: "Network costs",
    networkFee: "Network fee",
    reserved: "Extra ADA set aside",
    collateral: "Network guarantee",
    collateralNote: "This is not a fee.",
    payer: "Who provides the funds",
    signatures: "Signatures",
    signed: "Signed",
    pending: "Pending",
    sign: "Confirm with digital signature",
    signing: "Signing…",
    already: "Your signature is already in. The operation continues.",
    cannot: "This account does not have a pending signature on this operation.",
    reference: "Sending reference",
    down: "Down payment",
    outstanding: "Balance after the down payment",
    installment: "Installment",
    amount: "Amount",
    recipient: "Recipient",
    before: "Balance before",
    after: "Balance after",
    price: "Transfer price",
    fee: "Developer fee",
    net: "Seller’s net",
    buyerPays: "Buyer’s payment",
    debt: "Debt that stays",
    seller: "Seller",
    newBuyer: "New buyer",
    developer: "Developer",
  },
  common: { loading: "Loading", preparing: "Preparing the session", copy: "Copy link", copied: "Copied", close: "Close" },
  errors: errorsEn,
  network: {
    blockedMainnet: "This application does not use the main network.",
    blockedOther: "The configured network has to be the test network (it is {network}).",
    preview: "The local setting says preview. The product targets the Preprod test network.",
  },
  notFound: { title: "We could not find that page", lede: "The link does not match an offer, apartment, or transfer." },
  legal: "The position identifier does not prove registered ownership of the property. A legal transfer depends on the agreements between the parties.",
  legalDemo: " Amounts on this screen are test tUSD, not dollars.",
  status: statusEn,
};

const statusPt: StatusCopy = {
  offer: { OPEN: "Aberta", ACTIVATING: "Em ativação", ACTIVE: "Ativa", CANCELLED: "Cancelada" },
  position: { ACTIVE: "Ativa", PAID_OFF: "Quitada" },
  installment: { PAID: "Paga", PENDING: "Pendente", OVERDUE: "Vencida" },
  transfer: {
    AWAITING_BUYER: "Aguardando comprador",
    AWAITING_DEVELOPER: "Aguardando aprovação",
    READY_TO_SIGN: "Aprovada",
    SIGNING: "Em assinatura",
    SUBMISSION_UNKNOWN: "Envio incerto",
    SUBMITTED: "Enviada",
    COMPLETED: "Concluída",
    REJECTED: "Recusada",
    CANCELLED: "Cancelada",
    STALE: "Desatualizada",
  },
  transaction: {
    AWAITING_SIGNATURES: "Aguardando assinaturas",
    READY: "Assinaturas completas",
    SUBMISSION_UNKNOWN: "Envio incerto",
    SUBMITTED: "Enviada",
    CONFIRMED: "Confirmada",
    FAILED: "Falhou",
    EXPIRED: "Expirada",
    STALE: "Desatualizada",
    CANCELLED: "Cancelada",
  },
  role: { DEVELOPER: "Incorporadora", BUYER: "Novo comprador", SELLER: "Vendedor" },
};

const errorsPt: ErrorCopy = {
  UNAUTHENTICATED: { title: "Entrada necessária", message: "Entre de novo com sua assinatura digital." },
  FORBIDDEN: { title: "Sem acesso", message: "Esta conta não participa deste contrato." },
  NOT_FOUND: { title: "Não encontrado", message: "Não encontramos essa oferta, apartamento ou cessão." },
  INVALID_INPUT: { title: "Revise os dados", message: "Há um dado para corrigir antes de continuar." },
  WRONG_NETWORK: { title: "Rede incorreta", message: "Mude para a rede de teste para continuar." },
  WALLET_REJECTED: { title: "Assinatura recusada", message: "A assinatura foi cancelada. A operação continua aberta." },
  INSUFFICIENT_FUNDS: { title: "Saldo insuficiente", message: "O saldo não cobre esta operação." },
  INSUFFICIENT_COLLATERAL: { title: "Garantia insuficiente", message: "Falta a garantia de rede que esta operação pede." },
  ACCOUNT_CHANGED: { title: "A conta mudou", message: "A conta da assinatura mudou. Entre de novo." },
  CONFLICT: { title: "Não é possível continuar", message: "Já existe outra operação em andamento neste contrato." },
  STALE_STATE: { title: "Dados desatualizados", message: "O contrato mudou. Consulte de novo antes de assinar." },
  TRANSACTION_EXPIRED: { title: "A operação expirou", message: "O prazo desta operação acabou. Você pode prepará-la de novo." },
  TRANSACTION_FAILED: { title: "A operação falhou", message: "Não foi confirmada. Você pode recomeçar se o contrato permitir." },
  UNAVAILABLE: { title: "Serviço indisponível", message: "O serviço de contratos ainda não está conectado. Você pode percorrer o modo demo." },
  UNKNOWN: { title: "Não foi possível concluir", message: "Aconteceu um erro inesperado." },
};

export const pt: Messages = {
  langLabel: "Idioma",
  brand: "Cedo mi pozo",
  nav: { offers: "Ofertas", positions: "Apartamentos", transfers: "Cessões", account: "Conta" },
  demo: {
    banner: "Modo demo / dados simulados",
    roleLabel: "Identidade de demonstração",
    scenarios: "Cenários de teste",
    clear: "Tirar cenário",
    next: "Próxima operação: {code}",
    reject: "Recusar a próxima assinatura",
    rejectArmed: "A próxima assinatura será recusada.",
    reset: "Restaurar dados demo",
    exit: "Sair do modo demo",
    switchFailed: "Não foi possível trocar a identidade demo.",
    faults: {
      INSUFFICIENT_FUNDS: "Saldo insuficiente",
      TRANSACTION_EXPIRED: "Sessão expirada",
      STALE_STATE: "Estado desatualizado",
      FORBIDDEN: "Acesso negado",
      SUBMISSION_UNKNOWN: "Envio incerto",
    },
  },
  actors: {
    mock_developer: { name: "Incorporadora", short: "Incorporadora", hint: "Emite a oferta de exemplo e aprova cessões" },
    mock_buyer_a: { name: "Comprador A", short: "Comp. A", hint: "Titular de Palermo Residence · 4B" },
    mock_buyer_b: { name: "Comprador B", short: "Comp. B", hint: "Pode receber a cessão de exemplo" },
  },
  home: {
    eyebrow: "Lastro imobiliário e pagamentos verificados",
    headline: "Compre na planta, pague as parcelas e ceda o contrato sem burocracia",
    subtitle: "O apartamento segue em obra. Seus pagamentos ficam registrados e a cessão do contrato pede a aprovação da incorporadora.",
    signIn: "Entrar com assinatura digital",
    signing: "Entrando…",
    helper: "Qualquer pessoa pode emitir um contrato. O que você pode fazer depende de cada apartamento.",
    howTitle: "Como funciona",
    steps: [
      { title: "Entre com a sua assinatura", body: "A assinatura mostra que a conta é sua. Não pedimos a frase-semente nem guardamos chaves." },
      { title: "Pague as parcelas do apartamento", body: "Cada pagamento fica ligado ao contrato e o saldo só muda quando a operação é confirmada." },
      { title: "Ceda o contrato com aprovação", body: "Você escolhe o novo comprador. A incorporadora aprova e as três partes confirmam. As parcelas que faltam continuam iguais." },
    ],
    faqTitle: "Perguntas frequentes",
    faqs: [
      { q: "O que respalda o apartamento?", a: "Um contrato com a incorporadora e os pagamentos confirmados dessa posição. Isso não substitui a escritura nem comprova a propriedade registral do imóvel." },
      { q: "A incorporadora aprova cada cessão?", a: "Sim. Nenhuma cessão se fecha sem a aprovação dela. Depois, as três partes confirmam a mesma operação." },
      { q: "Posso vender antes da entrega?", a: "Sim. Você pode ceder o contrato enquanto a obra continua. Quem compra segue com as parcelas que faltam." },
    ],
  },
  wallet: {
    choose: "Escolha com qual aplicativo assinar a entrada.",
    none: "Não encontramos um aplicativo de assinatura neste navegador.",
    install: "Instale Lace, Eternl, Nami ou Vespr, deixe na rede de teste e volte a esta página. Se preferir ver o percurso com dados de exemplo, entre no modo demo.",
    enterDemo: "Entrar no modo demo",
    network: "A assinatura prova que você controla a conta. Não pedimos a frase-semente. A rede de trabalho é a de teste.",
    demoChoose: "Escolha uma identidade de demonstração para entrar.",
  },
  account: {
    title: "Sua conta",
    lede: "A assinatura já entrou. As permissões vêm de cada contrato.",
    identity: "Identidade",
    network: "Rede prevista",
    walletNetwork: "Rede da assinatura",
    mainnet: "Principal",
    testnet: "Teste",
    ada: "ADA na conta",
    tusdNote: "Não é USD.",
    positions: "Ir para meus apartamentos",
    logout: "Sair",
  },
  positions: {
    eyebrow: "Comprador · {who}",
    title: "Meus apartamentos",
    capital: "Capital aportado: {amount}",
    emptyTitle: "Você ainda não tem apartamentos",
    emptyBody: "Quando um contrato for confirmado no seu nome, o apartamento aparece aqui.",
    view: "Ver parcelas e detalhe",
    contributed: "Capital aportado",
    nextDue: "Próximo vencimento",
    noneDue: "—",
  },
  pills: {
    building: "Em construção",
    offPlan: "Na planta",
    current: "Em dia",
    transfer: "Cessão em andamento",
    paidOff: "Quitado",
    overdue: "Parcela vencida",
    verified: "Incorporadora verificada",
  },
  specs: {
    place: "{neighborhood}, {city}",
    rooms: "{count} amb.",
    floor: "{floor}º andar",
    delivery: "Entrega {when}",
    installments: "{paid} de {total} parcelas",
  },
  detail: {
    back: "← Meus apartamentos",
    contract: "Ver contrato",
    plans: "Ver planta",
    contact: "Contato",
    paidLine: "Pago: {paid} · Restante: {remaining}",
    location: "Localização",
    seeMap: "Ver no Google Maps",
    mapNote: "Vista ilustrativa do bairro. O endereço da obra fica no contrato.",
    recent: "Últimas parcelas",
    downPayment: "Entrada",
    installmentN: "Parcela {n}",
    receipt: "Comprovante",
    receiptTitle: "Comprovante imutável",
    receiptDemo: "Código de demonstração. Não é um envio da rede.",
    explorer: "Ver no explorador da rede de teste",
    requestTransfer: "Solicitar cessão do contrato",
    pay: "Pagar parcela #{n} ({amount})",
    quoteTitle: "Esta parcela",
    quoteLine: "Parcela {n} · {amount}. A dívida passa de {before} para {after}.",
    recipient: "Destinatário",
    before: "Dívida antes",
    after: "Dívida depois",
    prepare: "Confirmar e preparar o pagamento",
    preparing: "Preparando…",
    planTitle: "Planta ilustrativa",
    planCaption: "É um esquema de leitura. A planta que vale é a do contrato.",
    contactTitle: "Contato",
    contactBody: "As partes se conhecem fora desta tela. Esta é a incorporadora do contrato.",
    copyAddress: "Copiar identidade",
    copied: "Copiado",
    contractTitle: "Contrato",
    document: "Documento",
    agreement: "Impressão do acordo",
    openDocument: "Abrir documento",
    hashNote: "A impressão confere os bytes do acordo. Não comprova exigibilidade legal nem a propriedade do imóvel.",
    close: "Fechar",
  },
  transfers: {
    developerEyebrow: "Incorporadora",
    developerTitle: "Aprovação de cessões",
    buyerEyebrow: "Cessões",
    buyerTitle: "Minhas cessões",
    lede: "A aprovação administrativa não substitui a assinatura final.",
    notice: "Nenhuma cessão acontece sem a sua aprovação",
    feeNote: "Sua comissão é descontada sozinha do preço quando a cessão é confirmada.",
    yourFee: "Sua comissão",
    fee: "Comissão",
    seller: "Vendedor atual",
    buyer: "Novo comprador",
    reject: "Recusar",
    approve: "✓ Aprovar cessão",
    open: "Ver detalhe",
    emptyTitle: "Não há cessões",
    emptyBody: "Quando um titular criar uma solicitação e incluir você, ela aparece aqui.",
    upToDate: "Em dia",
  },
  transfer: {
    approved: "Aprovado pela incorporadora",
    title: "Detalhe e fechamento da cessão",
    deliver: "1. O que o vendedor entrega",
    pay: "2. O que o novo comprador paga",
    commission: "3. Comissão automática da incorporadora",
    autoFee: "É descontada do preço do vendedor. A cotação do sistema é a que vale.",
    signs: "Estado das 3 assinaturas",
    close: "Confirmar e concluir a cessão ({amount})",
    accept: "Aceitar cessão",
    approve: "✓ Aprovar cessão",
    reject: "Recusar",
    cancel: "Cancelar solicitação",
    prepare: "Preparando…",
    preparing: "Preparando…",
    link: "Link privado",
    linkHint: "Compartilhe só com quem participa. O link não autoriza outra pessoa.",
    debt: "Dívida que permanece",
    paid: "Capital já pago",
    price: "Preço da cessão",
    net: "Líquido do vendedor",
    buyerPays: "Pagamento do novo comprador",
    continues: "Parcelas que continuam",
    due: "Vencimento",
    amount: "Valor",
    original: "Acordo original",
    viewDoc: "Ver documento",
    viewPosition: "Ver apartamento",
    noPosition: "O estado atual do apartamento não está disponível para esta conta. A solicitação histórica continua visível.",
    signClose: "Confirmar e concluir a cessão ({amount})",
  },
  offers: {
    title: "Ofertas",
    lede: "Contratos privados que você emitiu ou nos quais foi indicado. Criar uma oferta não move fundos.",
    create: "Nova oferta",
    emptyTitle: "Ainda não há ofertas",
    emptyBody: "Quando você emitir um contrato, ou for indicado como comprador, ele aparece aqui.",
    issued: "Você emitiu",
    designated: "Você foi indicado como comprador",
    open: "Abrir",
    down: "Entrada {amount}",
  },
  offer: {
    lede: "Revise o documento e os termos antes de assinar. A oferta não se edita.",
    link: "Link privado",
    linkHint: "Compartilhe com o comprador indicado. O link não dá acesso a outra pessoa.",
    contract: "Contrato",
    price: "Preço",
    down: "Entrada",
    fee: "Comissão de cessão",
    developer: "Incorporadora",
    buyer: "Comprador",
    agreement: "Impressão do acordo",
    document: "Documento",
    hashNote: "A impressão confere os bytes do acordo. Não comprova exigibilidade legal nem a propriedade do imóvel.",
    installments: "Parcelas",
    due: "Vencimento",
    amount: "Valor",
    accept: "Aceitar e preparar ativação",
    preparing: "Preparando…",
    cancel: "Cancelar oferta",
    viewPosition: "Ver apartamento",
    created: "Criada {when}",
  },
  offerForm: {
    title: "Novo contrato",
    lede: "O contrato fica fixo ao ser criado. Se um termo mudar, cancele esta oferta e emita outra.",
    reference: "Referência do imóvel",
    buyer: "Identidade do comprador",
    asset: "Ativo",
    total: "Preço total ({symbol})",
    down: "Entrada",
    count: "Quantidade de parcelas",
    firstDue: "Primeira parcela",
    fee: "Comissão de cessão (%)",
    feeSet: "Fica pactuada em {fee}.",
    feeHint: "É descontada de quem cede, e a cotação do sistema é a que vale.",
    schedule: "Parcelas",
    installment: "Parcela",
    due: "Vencimento",
    amount: "Valor",
    document: "Documento",
    file: "Contrato",
    fileHint: "O arquivo permanece imutável. O link privado não autoriza um terceiro a vê-lo.",
    submit: "Criar oferta",
    creating: "Criando…",
  },
  schedule: {
    invalid_money: "Preço e entrada precisam ser valores válidos.",
    need_installment: "É necessária pelo menos uma parcela.",
    invalid_date: "A primeira parcela precisa de uma data válida.",
    price_positive: "O preço tem que ser positivo.",
    down_too_high: "A entrada não pode superar o preço.",
    remainder_positive: "O saldo das parcelas tem que ser positivo.",
    installment_too_small: "Há parcelas demais para o saldo. Cada parcela tem que ser positiva.",
  },
  transferForm: {
    title: "Ceder o contrato",
    lede: "{unit}. O preço da cessão não reduz a dívida com a incorporadora.",
    debt: "Dívida que se transfere",
    paidCount: "Parcelas pagas",
    revision: "Revisão",
    buyer: "Identidade do novo comprador",
    price: "Preço da cessão ({symbol})",
    invalidPrice: "O preço não é válido para este ativo.",
    quote: "Cotar",
    quoting: "Cotando…",
    fee: "Comissão da incorporadora",
    net: "Líquido de quem cede",
    buyerPays: "Pagamento do novo comprador",
    debtContinues: "Dívida que continua",
    remaining: "Parcelas restantes",
    feeNote: "A comissão de rede aparece à parte, quando a operação é preparada.",
    create: "Criar solicitação",
    creating: "Criando…",
    link: "Link privado",
    open: "Abrir a solicitação",
  },
  signing: {
    title: "Confirmação",
    expires: "Vence {when}",
    confirmedTitle: "Confirmada",
    confirmed: "O resultado já está refletido. Não aparece como sucesso antes desta confirmação.",
    submittedTitle: "Enviada, ainda sem confirmar",
    submitted: "A rede recebeu a operação. O saldo e a titularidade só mudam quando ela for confirmada.",
    unknownTitle: "Envio incerto",
    unknown: "Não tentamos de novo esta operação. Seguimos consultando o resultado.",
    readyTitle: "Assinaturas completas",
    ready: "Falta o envio. Ainda não está confirmada.",
    costs: "Custos de rede",
    networkFee: "Comissão de rede",
    reserved: "ADA extra reservado",
    collateral: "Garantia de rede",
    collateralNote: "Não é uma comissão.",
    payer: "Quem aporta os fundos",
    signatures: "Assinaturas",
    signed: "Assinada",
    pending: "Pendente",
    sign: "Confirmar com assinatura digital",
    signing: "Assinando…",
    already: "Sua assinatura já está registrada. A operação segue.",
    cannot: "Esta conta não tem uma assinatura pendente nesta operação.",
    reference: "Referência de envio",
    down: "Entrada",
    outstanding: "Saldo depois da entrada",
    installment: "Parcela",
    amount: "Valor",
    recipient: "Destinatário",
    before: "Dívida antes",
    after: "Dívida depois",
    price: "Preço da cessão",
    fee: "Comissão da incorporadora",
    net: "Líquido de quem cede",
    buyerPays: "Pagamento do comprador",
    debt: "Dívida que permanece",
    seller: "Vendedor",
    newBuyer: "Novo comprador",
    developer: "Incorporadora",
  },
  common: { loading: "Carregando", preparing: "Preparando a sessão", copy: "Copiar link", copied: "Copiado", close: "Fechar" },
  errors: errorsPt,
  network: {
    blockedMainnet: "Este aplicativo não usa a rede principal.",
    blockedOther: "A rede configurada tem que ser a de teste (agora é {network}).",
    preview: "A configuração local diz preview. O produto aponta para a rede de teste Preprod.",
  },
  notFound: { title: "Não encontramos essa página", lede: "O link não corresponde a uma oferta, apartamento ou cessão." },
  legal: "O identificador da posição não comprova a propriedade registral do imóvel. A cessão jurídica depende dos acordos entre as partes.",
  legalDemo: " Os valores desta tela são tUSD de teste, não dólares.",
  status: statusPt,
};

export const MESSAGES: Record<Locale, Messages> = { es, en, pt };

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}

export const LOCALE_STORAGE_KEY = "cedo.locale";

export function readStoredLocale(storage: Pick<Storage, "getItem"> | null | undefined): Locale {
  const stored = storage?.getItem(LOCALE_STORAGE_KEY);
  if (stored === "es" || stored === "en" || stored === "pt") return stored;
  return "es";
}
