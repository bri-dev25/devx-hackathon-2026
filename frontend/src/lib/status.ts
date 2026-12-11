import type {
  InstallmentStatus,
  OfferStatus,
  PositionStatus,
  TransactionStatus,
  TransferStatus,
} from "../../../sdk/types";

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";

export function offerStatus(status: OfferStatus): { label: string; tone: Tone } {
  switch (status) {
    case "OPEN":
      return { label: "Abierta", tone: "info" };
    case "ACTIVATING":
      return { label: "En activación", tone: "warn" };
    case "ACTIVE":
      return { label: "Activa", tone: "good" };
    case "CANCELLED":
      return { label: "Cancelada", tone: "neutral" };
  }
}

export function positionStatus(status: PositionStatus): { label: string; tone: Tone } {
  switch (status) {
    case "ACTIVE":
      return { label: "Activa", tone: "good" };
    case "PAID_OFF":
      return { label: "Saldada", tone: "good" };
  }
}

export function installmentStatus(status: InstallmentStatus): { label: string; tone: Tone } {
  switch (status) {
    case "PAID":
      return { label: "Pagada", tone: "good" };
    case "PENDING":
      return { label: "Pendiente", tone: "neutral" };
    case "OVERDUE":
      return { label: "Vencida", tone: "bad" };
  }
}

export function transferStatus(status: TransferStatus): { label: string; tone: Tone } {
  switch (status) {
    case "AWAITING_BUYER":
      return { label: "Esperando comprador", tone: "warn" };
    case "AWAITING_DEVELOPER":
      return { label: "Pendiente de aprobación", tone: "warn" };
    case "READY_TO_SIGN":
      return { label: "Aprobada", tone: "info" };
    case "SIGNING":
      return { label: "En firma", tone: "warn" };
    case "SUBMISSION_UNKNOWN":
      return { label: "Envío incierto", tone: "warn" };
    case "SUBMITTED":
      return { label: "Enviada", tone: "warn" };
    case "COMPLETED":
      return { label: "Completada", tone: "good" };
    case "REJECTED":
      return { label: "Rechazada", tone: "bad" };
    case "CANCELLED":
      return { label: "Cancelada", tone: "neutral" };
    case "STALE":
      return { label: "Desactualizada", tone: "bad" };
  }
}

export function transactionStatus(status: TransactionStatus): { label: string; tone: Tone } {
  switch (status) {
    case "AWAITING_SIGNATURES":
      return { label: "Esperando firmas", tone: "warn" };
    case "READY":
      return { label: "Firmas completas", tone: "info" };
    case "SUBMISSION_UNKNOWN":
      return { label: "Envío incierto", tone: "warn" };
    case "SUBMITTED":
      return { label: "Enviada", tone: "warn" };
    case "CONFIRMED":
      return { label: "Confirmada", tone: "good" };
    case "FAILED":
      return { label: "Fallida", tone: "bad" };
    case "EXPIRED":
      return { label: "Expirada", tone: "bad" };
    case "STALE":
      return { label: "Desactualizada", tone: "bad" };
    case "CANCELLED":
      return { label: "Cancelada", tone: "neutral" };
  }
}

export function isTerminalTransaction(status: TransactionStatus): boolean {
  return status === "CONFIRMED" || status === "FAILED" || status === "EXPIRED" || status === "STALE" || status === "CANCELLED";
}

export function signatureRole(role: "DEVELOPER" | "BUYER" | "SELLER"): string {
  switch (role) {
    case "DEVELOPER":
      return "Desarrolladora";
    case "BUYER":
      return "Comprador";
    case "SELLER":
      return "Cedente";
  }
}
