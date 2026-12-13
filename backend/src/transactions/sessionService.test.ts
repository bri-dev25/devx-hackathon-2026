import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  RequiredSignature,
  Session,
  TransactionReview,
} from "devx-hackathon-2026-sdk/types";

import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState, type ProtocolState } from "../store/schema.js";
import {
  TransactionSessionService,
  type TransactionWitnessEngine,
} from "./sessionService.js";

const developerHash = "11".repeat(28);
const buyerHash = "22".repeat(28);
const developer: Session = {
  userId: "developer",
  address: "addr_test1developer",
  paymentKeyHash: developerHash,
  network: "PREPROD",
};
const buyer: Session = {
  userId: "buyer",
  address: "addr_test1buyer",
  paymentKeyHash: buyerHash,
  network: "PREPROD",
};
const required: RequiredSignature[] = [
  { address: developer.address, paymentKeyHash: developerHash, role: "DEVELOPER", signed: false },
  { address: buyer.address, paymentKeyHash: buyerHash, role: "BUYER", signed: false },
];
const review: TransactionReview = {
  kind: "ACTIVATE_POSITION",
  offerId: "offer-1",
  agreementHash: "aa".repeat(32),
  asset: { id: "demo-tusd", symbol: "tUSD", decimals: 6 },
  downPayment: "200",
  outstandingAfter: "400",
  developerAddress: developer.address,
  buyerAddress: buyer.address,
};

describe("TransactionSessionService", () => {
  let engine: TransactionWitnessEngine;
  let submitTx: ReturnType<typeof vi.fn<(tx: string) => Promise<string>>>;
  let service: TransactionSessionService;

  beforeEach(async () => {
    const directory = await mkdtemp(join(tmpdir(), "protocol-transactions-"));
    const repository = new JsonRepository<ProtocolState>(
      join(directory, "state.json"),
      emptyProtocolState,
    );
    engine = {
      bodyHash: vi.fn(() => "aa".repeat(32)),
      merge: vi.fn(async (tx, witnesses) => ({
        tx: `${tx}:${witnesses}`,
        bodyHash: witnesses === "wrong-body" ? "ff".repeat(32) : "aa".repeat(32),
        signedKeyHashes:
          witnesses === "developer"
            ? [developerHash]
            : witnesses === "buyer"
              ? [developerHash, buyerHash]
              : witnesses === "outsider"
                ? ["33".repeat(28)]
                : [],
      })),
    };
    submitTx = vi.fn(async () => "aa".repeat(32));
    service = new TransactionSessionService(repository, engine, { submitTx }, {
      now: () => new Date("2026-12-12T12:00:00.000Z"),
      id: () => "tx-session-1",
    });
  });

  it("persists one immutable body and reuses duplicate preparation", async () => {
    const first = await service.create(buyer, createInput());
    const duplicate = await service.create(buyer, createInput());
    expect(duplicate.id).toBe(first.id);
    expect(first).toMatchObject({
      id: "tx-session-1",
      status: "AWAITING_SIGNATURES",
      txBodyHash: "aa".repeat(32),
      unsignedTxCbor: "84a0",
      canSign: true,
      costs: {
        networkFeeLovelace: "170000",
        additionalMinAdaLovelace: "3000000",
        collateralLovelace: "5000000",
      },
    });

    await expect(
      service.create(buyer, { ...createInput(), unsignedTxCbor: "84a1" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects body mutation and unexpected signing keys", async () => {
    const session = await service.create(buyer, createInput());
    await expect(
      service.submitWitnesses(buyer, {
        sessionId: session.id,
        witnessesCbor: "wrong-body",
      }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(
      service.submitWitnesses(buyer, {
        sessionId: session.id,
        witnessesCbor: "outsider",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("collects only the caller's witness and submits the exact body once complete", async () => {
    const session = await service.create(buyer, createInput());
    await expect(
      service.submitWitnesses(buyer, {
        sessionId: session.id,
        witnessesCbor: "developer",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const afterDeveloper = await service.submitWitnesses(developer, {
      sessionId: session.id,
      witnessesCbor: "developer",
    });
    expect(afterDeveloper.status).toBe("AWAITING_SIGNATURES");
    expect(afterDeveloper.requiredSignatures[0]?.signed).toBe(true);

    const submitted = await service.submitWitnesses(buyer, {
      sessionId: session.id,
      witnessesCbor: "buyer",
    });
    expect(submitted.status).toBe("SUBMITTED");
    expect(submitted.requiredSignatures.every(({ signed }) => signed)).toBe(true);
    expect(submitTx).toHaveBeenCalledOnce();
    expect(submitTx).toHaveBeenCalledWith("84a0:developer:buyer");
  });

  it("persists SUBMISSION_UNKNOWN instead of rebuilding after an uncertain send", async () => {
    const session = await service.create(buyer, createInput());
    await service.submitWitnesses(developer, {
      sessionId: session.id,
      witnessesCbor: "developer",
    });
    submitTx.mockRejectedValueOnce(new Error("connection reset"));
    await expect(
      service.submitWitnesses(buyer, {
        sessionId: session.id,
        witnessesCbor: "buyer",
      }),
    ).rejects.toMatchObject({ code: "UNAVAILABLE", retryable: true });
    expect((await service.get(buyer, session.id)).status).toBe(
      "SUBMISSION_UNKNOWN",
    );
  });
});

function createInput() {
  return {
    idempotencyKey: "activate:offer-1",
    kind: "ACTIVATE_POSITION" as const,
    referenceId: "offer-1",
    unsignedTxCbor: "84a0",
    txBodyHash: "aa".repeat(32),
    requiredKeyHashes: [developerHash, buyerHash],
    requiredSignatures: required,
    feeLovelace: 170_000n,
    additionalMinAdaLovelace: 3_000_000n,
    collateralLovelace: 5_000_000n,
    review,
    feePayerAddress: buyer.address,
  };
}
