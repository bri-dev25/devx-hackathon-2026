import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import type {
  CreateOfferInput,
  Session,
} from "devx-hackathon-2026-sdk/types";

import { DocumentService } from "../documents/service.js";
import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState, type ProtocolState } from "../store/schema.js";
import { OfferService } from "./offers.js";

const developer: Session = {
  userId: "user_developer",
  address: "addr_test1qqg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygjzgfpyysjzgfpyysjzgfpyysjzgfpyysjzgfpyysjzgfqmvyp4l",
  paymentKeyHash: "11".repeat(28),
  network: "PREPROD",
};
const buyer: Session = {
  userId: "user_buyer",
  address: "addr_test1qq3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3ryv3jxgeryv3jxgeryv3jxgeryv3jxgeryv3jxgeryv3srk7p7v",
  paymentKeyHash: "22".repeat(28),
  network: "PREPROD",
};
const outsider: Session = {
  userId: "user_outsider",
  address: "addr_test1qqenxvenxvenxvenxvenxvenxvenxvenxvenxvenxvenxve5xs6rgdp5xs6rgdp5xs6rgdp5xs6rgdp5xs6rgdp5xs6qsut72v",
  paymentKeyHash: "33".repeat(28),
  network: "PREPROD",
};

describe("OfferService", () => {
  let documents: DocumentService;
  let service: OfferService;
  let input: CreateOfferInput;

  beforeEach(async () => {
    const directory = await mkdtemp(join(tmpdir(), "protocol-offers-"));
    const repository = new JsonRepository<ProtocolState>(
      join(directory, "state.json"),
      emptyProtocolState,
    );
    documents = new DocumentService(repository, join(directory, "documents"));
    service = new OfferService(repository, documents, {
      asset: { id: "demo-tusd", symbol: "tUSD", decimals: 6 },
      publicBaseUrl: "https://api.example",
      now: () => new Date("2026-12-12T12:00:00.000Z"),
      id: () => "offer-1",
    });
    const document = await documents.upload(developer, {
      name: "contract.pdf",
      bytes: Buffer.from("contract-v1"),
    });
    input = {
      propertyReference: "Palermo Residence · 4B",
      buyerAddress: buyer.address,
      assetId: "demo-tusd",
      totalPrice: "600",
      downPayment: "200",
      installments: [
        { amount: "200", dueDate: "2027-02-01" },
        { amount: "200", dueDate: "2027-03-01" },
      ],
      transferFeeBps: 100,
      contractDocumentId: document.id,
    };
  });

  it("creates an immutable private offer and projects contextual actions", async () => {
    const created = await service.create(developer, input);
    expect(created).toMatchObject({
      id: "offer-1",
      developerAddress: developer.address,
      status: "OPEN",
      allowedActions: ["CANCEL_OFFER"],
      shareUrl: "https://api.example/offers/offer-1",
      positionId: null,
      transactionSessionId: null,
    });
    expect((await service.get(buyer, created.id)).allowedActions).toEqual([
      "START_ACTIVATION",
    ]);
    expect(await service.list(outsider)).toEqual([]);
    await expect(service.get(outsider, created.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect((await documents.read(buyer, created.document.id)).document).toEqual(
      created.document,
    );
  });

  it("allows only the developer to cancel an open offer", async () => {
    const created = await service.create(developer, input);
    await expect(service.cancel(buyer, created.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect((await service.cancel(developer, created.id)).status).toBe("CANCELLED");
    await expect(service.cancel(developer, created.id)).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it.each([
    ["non-integer total", { totalPrice: "1.5" }],
    ["negative down payment", { downPayment: "-1" }],
    ["unknown asset", { assetId: "other" }],
    ["same buyer and developer", { buyerAddress: developer.address }],
    ["unequal installments", { installments: [{ amount: "100", dueDate: "2027-02-01" }, { amount: "300", dueDate: "2027-03-01" }] }],
    ["unordered dates", { installments: [{ amount: "200", dueDate: "2027-03-01" }, { amount: "200", dueDate: "2027-02-01" }] }],
    ["wrong sum", { totalPrice: "601" }],
    ["invalid fee", { transferFeeBps: 10_001 }],
  ])("rejects %s", async (_name, change) => {
    await expect(
      service.create(developer, { ...input, ...change }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
});
