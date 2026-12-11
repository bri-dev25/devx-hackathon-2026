import { DEMO_ASSET } from "../demo/actors";
import { addMonths } from "../lib/dates";

/** Display facts for the signed-out demo card. Tests keep them aligned with the SDK fixture. */
export const SHOWCASE = {
  propertyReference: "Palermo Residence · 4B",
  paidAmount: "40000000000",
  outstandingAmount: "60000000000",
  totalPrice: "100000000000",
  paidInstallments: 10,
  totalInstallments: 40,
  asset: DEMO_ASSET,
  firstDue: "2027-02-01",
} as const;

export function showcaseNextDue(): string {
  return addMonths(SHOWCASE.firstDue, SHOWCASE.paidInstallments);
}

export function showcaseDelivery(): string {
  return addMonths(SHOWCASE.firstDue, SHOWCASE.totalInstallments - 1);
}
