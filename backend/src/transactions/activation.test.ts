import { describe, expect, it, vi } from "vitest";
import { signingDeadline } from "./activation.js";

describe("signingDeadline", () => {
  it("bounds the local deadline from the indexed tip", async () => {
    const provider = { fetchLatestBlock: vi.fn().mockResolvedValue({ time: 1_800_000_000, slot: "30" }) };
    await expect(signingDeadline(provider)).resolves.toEqual({ slot: 1230, expiresAt: new Date(1_800_001_200_000) });
  });

  it("rejects a missing devnet clock", async () => {
    await expect(signingDeadline({ fetchLatestBlock: vi.fn().mockResolvedValue({}) }))
      .rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});
