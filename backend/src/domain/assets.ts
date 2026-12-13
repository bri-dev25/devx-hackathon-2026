import type { Asset } from "devx-hackathon-2026-sdk/types";

export function loadPaymentAsset(
  env: Record<string, string | undefined> = process.env,
): Asset {
  const configured = env.PAYMENT_ASSET_ID;
  if (configured !== undefined && configured.trim().length === 0) {
    throw new Error("PAYMENT_ASSET_ID must not be blank");
  }
  if (configured?.trim() === "lovelace") {
    return { id: "lovelace", symbol: "tADA", decimals: 6 };
  }
  return {
    id: configured?.trim() ?? "demo-tusd",
    symbol: "tUSD",
    decimals: 6,
  };
}
