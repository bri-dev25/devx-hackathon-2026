import type { Amount, InstallmentTerm } from "../../../sdk/types";

import { addMonths, isIsoDate } from "./dates";

export type ScheduleInput = {
  totalPrice: Amount;
  downPayment: Amount;
  count: number;
  firstDueDate: string;
};

export type ScheduleReason =
  | "INVALID_AMOUNT"
  | "COUNT"
  | "DATE"
  | "PRICE"
  | "DOWN"
  | "REMAINDER"
  | "BASE";

export type ScheduleResult =
  | { ok: true; installments: InstallmentTerm[] }
  | { ok: false; message: string; reason: ScheduleReason };

/** Equal installments in smallest units. Any remainder lands on the last one. */
export function buildEqualInstallments(input: ScheduleInput): ScheduleResult {
  if (!/^\d+$/.test(input.totalPrice) || !/^\d+$/.test(input.downPayment)) {
    return { ok: false, reason: "INVALID_AMOUNT", message: "Precio y anticipo tienen que ser importes válidos." };
  }
  if (!Number.isInteger(input.count) || input.count < 1) {
    return { ok: false, reason: "COUNT", message: "Hace falta al menos una cuota." };
  }
  if (!isIsoDate(input.firstDueDate)) {
    return { ok: false, reason: "DATE", message: "La primera cuota necesita una fecha válida." };
  }
  const total = BigInt(input.totalPrice);
  const down = BigInt(input.downPayment);
  if (total <= 0n) return { ok: false, reason: "PRICE", message: "El precio tiene que ser positivo." };
  if (down < 0n || down > total) {
    return { ok: false, reason: "DOWN", message: "El anticipo no puede superar el precio." };
  }
  const remainder = total - down;
  if (remainder <= 0n) {
    return { ok: false, reason: "REMAINDER", message: "El saldo a cuotas tiene que ser positivo." };
  }
  const count = BigInt(input.count);
  const base = remainder / count;
  if (base <= 0n) {
    return { ok: false, reason: "BASE", message: "Hay demasiadas cuotas para el saldo. Cada cuota tiene que ser positiva." };
  }
  const extra = remainder % count;
  const installments: InstallmentTerm[] = [];
  for (let index = 0; index < input.count; index += 1) {
    const amount = index === input.count - 1 ? base + extra : base;
    installments.push({
      amount: amount.toString(),
      dueDate: addMonths(input.firstDueDate, index),
    });
  }
  return { ok: true, installments };
}
