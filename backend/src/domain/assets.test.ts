import { describe, expect, it } from "vitest";

import { loadPaymentAsset } from "./assets.js";

describe("loadPaymentAsset", () => {
  it("provides the documented configurable tUSD test asset", () => {
    expect(loadPaymentAsset({})).toEqual({
      id: "demo-tusd",
      symbol: "tUSD",
      decimals: 6,
    });
    expect(loadPaymentAsset({ PAYMENT_ASSET_ID: "abc.74555344" })).toEqual({
      id: "abc.74555344",
      symbol: "tUSD",
      decimals: 6,
    });
  });

  it("rejects blank asset identifiers", () => {
    expect(() => loadPaymentAsset({ PAYMENT_ASSET_ID: " " })).toThrow(
      /PAYMENT_ASSET_ID/,
    );
  });
});
