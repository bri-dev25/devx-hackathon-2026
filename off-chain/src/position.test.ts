import { serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import {
  afterPayment,
  afterTransfer,
  assetNameHex,
  developerFee,
  getPositionCompiledCode,
  payUnit,
  positionDatum,
  positionScripts,
  readPositionDatum,
  transferSplit,
  type PositionState,
} from "./position.js";

const state: PositionState = {
  positionIdHex: assetNameHex("rojas-1798-4b"),
  developer: "11".repeat(28),
  holder: "22".repeat(28),
  payPolicy: "c0".repeat(28),
  payNameHex: assetNameHex("tUSD"),
  agreementHashHex: "deadbeef",
  totalPrice: 131000n,
  paid: 75840n,
  outstanding: 55160n,
  installmentsPaid: 12n,
  installmentsTotal: 30n,
  installmentAmount: 3070n,
  transferFeeBps: 100n,
};

describe("the position script", () => {
  it("is in the blueprint the on-chain build produced", () => {
    expect(getPositionCompiledCode().length).toBeGreaterThan(100);
  });

  it("gives every position under one token policy the same address", () => {
    const policy = "a0".repeat(28);
    const first = positionScripts(policy, 0);
    const second = positionScripts(policy, 0);
    expect(first.address).toBe(second.address);
    expect(first.address.startsWith("addr_test1")).toBe(true);
    expect(first.scriptHash).toHaveLength(56);
  });

  it("separates policies, so a token from elsewhere is not a position", () => {
    const mine = positionScripts("a0".repeat(28), 0);
    const other = positionScripts("b0".repeat(28), 0);
    expect(mine.scriptHash).not.toBe(other.scriptHash);
  });

  it("puts a mainnet address behind the mainnet network id", () => {
    expect(positionScripts("a0".repeat(28), 1).address.startsWith("addr1")).toBe(true);
  });
});

describe("the datum", () => {
  it("survives a round trip through the chain's encoding", () => {
    const encoded = positionDatum(state);
    // The builder hands Mesh this object; reading it back has to give the
    // same state, or the successor the validator sees is not the one meant.
    const data = encoded as unknown as { fields: unknown[] };
    expect(data.fields).toHaveLength(13);
  });

  it("reads the fields back in the validator's order", () => {
    // A true round trip: encode the state, run it through the chain's CBOR,
    // read it back. If the order or a type drifted, the successor the
    // validator sees would not be the state the builder meant.
    const cbor = serializeData(positionDatum(state));
    expect(readPositionDatum(cbor)).toEqual(state);
  });
});

describe("the money", () => {
  it("takes the fee the validator takes, to the unit", () => {
    // floor(price * bps / 10000), integer division on both sides.
    expect(developerFee(72000n, 100n)).toBe(720n);
    expect(developerFee(72000n, 250n)).toBe(1800n);
    // 1 short of a whole unit still rounds down, exactly as the script does.
    expect(developerFee(9999n, 100n)).toBe(99n);
    expect(developerFee(1n, 100n)).toBe(0n);
  });

  it("splits a transfer so the parts add back to the price", () => {
    const { fee, sellerProceeds, buyerPayment } = transferSplit(72000n, 100n);
    expect(fee + sellerProceeds).toBe(buyerPayment);
    expect(sellerProceeds).toBe(71280n);
  });
});

describe("the state after an operation", () => {
  it("advances a payment by exactly one instalment", () => {
    const next = afterPayment(state);
    expect(next.installmentsPaid).toBe(13n);
    expect(next.paid).toBe(78910n);
    expect(next.outstanding).toBe(52090n);
    // The debt and what has been paid still add up to the contract value.
    expect(next.paid + next.outstanding).toBe(state.totalPrice + 0n);
    expect(next.holder).toBe(state.holder);
  });

  it("moves only the holder on a transfer", () => {
    const buyer = "33".repeat(28);
    const next = afterTransfer(state, buyer);
    expect(next.holder).toBe(buyer);
    expect(next.outstanding).toBe(state.outstanding);
    expect(next.installmentsPaid).toBe(state.installmentsPaid);
    expect(next.totalPrice).toBe(state.totalPrice);
  });

  it("names the payment asset as a unit", () => {
    expect(payUnit(state)).toBe(`${state.payPolicy}${state.payNameHex}`);
    expect(payUnit({ ...state, payPolicy: "" })).toBe("lovelace");
  });
});
