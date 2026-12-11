import type { Amount, InstallmentTerm } from "../../../sdk/types";

import { addMonths, isIsoDate } from "./dates";

export type ScheduleInput = {
  totalPrice: Amount;
  downPayment: Amount;
  count: number;
  firstDueDate: string;
};

export type ScheduleErrorCode =
  | "invalid_money"
  | "need_installment"
  | "invalid_date"
  | "price_positive"
  | "down_too_high"
  | "remainder_positive"
  | "installment_too_small";

export type ScheduleResult =
  | { ok: true; installments: InstallmentTerm[] }
  | { ok: false; code: ScheduleErrorCode; message: string };

function invalid(code: ScheduleErrorCode, message: string): ScheduleResult {
  return { ok: false, code, message };
}

/** Equal installments in smallest units. Any remainder lands on the last one. */
export function buildEqualInstallments(input: ScheduleInput): ScheduleResult {
  if (!/^\d+$/.test(input.totalPrice) || !/^\d+$/.test(input.downPayment)) {
    return invalid("invalid_money", "Precio y anticipo tienen que ser importes válidos.");
  }
  if (!Number.isInteger(input.count) || input.count < 1) {
    return invalid("need_installment", "Hace falta al menos una cuota.");
  }
  if (!isIsoDate(input.firstDueDate)) {
    return invalid("invalid_date", "La primera cuota necesita una fecha válida.");
  }
  const total = BigInt(input.totalPrice);
  const down = BigInt(input.downPayment);
  if (total <= 0n) return invalid("price_positive", "El precio tiene que ser positivo.");
  if (down < 0n || down > total) {
    return invalid("down_too_high", "El anticipo no puede superar el precio.");
  }
  const remainder = total - down;
  if (remainder <= 0n) {
    return invalid("remainder_positive", "El saldo a cuotas tiene que ser positivo.");
  }
  const count = BigInt(input.count);
  const base = remainder / count;
  if (base <= 0n) {
    return invalid("installment_too_small", "Hay demasiadas cuotas para el saldo. Cada cuota tiene que ser positiva.");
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
