import { describe, expect, it } from "vitest";

import {
  formatAmount,
  formatAmountDisplay,
  formatFeeBps,
  isRounded,
  parseFeePercent,
  parseMajorUnits,
  ratioPercent,
  sumAmounts,
} from "./money";
import { buildEqualInstallments } from "./schedule";
import { addMonths } from "./dates";
import { parseCardanoValue } from "./cbor";

describe("money", () => {
  it("formats smallest units without floating point", () => {
    expect(formatAmount("100000000000", 6)).toBe("100.000");
    expect(formatAmount("2000000000", 6)).toBe("2.000");
    expect(formatAmount("350000000", 6)).toBe("350");
    expect(formatAmount("34650000000", 6)).toBe("34.650");
    expect(formatAmount("180000", 6)).toBe("0,18");
  });

  it("parses major units with comma decimals and grouped thousands", () => {
    expect(parseMajorUnits("100000", 6)).toBe("100000000000");
    expect(parseMajorUnits("100.000", 6)).toBe("100000000000");
    expect(parseMajorUnits("100.000,50", 6)).toBe("100000500000");
    expect(parseMajorUnits("2000,5", 6)).toBe("2000500000");
    expect(parseMajorUnits("1.000.000", 6)).toBe("1000000000000");
    expect(parseMajorUnits("0,0000001", 6)).toBeNull();
    expect(parseMajorUnits("-1", 6)).toBeNull();
  });

  it("keeps the contractual sum in integers", () => {
    const schedule = buildEqualInstallments({
      totalPrice: "100000000000",
      downPayment: "20000000000",
      count: 40,
      firstDueDate: "2027-02-01",
    });
    expect(schedule.ok).toBe(true);
    if (!schedule.ok) return;
    expect(schedule.installments).toHaveLength(40);
    expect(schedule.installments[0]).toEqual({ amount: "2000000000", dueDate: "2027-02-01" });
    expect(sumAmounts([ "20000000000", ...schedule.installments.map((item) => item.amount) ])).toBe("100000000000");
    expect(ratioPercent("40000000000", "100000000000")).toBe(40);
  });

  it("caps displayed decimals at two without touching the exact value", () => {
    // The bug this guards: a six-decimal asset printed "113.304,999994".
    expect(formatAmount("113304999994", 6)).toBe("113.304,999994");
    expect(formatAmountDisplay("113304999994", 6)).toBe("113.305");
    expect(formatAmountDisplay("113304994000", 6)).toBe("113.304,99");
    expect(formatAmountDisplay("75840000000", 6)).toBe("75.840");
    expect(formatAmountDisplay("2500000", 6)).toBe("2,5");

    // English swaps the separators, so a thousand never reads as a decimal.
    expect(formatAmountDisplay("113304999994", 6, "en")).toBe("113,305");

    // Rounding is half-up, in integers.
    expect(formatAmountDisplay("1005000", 6)).toBe("1,01");
    expect(formatAmountDisplay("1004999", 6)).toBe("1");

    expect(isRounded("113304999994", 6)).toBe(true);
    expect(isRounded("75840000000", 6)).toBe(false);
  });

  it("parses fee percent into basis points", () => {
    expect(parseFeePercent("1")).toBe(100);
    expect(parseFeePercent("1,5")).toBe(150);
    expect(parseFeePercent("100,01")).toBeNull();
    expect(formatFeeBps(100)).toBe("1%");
    expect(formatFeeBps(150)).toBe("1,50%");
  });

  it("clamps month ends", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
  });
});

describe("cbor balance", () => {
  it("reads an ada-only value", () => {
    expect(parseCardanoValue("1a000f4240")).toEqual({ lovelace: "1000000", assets: [] });
  });

  it("reads a multiasset value", () => {
    const policy = "ab".repeat(28);
    const hex = `821a004c4b40a1581c${policy}a1435553441903e8`;
    expect(parseCardanoValue(hex)).toEqual({
      lovelace: "5000000",
      assets: [{ assetId: `${policy}555344`, amount: "1000" }],
    });
  });
});
