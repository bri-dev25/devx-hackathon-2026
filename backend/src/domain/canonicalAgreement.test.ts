import { describe, expect, it } from "vitest";

import { agreementHashV1, canonicalAgreementV1 } from "./canonicalAgreement.js";

const terms = {
  propertyReference: "Palermo Residence · 4B",
  buyerAddress: "addr_test1buyer",
  assetId: "demo-tusd",
  totalPrice: "100000000000",
  downPayment: "20000000000",
  installments: [
    { amount: "2000000000", dueDate: "2027-02-01" },
    { amount: "2000000000", dueDate: "2027-03-01" },
  ],
  transferFeeBps: 100,
  contractDocumentId: "doc-not-committed-by-id",
};

describe("agreementHashV1", () => {
  it("has a stable, versioned canonical JSON vector", () => {
    const canonical = canonicalAgreementV1(
      terms,
      "addr_test1developer",
      "0123456789abcdef",
    );
    expect(canonical).toBe(
      '{"version":1,"propertyReference":"Palermo Residence · 4B","developerAddress":"addr_test1developer","buyerAddress":"addr_test1buyer","assetId":"demo-tusd","totalPrice":"100000000000","downPayment":"20000000000","installments":[{"amount":"2000000000","dueDate":"2027-02-01"},{"amount":"2000000000","dueDate":"2027-03-01"}],"transferFeeBps":100,"documentSha256":"0123456789abcdef"}',
    );
    expect(
      agreementHashV1(terms, "addr_test1developer", "0123456789abcdef"),
    ).toBe("885fcd55bfe26a00d138dabfaa6f0265df4e6aeb0536d47fc949a7f8dc412ddc");
  });

  it("changes when a party, economic term, schedule, or document changes", () => {
    const original = agreementHashV1(
      terms,
      "addr_test1developer",
      "0123456789abcdef",
    );
    expect(
      agreementHashV1(terms, "addr_test1other", "0123456789abcdef"),
    ).not.toBe(original);
    expect(
      agreementHashV1(
        { ...terms, totalPrice: "100000000001" },
        "addr_test1developer",
        "0123456789abcdef",
      ),
    ).not.toBe(original);
    expect(
      agreementHashV1(terms, "addr_test1developer", "fedcba9876543210"),
    ).not.toBe(original);
  });
});
