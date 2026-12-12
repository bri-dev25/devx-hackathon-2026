import { describe, expect, it } from "vitest";

import type { TransactionSession, TransferRequest } from "../../../sdk/types";

import { transferJourney } from "./journey";
import { partyName, shortAddress } from "./people";

const ASSET = { id: "demo-tusd", symbol: "tUSD", decimals: 6 };

function request(overrides: Partial<TransferRequest> = {}): TransferRequest {
  return {
    id: "req-1",
    positionId: "pos-1",
    propertyReference: "Rojas 1798 · Villa Crespo",
    sellerAddress: "mock_buyer_a",
    newBuyerAddress: "mock_buyer_b",
    developerAddress: "mock_developer",
    quote: {
      revision: "utxo#0",
      transferPrice: "52000000000",
      developerFee: "520000000",
      sellerProceeds: "51480000000",
      buyerPayment: "52000000000",
      outstandingAmount: "113305000000",
      paidAmount: "75840000000",
      remainingInstallments: [],
      asset: ASSET,
    },
    status: "AWAITING_BUYER",
    buyerAccepted: false,
    developerApproved: false,
    shareUrl: "/transfers/req-1",
    transactionSessionId: null,
    createdAt: "2026-12-01T12:00:00.000Z",
    allowedActions: [],
    ...overrides,
  };
}

function session(overrides: Partial<TransactionSession> = {}): TransactionSession {
  return {
    id: "tx-1",
    kind: "TRANSFER_POSITION",
    status: "AWAITING_SIGNATURES",
    requiredSignatures: [
      { address: "mock_buyer_a", paymentKeyHash: "22".repeat(28), role: "SELLER", signed: true },
      { address: "mock_developer", paymentKeyHash: "11".repeat(28), role: "DEVELOPER", signed: false },
      { address: "mock_buyer_b", paymentKeyHash: "33".repeat(28), role: "BUYER", signed: false },
    ],
    canSign: false,
    unsignedTxCbor: null,
    txBodyHash: "ab".repeat(16),
    costs: { networkFeeLovelace: "180000", additionalMinAdaLovelace: "0", collateralLovelace: "5000000" },
    review: {
      kind: "TRANSFER_POSITION",
      requestId: "req-1",
      quote: request().quote,
      sellerAddress: "mock_buyer_a",
      newBuyerAddress: "mock_buyer_b",
      developerAddress: "mock_developer",
    },
    feePayerAddress: "mock_buyer_b",
    expiresAt: "2026-12-01T13:00:00.000Z",
    txHash: null,
    error: null,
    referenceId: "req-1",
    ...overrides,
  };
}

describe("transfer journey", () => {
  it("waits on the new buyer while nobody has accepted", () => {
    const { steps, current } = transferJourney(request(), null, "mock_buyer_a");
    expect(steps.map((step) => step.state)).toEqual(["done", "current", "waiting", "waiting", "waiting"]);
    expect(current?.id).toBe("BUYER");
    expect(current?.actor).toBe("BUYER");
    // The seller is watching, so it is not their turn.
    expect(current?.yours).toBe(false);
  });

  it("tells the new buyer it is their turn", () => {
    const { current } = transferJourney(request(), null, "mock_buyer_b");
    expect(current?.id).toBe("BUYER");
    expect(current?.yours).toBe(true);
  });

  it("keeps the developer's approval apart from the signatures", () => {
    const accepted = request({ buyerAccepted: true, status: "AWAITING_DEVELOPER" });
    const { steps, current } = transferJourney(accepted, null, "mock_developer");
    expect(current?.id).toBe("DEVELOPER");
    expect(current?.yours).toBe(true);
    // Approving has not signed anything yet.
    expect(steps[3].state).toBe("waiting");
    expect(steps[4].state).toBe("waiting");
  });

  it("moves to the signatures once the developer has approved", () => {
    const ready = request({
      buyerAccepted: true,
      developerApproved: true,
      status: "READY_TO_SIGN",
      transactionSessionId: "tx-1",
    });
    const { current } = transferJourney(ready, session({ canSign: true }), "mock_developer");
    expect(current?.id).toBe("SIGNATURES");
    expect(current?.actor).toBe("PARTIES");
    expect(current?.yours).toBe(true);
  });

  it("marks everything done once the transfer completed", () => {
    const done = request({ buyerAccepted: true, developerApproved: true, status: "COMPLETED" });
    const { steps, current } = transferJourney(done, session({ status: "CONFIRMED" }), "mock_buyer_b");
    expect(steps.every((step) => step.state === "done")).toBe(true);
    expect(current).toBeNull();
  });

  it("stops the journey when the request was rejected", () => {
    const rejected = request({ status: "REJECTED" });
    const { steps, stopped, current } = transferJourney(rejected, null, "mock_buyer_a");
    expect(stopped).toBe(true);
    expect(current).toBeNull();
    expect(steps.slice(1).every((step) => step.state === "stopped")).toBe(true);
  });
});

describe("party names", () => {
  it("never shows a raw actor id", () => {
    for (const address of ["mock_developer", "mock_buyer_a", "mock_buyer_b"]) {
      const party = partyName(address);
      expect(party.kind).toBe("person");
      expect(party.text).not.toMatch(/mock|_/);
    }
    expect(partyName("mock_buyer_a").text).toBe("María González");
    expect(partyName("mock_buyer_b").text).toBe("Luciano Méndez");
  });

  it("shortens a real address instead of inventing a name", () => {
    const address = "addr_test1qzx9hu8j4ve2kxw8s0y3ht8m2v6n4r7l5p0qa3cd9ef2gh";
    const party = partyName(address);
    expect(party.kind).toBe("address");
    expect(party.full).toBe(address);
    expect(party.text).toBe(shortAddress(address));
    expect(party.text.startsWith("addr_test1")).toBe(true);
    expect(party.text).toContain("…");
  });
});
