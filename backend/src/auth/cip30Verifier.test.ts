import { describe, expect, it } from "vitest";

import { CardanoFoundationCip30Verifier } from "./cip30Verifier.js";

const stakeFixture = {
  address:
    "addr1qxtu4w2rq2mdguw4fkms2ge4m070nq8cmlyjfhghwlh8sjscnp7pvysxn4qgpg8ty3uzpjuc0l4gr0w74t7ag8uev2qseuyw6u",
  key: "a4010103272006215820b89526fd6bf4ba737c55ea90670d16a27f8de6cc1982349b3b676705a2f420c6",
  message: "Augusta Ada King, Countess of Lovelace",
  signature:
    "84582aa201276761646472657373581de118987c1612069d4080a0eb247820cb987fea81bddeaafdd41f996281a166686173686564f458264175677573746120416461204b696e672c20436f756e74657373206f66204c6f76656c61636558401712458b19f606b322982f6290c78529a235b56c0f1cec4f24b12a8660b40cd37f4c5440a465754089c462ed4b0d613bffaee3d1833516569fda4852f42a4a0f",
};

const fixture = {
  address: "addr1v9ux8dwy800s5pnq327g9uzh8f2fw98ldytxqaxumh3e8kqumfr6d",
  message: "Hello world",
  key: "a4010103272006215820755b017578b701dc9ddd4eaee67015b4ca8baf66293b7b1d204df426c0ceccb9",
  signature: "84582aa201276761646472657373581d617863b5c43bdf0a06608abc82f0573a549714ff69166074dcdde393d8a166686173686564f44b48656c6c6f20776f726c645840fc58155f0cee05bc00e7299af1df1f159ac82a46a055786b259657934eff346eec81349d4678ceabc79f213c66a2bdbfd4ea5d9ebdc630bee5ac9cce75cfc001",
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

  it("requires the payment credential even when the stake credential matches", () => {
    expect(verifier.verify(stakeFixture)).toBe(false);
  });
});
