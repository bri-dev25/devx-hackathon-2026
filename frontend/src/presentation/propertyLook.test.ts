import { describe, expect, it } from "vitest";

import { DEMO_POSITION_ID } from "../demo/actors";
import { DemoStore, memoryStorage } from "../demo/store";
import { propertyProfile } from "../lib/properties";
import { MockProtocolSDK } from "../protocol/mockProtocolSdk";
import { MockWalletAdapter } from "../wallet/mockWalletAdapter";

describe("property presentation", () => {
  it("uses the published Buenos Aires addresses and local photographs", () => {
    const rojas = propertyProfile("Rojas 1798 · Villa Crespo");
    const besares = propertyProfile("Besares 2300 · Núñez");
    const rivera = propertyProfile("Dr. Pedro Ignacio Rivera 2900 · Belgrano");
    const caballito = propertyProfile("Fragata Sarmiento 62 · Caballito");

    expect(rojas.mapsQuery).toBe("Rojas 1798, Villa Crespo, Buenos Aires");
    expect(rojas.photo).toBe("/images/belgrano-gardens.jpg");
    expect(rojas.listingUrl).toContain("remax.com.ar");
    expect(rojas.delivery.es).toBe("Julio 2028");

    expect(besares.mapsQuery).toBe("Besares y Vuelta de Obligado, Núñez, Buenos Aires");
    expect(besares.photo.startsWith("/images/")).toBe(true);

    expect(rivera.street).toBe("Dr. Pedro Ignacio Rivera 2900");
    expect(rivera.source.es).toBe("RE/MAX Platino");
    expect(caballito.street).toBe("Fragata Sarmiento 62");
    expect(caballito.source.es).toContain("RE/MAX Urbana");
    expect(JSON.stringify(rojas)).not.toMatch(/Briones|Grupo/);
  });

  it("shows only daylight photographs", () => {
    // The brief asks for bright, contemporary architecture. palermo-residence.jpg
    // is a dusk shot — dark facade, blue-hour sky — so it is out of rotation until
    // daylight replacements land. See frontend/DESIGN.md.
    const profiles = [
      propertyProfile("Rojas 1798 · Villa Crespo"),
      propertyProfile("Besares 2300 · Núñez"),
      propertyProfile("Dr. Pedro Ignacio Rivera 2900 · Belgrano"),
      propertyProfile("Fragata Sarmiento 62 · Caballito"),
      propertyProfile("Sin referencia"),
    ];
    for (const profile of profiles) {
      expect(profile.photo).not.toContain("palermo-residence");
      expect(profile.photo.startsWith("/images/")).toBe(true);
    }
  });

  it("quotes no contract term the protocol does not model", () => {
    // Contract v2.1 has fixed instalments: no CAC indexation, no semi-annual
    // top-ups (docs/DECISIONS.md D09). Listing marketing must not imply otherwise.
    const profiles = [
      propertyProfile("Rojas 1798 · Villa Crespo"),
      propertyProfile("Besares 2300 · Núñez"),
      propertyProfile("Dr. Pedro Ignacio Rivera 2900 · Belgrano"),
      propertyProfile("Fragata Sarmiento 62 · Caballito"),
    ];
    for (const profile of profiles) {
      expect(JSON.stringify(profile)).not.toMatch(/CAC|refuerzo|top-up/i);
    }
  });

  it("carries no money beyond the reference asking price", () => {
    // Everything a holder owes or has paid comes from the SDK, never from here.
    const profile = propertyProfile("Rojas 1798 · Villa Crespo");
    expect(Object.keys(profile).sort()).toEqual(
      ["delivery", "listed", "listingUrl", "mapsQuery", "name", "photo", "source", "specs", "street"],
    );
  });
});

describe("demo listings", () => {
  it("seeds Rojas with the anticipo and 12 paid installments", async () => {
    const store = new DemoStore(memoryStorage(), `listings-${crypto.randomUUID()}`);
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
    expect(position.propertyReference).toBe("Rojas 1798 · Villa Crespo");
    expect(position.paidInstallments).toBe(12);
    expect(position.totalInstallments).toBe(30);
    expect(position.paidAmount).toBe("75840000000");
    expect(position.nextInstallment?.index).toBe(13);
    expect(position.nextInstallment?.amount).toBe("3070000000");
  });
});
