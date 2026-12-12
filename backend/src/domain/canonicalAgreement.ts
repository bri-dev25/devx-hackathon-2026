import { createHash } from "node:crypto";

import type { CreateOfferInput } from "devx-hackathon-2026-sdk/types";

export function canonicalAgreementV1(
  terms: CreateOfferInput,
  developerAddress: string,
  documentSha256: string,
): string {
  return JSON.stringify({
    version: 1,
    propertyReference: terms.propertyReference,
    developerAddress,
    buyerAddress: terms.buyerAddress,
    assetId: terms.assetId,
    totalPrice: terms.totalPrice,
    downPayment: terms.downPayment,
    installments: terms.installments.map(({ amount, dueDate }) => ({
      amount,
      dueDate,
    })),
    transferFeeBps: terms.transferFeeBps,
    documentSha256,
  });
}

export function agreementHashV1(
  terms: CreateOfferInput,
  developerAddress: string,
  documentSha256: string,
): string {
  return createHash("sha256")
    .update(canonicalAgreementV1(terms, developerAddress, documentSha256), "utf8")
    .digest("hex");
}
