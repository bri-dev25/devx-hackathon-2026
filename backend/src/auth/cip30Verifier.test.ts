import { describe, expect, it } from "vitest";

import { CardanoFoundationCip30Verifier } from "./cip30Verifier.js";

const fixture = {
  address:
    "addr1qxtu4w2rq2mdguw4fkms2ge4m070nq8cmlyjfhghwlh8sjscnp7pvysxn4qgpg8ty3uzpjuc0l4gr0w74t7ag8uev2qseuyw6u",
  key: "a4010103272006215820b89526fd6bf4ba737c55ea90670d16a27f8de6cc1982349b3b676705a2f420c6",
  message: "Augusta Ada King, Countess of Lovelace",
  signature:
    "84582aa201276761646472657373581de118987c1612069d4080a0eb247820cb987fea81bddeaafdd41f996281a166686173686564f458264175677573746120416461204b696e672c20436f756e74657373206f66204c6f76656c61636558401712458b19f606b322982f6290c78529a235b56c0f1cec4f24b12a8660b40cd37f4c5440a465754089c462ed4b0d613bffaee3d1833516569fda4852f42a4a0f",
};

describe("CardanoFoundationCip30Verifier", () => {
  const verifier = new CardanoFoundationCip30Verifier();

  it("accepts a captured CIP-30 COSE signature bound to its payload and address", () => {
    expect(verifier.verify(fixture)).toBe(true);
  });

  it("rejects a different payload or address", () => {
    expect(verifier.verify({ ...fixture, message: `${fixture.message}!` })).toBe(false);
    expect(
      verifier.verify({
        ...fixture,
        address:
          "addr1qykeu08ymqftykmddg8fuc2d78huz8aa48afk00twn7ye65zq5rvkr89ftn4tvj39dk0xxzk6un9apujewr2lj2wppeqxsygwc",
      }),
    ).toBe(false);
  });

  it("treats malformed CBOR as an invalid signature", () => {
    expect(verifier.verify({ ...fixture, signature: "not-cbor" })).toBe(false);
    expect(verifier.verify({ ...fixture, key: "00" })).toBe(false);
  });
});
