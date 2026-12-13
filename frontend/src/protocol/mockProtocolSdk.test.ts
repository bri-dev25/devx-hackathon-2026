import { describe, expect, it } from "vitest";

import type { TransactionSession, WalletContext } from "../../../sdk/types";

import { CABALLITO_OFFER_ID, DEMO_ACTORS, DEMO_POSITION_ID, OPEN_OFFER_ID, type ActorId } from "../demo/actors";
import { DemoStore, memoryStorage } from "../demo/store";
import { ProtocolError } from "../lib/errors";
import { MockWalletAdapter } from "../wallet/mockWalletAdapter";
import { MockProtocolSDK } from "./mockProtocolSdk";

async function harness() {
  const store = new DemoStore(memoryStorage(), `test-${crypto.randomUUID()}`);
  const sdk = new MockProtocolSDK(store);
  const wallet = new MockWalletAdapter(store);
  sdk.submittedDelayMs = 0;
  sdk.confirmationDelayMs = 0;
  await store.ready;
  return { store, sdk, wallet };
}

async function login(sdk: MockProtocolSDK, wallet: MockWalletAdapter, actorId: ActorId) {
  await wallet.setActor(actorId);
  await wallet.connect("demo");
  const context = await wallet.getContext();
  const challenge = await sdk.requestAuthChallenge(context.changeAddress, context.networkId);
  const proof = await wallet.signData(challenge.addressHex, challenge.payloadHex);
  return sdk.verifyAuth({ challengeId: challenge.id, signature: proof.signature, key: proof.key });
}

async function contextOf(wallet: MockWalletAdapter): Promise<WalletContext> {
  return wallet.getContext();
}

async function sign(sdk: MockProtocolSDK, wallet: MockWalletAdapter, session: TransactionSession) {
  expect(session.canSign).toBe(true);
  expect(session.unsignedTxCbor).toBeTruthy();
  const witnessesCbor = await wallet.signTx(session.unsignedTxCbor ?? "", true);
  return sdk.submitWitnesses({ sessionId: session.id, witnessesCbor });
}

async function confirm(sdk: MockProtocolSDK, sessionId: string) {
  let session = await sdk.getTransactionSession(sessionId);
  for (let attempt = 0; attempt < 5 && session.status !== "CONFIRMED"; attempt += 1) {
    session = await sdk.getTransactionSession(sessionId);
  }
  return session;
}

describe("MockProtocolSDK fixtures", () => {
  it("seeds the open offers and Rojas with 12 of 30 installments paid", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_buyer_a");
    const offers = await sdk.getOffers();
    expect(offers.map((offer) => offer.id).sort()).toEqual([OPEN_OFFER_ID, CABALLITO_OFFER_ID, "offer-demo-active"].sort());
    const open = await sdk.getOffer(OPEN_OFFER_ID);
    expect(open.status).toBe("OPEN");
    expect(open.allowedActions).toEqual(["START_ACTIVATION"]);
    expect(open.positionId).toBeNull();

    const positions = await sdk.getPositions();
    expect(positions).toHaveLength(2);
    expect(positions.find((position) => position.id === DEMO_POSITION_ID)).toMatchObject({
      paidAmount: "75840000000",
      outstandingAmount: "55260000000",
      paidInstallments: 12,
      totalInstallments: 30,
      status: "ACTIVE",
    });
    expect((await sdk.getPosition(DEMO_POSITION_ID)).allowedActions).toEqual(["PAY_INSTALLMENT", "CREATE_TRANSFER"]);
  });
});

