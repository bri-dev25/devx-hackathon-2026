import { describe, expect, it } from "vitest";

import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { DEMO_POSITION_ID } from "./actors";
import { demoTour } from "./tour";

const ASSET = { id: "demo-tusd", symbol: "tUSD", decimals: 6 };

function position(paidInstallments: number): PositionSummary {
  return {
    id: DEMO_POSITION_ID,
    revision: "utxo#0",
    pendingTransactionSessionId: null,
    propertyReference: "Rojas 1798 · Villa Crespo",
    tokenId: "token-1",
    developerAddress: "mock_developer",
    holderAddress: "mock_buyer_a",
    asset: ASSET,
    totalPrice: "131100000000",
    paidAmount: "75840000000",
    outstandingAmount: "55260000000",
    paidInstallments,
    totalInstallments: 30,
    nextInstallment: null,
    status: "ACTIVE",
  };
}

function request(overrides: Partial<TransferRequest> = {}): TransferRequest {
  return {
    id: "req-1",
    positionId: DEMO_POSITION_ID,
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
      outstandingAmount: "55260000000",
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

describe("guided demo run", () => {
  it("opens on paying an instalment, as the holder", () => {
    const tour = demoTour([position(12)], []);
    expect(tour.current?.id).toBe("PAY");
    expect(tour.current?.actor).toBe("mock_buyer_a");
    expect(tour.current?.route).toBe(`/positions/${DEMO_POSITION_ID}`);
    expect(tour.doneCount).toBe(0);
    expect(tour.total).toBe(5);
  });

  it("ticks the payment off once an instalment lands", () => {
    const tour = demoTour([position(13)], []);
    expect(tour.steps[0].done).toBe(true);
    expect(tour.current?.id).toBe("REQUEST");
  });

  it("hands each step to the person who can do it", () => {
    const accepted = demoTour([position(13)], [request()]);
    expect(accepted.current?.id).toBe("ACCEPT");
    expect(accepted.current?.actor).toBe("mock_buyer_b");
    expect(accepted.current?.route).toBe("/transfers/req-1");

    const approving = demoTour([position(13)], [request({ buyerAccepted: true })]);
    expect(approving.current?.id).toBe("APPROVE");
    expect(approving.current?.actor).toBe("mock_developer");
  });

  it("finishes when the transfer completed", () => {
    const done = demoTour(
      [position(13)],
      [request({ buyerAccepted: true, developerApproved: true, status: "COMPLETED" })],
    );
    expect(done.current).toBeNull();
    expect(done.doneCount).toBe(5);
  });

  it("does not count a rejected request as progress", () => {
    // A request that went nowhere is not the one the run is following.
    const tour = demoTour([position(13)], [request({ status: "REJECTED" })]);
    expect(tour.current?.id).toBe("REQUEST");
    expect(tour.steps[1].done).toBe(false);
  });
});
