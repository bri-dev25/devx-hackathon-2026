import type {
  InstallmentStatus,
  OfferStatus,
  PositionStatus,
  TransactionStatus,
  TransferStatus,
} from "../../../sdk/types";

import type { MessageKey } from "../i18n/messages";

export type Tone = "good" | "warn" | "bad" | "info" | "neutral";

export type StatusView = { key: MessageKey; tone: Tone };

export function offerStatus(status: OfferStatus): StatusView {
  switch (status) {
    case "OPEN":
      return { key: "status.offer.OPEN", tone: "info" };
    case "ACTIVATING":
      return { key: "status.offer.ACTIVATING", tone: "warn" };
    case "ACTIVE":
      return { key: "status.offer.ACTIVE", tone: "good" };
    case "CANCELLED":
      return { key: "status.offer.CANCELLED", tone: "neutral" };
  }
}

export function positionStatus(status: PositionStatus): StatusView {
  switch (status) {
    case "ACTIVE":
      return { key: "status.position.ACTIVE", tone: "good" };
    case "PAID_OFF":
      return { key: "status.position.PAID_OFF", tone: "good" };
  }
}

export function installmentStatus(status: InstallmentStatus): StatusView {
  switch (status) {
    case "PAID":
      return { key: "status.installment.PAID", tone: "good" };
    case "PENDING":
      return { key: "status.installment.PENDING", tone: "neutral" };
    case "OVERDUE":
      return { key: "status.installment.OVERDUE", tone: "bad" };
  }
}

export function transferStatus(status: TransferStatus): StatusView {
  switch (status) {
    case "AWAITING_BUYER":
      return { key: "status.transfer.AWAITING_BUYER", tone: "warn" };
    case "AWAITING_DEVELOPER":
      return { key: "status.transfer.AWAITING_DEVELOPER", tone: "warn" };
    case "READY_TO_SIGN":
      return { key: "status.transfer.READY_TO_SIGN", tone: "info" };
    case "SIGNING":
      return { key: "status.transfer.SIGNING", tone: "warn" };
    case "SUBMISSION_UNKNOWN":
      return { key: "status.transfer.SUBMISSION_UNKNOWN", tone: "warn" };
    case "SUBMITTED":
      return { key: "status.transfer.SUBMITTED", tone: "warn" };
    case "COMPLETED":
      return { key: "status.transfer.COMPLETED", tone: "good" };
    case "REJECTED":
      return { key: "status.transfer.REJECTED", tone: "bad" };
    case "CANCELLED":
      return { key: "status.transfer.CANCELLED", tone: "neutral" };
    case "STALE":
      return { key: "status.transfer.STALE", tone: "bad" };
  }
}

export function transactionStatus(status: TransactionStatus): StatusView {
  switch (status) {
    case "AWAITING_SIGNATURES":
      return { key: "status.tx.AWAITING_SIGNATURES", tone: "warn" };
    case "READY":
      return { key: "status.tx.READY", tone: "info" };
    case "SUBMISSION_UNKNOWN":
      return { key: "status.tx.SUBMISSION_UNKNOWN", tone: "warn" };
    case "SUBMITTED":
      return { key: "status.tx.SUBMITTED", tone: "warn" };
    case "CONFIRMED":
      return { key: "status.tx.CONFIRMED", tone: "good" };
    case "FAILED":
      return { key: "status.tx.FAILED", tone: "bad" };
    case "EXPIRED":
      return { key: "status.tx.EXPIRED", tone: "bad" };
    case "STALE":
      return { key: "status.tx.STALE", tone: "bad" };
    case "CANCELLED":
      return { key: "status.tx.CANCELLED", tone: "neutral" };
  }
}

export function isTerminalTransaction(status: TransactionStatus): boolean {
  return status === "CONFIRMED" || status === "FAILED" || status === "EXPIRED" || status === "STALE" || status === "CANCELLED";
}

export function signatureRole(role: "DEVELOPER" | "BUYER" | "SELLER"): MessageKey {
  switch (role) {
    case "DEVELOPER":
      return "role.developer";
    case "BUYER":
      return "role.buyer";
    case "SELLER":
      return "role.seller";
  }
}
