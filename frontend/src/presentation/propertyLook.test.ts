import { describe, expect, it } from "vitest";

import { DEMO_POSITION_ID } from "../demo/actors";
import { DemoStore, memoryStorage } from "../demo/store";
import { MockProtocolSDK } from "../protocol/mockProtocolSdk";
import { MockWalletAdapter } from "../wallet/mockWalletAdapter";
import { propertyLook } from "./propertyLook";
import { SHOWCASE, showcaseNextDue } from "./showcase";

describe("property presentation", () => {
  it("enriches the demo fixtures without inventing a developer brand", () => {
    const palermo = propertyLook("Palermo Residence · 4B");
    const belgrano = propertyLook("Belgrano Gardens · 3C");
    const unknown = propertyLook("Torre Norte · 1A");

    expect(palermo.image).toBe("/buildings/palermo.svg");
    expect(palermo.map.startsWith("/maps/")).toBe(true);
    expect(palermo.neighborhood).toBe("Palermo");
    expect(palermo.rooms).toBe(2);
    expect(palermo.floor).toBe(4);

    expect(belgrano.image).toBe("/buildings/belgrano.svg");
    expect(belgrano.floor).toBe(3);
    expect(belgrano.rooms).toBe(3);

    expect(unknown.image).toBe("/buildings/generic.svg");
    expect(unknown.rooms).toBeNull();
    expect(unknown.address).toBeNull();
    expect(unknown.floor).toBe(1);
    expect(JSON.stringify(unknown)).not.toMatch(/Briones|Grupo/);
    expect(JSON.stringify(palermo)).not.toMatch(/Briones|Grupo/);
  });
});

describe("demo showcase", () => {
  it("matches the seeded Palermo position", async () => {
    const store = new DemoStore(memoryStorage(), `showcase-${crypto.randomUUID()}`);
    const sdk = new MockProtocolSDK(store);
    const wallet = new MockWalletAdapter(store);
    await store.ready;
    await wallet.setActor("mock_buyer_a");
    await wallet.connect("demo");
    const context = await wallet.getContext();
    const challenge = await sdk.requestAuthChallenge(context.changeAddress, context.networkId);
    const proof = await wallet.signData(challenge.addressHex, challenge.payloadHex);
    await sdk.verifyAuth({ challengeId: challenge.id, signature: proof.signature, key: proof.key });
    const position = await sdk.getPosition(DEMO_POSITION_ID);
    expect(position.propertyReference).toBe(SHOWCASE.propertyReference);
    expect(position.paidAmount).toBe(SHOWCASE.paidAmount);
    expect(position.outstandingAmount).toBe(SHOWCASE.outstandingAmount);
    expect(position.paidInstallments).toBe(SHOWCASE.paidInstallments);
    expect(position.totalInstallments).toBe(SHOWCASE.totalInstallments);
    expect(position.nextInstallment?.dueDate).toBe(showcaseNextDue());
  });
});
