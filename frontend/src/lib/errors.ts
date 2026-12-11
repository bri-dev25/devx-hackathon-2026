import type { ErrorCode, ProtocolErrorData } from "../../../sdk/types";

export class ProtocolError extends Error implements ProtocolErrorData {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly fieldErrors?: Record<string, string>;
  /** When true, the demo store keeps mutations that happened before this error. */
  commitState = false;

  constructor(data: ProtocolErrorData) {
    super(data.message);
    this.name = "ProtocolError";
    this.code = data.code;
    this.retryable = data.retryable;
    this.fieldErrors = data.fieldErrors;
  }
}

export function fail(
  code: ErrorCode,
  message: string,
  retryable = false,
  fieldErrors?: Record<string, string>,
  commit = false,
): never {
  const error = new ProtocolError({ code, message, retryable, fieldErrors });
  error.commitState = commit;
  throw error;
}

export class WalletActionError extends Error {
  readonly code: "WALLET_REJECTED" | "ACCOUNT_CHANGED";

  constructor(code: "WALLET_REJECTED" | "ACCOUNT_CHANGED", message: string) {
    super(message);
    this.name = "WalletActionError";
    this.code = code;
  }
}

export function isProtocolError(error: unknown): error is ProtocolError {
  return error instanceof ProtocolError;
}

const TITLES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Ingreso requerido",
  FORBIDDEN: "Sin acceso",
  NOT_FOUND: "No encontrado",
  INVALID_INPUT: "Revisá los datos",
  WRONG_NETWORK: "Red incorrecta",
  WALLET_REJECTED: "Firma rechazada",
  INSUFFICIENT_FUNDS: "Saldo insuficiente",
  INSUFFICIENT_COLLATERAL: "Garantía insuficiente",
  ACCOUNT_CHANGED: "La cuenta cambió",
  CONFLICT: "No se puede continuar",
  STALE_STATE: "Datos desactualizados",
  TRANSACTION_EXPIRED: "La operación expiró",
  TRANSACTION_FAILED: "La operación falló",
  UNAVAILABLE: "Servicio no disponible",
  UNKNOWN: "No se pudo completar",
};

export function normalizeError(error: unknown): {
  title: string;
  message: string;
  code?: ErrorCode;
  retryable: boolean;
  fieldErrors?: Record<string, string>;
} {
  if (error instanceof ProtocolError) {
    return {
      title: TITLES[error.code],
      message: error.message,
      code: error.code,
      retryable: error.retryable,
      fieldErrors: error.fieldErrors,
    };
  }
  if (error instanceof WalletActionError) {
    return {
      title: TITLES[error.code],
      message: error.message,
      code: error.code,
      retryable: true,
    };
  }
  if (error instanceof Error && error.message) {
    return { title: "No se pudo completar", message: error.message, retryable: true };
  }
  return { title: "No se pudo completar", message: "Ocurrió un error inesperado.", retryable: true };
}