describe("activation, payment and cession", () => {
  it("activates once, transfers the same debt, and lets the new holder pay", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_buyer_a");
    let activation = await sdk.prepareActivation(OPEN_OFFER_ID, { walletContext: await contextOf(wallet) });
    activation = await sign(sdk, wallet, activation);
    expect(activation.status).toBe("AWAITING_SIGNATURES");
    expect(activation.requiredSignatures.filter((item) => item.signed)).toHaveLength(1);

    await login(sdk, wallet, "mock_developer");
    activation = await sdk.getTransactionSession(activation.id);
    expect(activation.canSign).toBe(true);
    activation = await sign(sdk, wallet, activation);
    expect(activation.status).toBe("READY");

    const submitted = await sdk.getTransactionSession(activation.id);
    expect(submitted.status).toBe("SUBMITTED");
    const activating = await sdk.getOffer(OPEN_OFFER_ID);
    expect(activating.status).toBe("ACTIVATING");
    expect(activating.positionId).toBeNull();

    const confirmed = await confirm(sdk, activation.id);
    expect(confirmed.status).toBe("CONFIRMED");
    const active = await sdk.getOffer(OPEN_OFFER_ID);
    expect(active.status).toBe("ACTIVE");
    expect(active.positionId).toBeTruthy();
    const created = await sdk.getPosition(active.positionId ?? "");
    expect(created.paidAmount).toBe("70808000000");
    expect(created.outstandingAmount).toBe("106211000000");
    expect(created.paidInstallments).toBe(0);

    await login(sdk, wallet, "mock_buyer_a");
    await expect(sdk.prepareActivation(OPEN_OFFER_ID, { walletContext: await contextOf(wallet) })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const quote = await sdk.quoteTransfer({
      positionId: DEMO_POSITION_ID,
      expectedRevision: "mock-utxo-001#0",
      newBuyerAddress: DEMO_ACTORS.mock_buyer_b.address,
      transferPrice: "35000000000",
    });
    expect(quote).toMatchObject({
      developerFee: "350000000",
      sellerProceeds: "34650000000",
      buyerPayment: "35000000000",
      outstandingAmount: "55260000000",
      paidAmount: "75840000000",
    });
    expect(quote.remainingInstallments).toHaveLength(18);

    const request = await sdk.createTransferRequest({
      positionId: DEMO_POSITION_ID,
      expectedRevision: quote.revision,
      newBuyerAddress: DEMO_ACTORS.mock_buyer_b.address,
      transferPrice: "35000000000",
    });
    expect(request.status).toBe("AWAITING_BUYER");
    expect(request.allowedActions).toEqual(["CANCEL"]);
    expect(request.shareUrl).toBe(`/transfers/${request.id}?mode=demo`);

    await login(sdk, wallet, "mock_buyer_b");
    const accepted = await sdk.acceptTransfer(request.id);
    expect(accepted.status).toBe("AWAITING_DEVELOPER");
    expect(accepted.allowedActions).toEqual([]);
    const readable = await sdk.getPosition(DEMO_POSITION_ID);
    expect(readable.allowedActions).toEqual([]);

    await login(sdk, wallet, "mock_developer");
    const approved = await sdk.approveTransfer(request.id);
    expect(approved.status).toBe("READY_TO_SIGN");
    expect(approved.developerApproved).toBe(true);
    expect(approved.allowedActions).toEqual(["REJECT"]);

    await login(sdk, wallet, "mock_buyer_b");
    let settlement = await sdk.prepareTransfer(request.id, {
      walletContext: await contextOf(wallet),
      expectedRevision: quote.revision,
    });
    settlement = await sign(sdk, wallet, settlement);

    await login(sdk, wallet, "mock_buyer_a");
    settlement = await sdk.getTransactionSession(settlement.id);
    settlement = await sign(sdk, wallet, settlement);

    await login(sdk, wallet, "mock_developer");
    settlement = await sdk.getTransactionSession(settlement.id);
    settlement = await sign(sdk, wallet, settlement);
    expect(settlement.status).toBe("READY");
    settlement = await confirm(sdk, settlement.id);
    expect(settlement.status).toBe("CONFIRMED");

    const done = await sdk.getTransferRequest(request.id);
    expect(done.status).toBe("COMPLETED");

    await login(sdk, wallet, "mock_buyer_a");
    await expect(sdk.getPosition(DEMO_POSITION_ID)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const remaining = await sdk.getPositions();
    expect(remaining.map((position) => position.id)).not.toContain(DEMO_POSITION_ID);
    expect(remaining.map((position) => position.propertyReference)).toContain("Dr. Pedro Ignacio Rivera 2900 · Belgrano");
    expect((await sdk.getTransferRequest(request.id)).status).toBe("COMPLETED");
    expect(await sdk.getDocumentUrl("doc-demo-001")).toContain("data:");

    await login(sdk, wallet, "mock_buyer_b");
    const held = await sdk.getPosition(DEMO_POSITION_ID);
    expect(held.holderAddress).toBe("mock_buyer_b");
    expect(held.outstandingAmount).toBe("55260000000");
    expect(held.paidInstallments).toBe(12);
    const payment = await sdk.quoteInstallment(DEMO_POSITION_ID);
    let paying = await sdk.prepareInstallmentPayment(DEMO_POSITION_ID, {
      walletContext: await contextOf(wallet),
      expectedRevision: payment.revision,
    });
    paying = await sign(sdk, wallet, paying);
    expect(paying.status).toBe("READY");
    const stillPending = await sdk.getTransactionSession(paying.id);
    expect(stillPending.status).toBe("SUBMITTED");
    expect((await sdk.getPosition(DEMO_POSITION_ID)).paidInstallments).toBe(12);
    expect((await confirm(sdk, paying.id)).status).toBe("CONFIRMED");
    const after = await sdk.getPosition(DEMO_POSITION_ID);
    expect(after.paidInstallments).toBe(13);
    expect(after.outstandingAmount).toBe("52190000000");
    expect(after.payments.at(-1)?.kind).toBe("INSTALLMENT");
  });
});

describe("edge states", () => {
  it("keeps the session when the wallet rejects the signature", async () => {
    const { sdk, wallet, store } = await harness();
    await login(sdk, wallet, "mock_buyer_a");
    const session = await sdk.prepareActivation(OPEN_OFFER_ID, { walletContext: await contextOf(wallet) });
    store.rejectNextSignature = true;
    await expect(wallet.signTx(session.unsignedTxCbor ?? "", true)).rejects.toMatchObject({ code: "WALLET_REJECTED" });
    const kept = await sdk.getTransactionSession(session.id);
    expect(kept.status).toBe("AWAITING_SIGNATURES");
    expect(kept.canSign).toBe(true);
  });

  it("reports insufficient funds, expiry, stale state and forbidden access", async () => {
    const { sdk, wallet, store } = await harness();
    await login(sdk, wallet, "mock_buyer_a");
    store.fault = "INSUFFICIENT_FUNDS";
    await expect(sdk.prepareActivation(OPEN_OFFER_ID, { walletContext: await contextOf(wallet) })).rejects.toMatchObject({
      code: "INSUFFICIENT_FUNDS",
    });

    const session = await sdk.prepareActivation(OPEN_OFFER_ID, { walletContext: await contextOf(wallet) });
    store.fault = "TRANSACTION_EXPIRED";
    const expired = await sdk.getTransactionSession(session.id);
    expect(expired.status).toBe("EXPIRED");
    expect((await sdk.getOffer(OPEN_OFFER_ID)).status).toBe("OPEN");

    store.fault = "STALE_STATE";
    await expect(sdk.quoteInstallment(DEMO_POSITION_ID)).rejects.toMatchObject({ code: "STALE_STATE" });
    await expect(sdk.quoteInstallment(DEMO_POSITION_ID)).resolves.toMatchObject({ installmentIndex: 13 });

    store.fault = "FORBIDDEN";
    await expect(sdk.getPosition(DEMO_POSITION_ID)).rejects.toMatchObject({ code: "FORBIDDEN" });

    await login(sdk, wallet, "mock_buyer_b");
    await expect(sdk.getOffer(OPEN_OFFER_ID)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(sdk.getPosition(DEMO_POSITION_ID)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("marks a cession stale when a payment confirms and blocks a second witness", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_buyer_a");
    const request = await sdk.createTransferRequest({
      positionId: DEMO_POSITION_ID,
      expectedRevision: "mock-utxo-001#0",
      newBuyerAddress: "mock_buyer_b",
      transferPrice: "35000000000",
    });
    const payment = await sdk.quoteInstallment(DEMO_POSITION_ID);
    let paying = await sdk.prepareInstallmentPayment(DEMO_POSITION_ID, {
      walletContext: await contextOf(wallet),
      expectedRevision: payment.revision,
    });
    await expect(sdk.submitWitnesses({ sessionId: paying.id, witnessesCbor: "nope" })).rejects.toBeInstanceOf(ProtocolError);
    paying = await sign(sdk, wallet, paying);
    await confirm(sdk, paying.id);
    expect((await sdk.getTransferRequest(request.id)).status).toBe("STALE");
    await expect(
      sdk.createTransferRequest({
        positionId: DEMO_POSITION_ID,
        expectedRevision: "mock-utxo-001#0",
        newBuyerAddress: "mock_buyer_b",
        transferPrice: "1000000",
      }),
    ).rejects.toMatchObject({ code: "STALE_STATE" });
  });

  it("lets the developer cancel only an open offer", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_developer");
    const cancelled = await sdk.cancelOffer(OPEN_OFFER_ID);
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.allowedActions).toEqual([]);
    await expect(sdk.cancelOffer("offer-demo-active")).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("persists shared demo state for the next reader", async () => {
    const storage = memoryStorage();
    const store = new DemoStore(storage, "shared");
    const first = new MockProtocolSDK(store);
    const firstWallet = new MockWalletAdapter(store);
    await store.ready;
    await login(first, firstWallet, "mock_developer");
    const file = new File(["contrato"], "contrato.txt", { type: "text/plain" });
    const document = await first.uploadDocument(file);
    await first.createOffer({
      propertyReference: "Torre Norte · 1A",
      buyerAddress: "mock_buyer_b",
      assetId: "demo-tusd",
      totalPrice: "3000000",
      downPayment: "1000000",
      installments: [{ amount: "2000000", dueDate: "2027-03-01" }],
      transferFeeBps: 100,
      contractDocumentId: document.id,
    });

    const secondStore = new DemoStore(storage, "shared");
    const second = new MockProtocolSDK(secondStore);
    const secondWallet = new MockWalletAdapter(secondStore);
    await secondStore.ready;
    await login(second, secondWallet, "mock_buyer_b");
    const offers = await second.getOffers();
    expect(offers.some((offer) => offer.propertyReference === "Torre Norte · 1A")).toBe(true);
    expect(offers.find((offer) => offer.propertyReference === "Torre Norte · 1A")?.allowedActions).toEqual(["START_ACTIVATION"]);
  });
});

describe("the issuer's own contracts", () => {
  it("answers what this account issued, not what it holds", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_developer");

    const issued = await sdk.getIssuedPositions();
    const held = await sdk.getPositions();

    // The developer issued the sample contracts and holds none of them, which
    // is exactly the case `getPositions` alone could not answer.
    expect(issued.length).toBeGreaterThan(0);
    expect(held).toEqual([]);
    expect(issued.every((position) => position.developerAddress === "mock_developer")).toBe(true);
    expect(issued.some((position) => position.id === DEMO_POSITION_ID)).toBe(true);
  });

  it("shows a buyer nothing they did not issue", async () => {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_buyer_a");

    const issued = await sdk.getIssuedPositions();
    const held = await sdk.getPositions();

    expect(issued).toEqual([]);
    expect(held.some((position) => position.id === DEMO_POSITION_ID)).toBe(true);
    expect(held.every((position) => position.holderAddress === "mock_buyer_a")).toBe(true);
  });

  it("refuses to answer without a session", async () => {
    const { sdk } = await harness();
    await expect(sdk.getIssuedPositions()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});

describe("the developer's listing link", () => {
  async function offerWith(url: string | undefined) {
    const { sdk, wallet } = await harness();
    await login(sdk, wallet, "mock_developer");
    const file = new File(["contrato"], "contrato.txt", { type: "text/plain" });
    const document = await sdk.uploadDocument(file);
    return sdk.createOffer({
      propertyReference: "Torre Sur · 3C",
      propertyUrl: url,
      buyerAddress: "mock_buyer_b",
      assetId: "demo-tusd",
      totalPrice: "3000000",
      downPayment: "1000000",
      installments: [{ amount: "2000000", dueDate: "2027-03-01" }],
      transferFeeBps: 100,
      contractDocumentId: document.id,
    });
  }

  it("keeps an https address as its own field", async () => {
    const offer = await offerWith("https://vistanorte.example/torre-sur-3c");
    expect(offer.propertyUrl).toBe("https://vistanorte.example/torre-sur-3c");
    // The reference stays the reference: the link is no longer smuggled into it.
    expect(offer.propertyReference).toBe("Torre Sur · 3C");
  });

  it("is optional", async () => {
    const offer = await offerWith(undefined);
    expect(offer.propertyUrl).toBeUndefined();
  });

  it("refuses an address that would downgrade the connection", async () => {
    await expect(offerWith("http://vistanorte.example/torre-sur-3c")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });

  it("refuses something that is not an address at all", async () => {
    await expect(offerWith("vistanorte.example")).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
});
