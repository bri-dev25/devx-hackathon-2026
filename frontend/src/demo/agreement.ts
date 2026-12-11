import type { InstallmentTerm } from "../../../sdk/types";

/**
 * Demo-only canonical text. Luis owns the real versioned encoding.
 * The UI shows `agreementHash` from the SDK and does not recompute it.
 */
export function canonicalAgreement(input: {
  propertyReference: string;
  developerAddress: string;
  buyerAddress: string;
  assetId: string;
  totalPrice: string;
  downPayment: string;
  transferFeeBps: number;
  documentSha256: string;
  installments: readonly InstallmentTerm[];
}): string {
  return [
    "cedo-demo-agreement-v1",
    input.propertyReference,
    input.developerAddress,
    input.buyerAddress,
    input.assetId,
    input.totalPrice,
    input.downPayment,
    String(input.transferFeeBps),
    input.documentSha256,
    ...input.installments.map((installment) => `${installment.dueDate}:${installment.amount}`),
  ].join("\n");
}
