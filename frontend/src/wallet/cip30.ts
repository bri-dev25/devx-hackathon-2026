import type { Cip30Api, Cip30InitialApi } from "./cip30Types";

export function readCardanoInjectors(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  const cardano = window.cardano;
  if (!cardano || typeof cardano !== "object") return {};
  return cardano;
}

export function isCip30Wallet(value: unknown): value is Cip30InitialApi {
  if (!value || typeof value !== "object") return false;
  const wallet = value as Partial<Cip30InitialApi>;
  return (
    typeof wallet.enable === "function" &&
    typeof wallet.isEnabled === "function" &&
    typeof wallet.name === "string" &&
    typeof wallet.apiVersion === "string"
  );
}

export function mapCip30Error(error: unknown): Error {
  const code = typeof error === "object" && error && "code" in error ? Number(error.code) : Number.NaN;
  const info = errorText(error);
  if (code === -4 || /account change/i.test(info)) {
    return Object.assign(new Error("La cuenta de la billetera cambió. Volvé a ingresar."), { code: "ACCOUNT_CHANGED" });
  }
  if (code === -3 || /reject|refus|cancel|declin|denied/i.test(info)) {
    return Object.assign(new Error("Rechazaste la firma en la billetera. La operación sigue vigente."), {
      code: "WALLET_REJECTED",
    });
  }
  if (error instanceof Error) return error;
  return new Error(info || "La billetera no pudo completar la operación.");
}

function errorText(error: unknown): string {
  if (typeof error === "object" && error && "info" in error && typeof error.info === "string") return error.info;
  if (error instanceof Error) return error.message;
  return "";
}

export function isEnabledApi(value: unknown): value is Cip30Api {
  if (!value || typeof value !== "object") return false;
  const api = value as Partial<Cip30Api>;
  return typeof api.getChangeAddress === "function" && typeof api.signTx === "function" && typeof api.signData === "function";
}
