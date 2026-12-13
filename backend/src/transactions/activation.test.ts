import { describe, expect, it, vi } from "vitest";
import { signingDeadline, type PositionNetwork } from "./activation.js";

describe("signingDeadline", () => {
  const devnet: PositionNetwork = {
    name: "devnet",
    networkId: 0,
    slotConfig: { zeroTime: 0, zeroSlot: 0, slotLength: 1_000, epochLength: 600 },
  };

  it("bounds the local deadline from the indexed tip", async () => {
    const provider = { get: vi.fn().mockResolvedValue({ time: 1_800_000_000 }) };
    await expect(signingDeadline(devnet, provider)).resolves.toEqual(new Date(1_800_000_090_000));
    expect(provider.get).toHaveBeenCalledWith("blocks/latest");
  });

  it("rejects a missing devnet clock", async () => {
    await expect(signingDeadline(devnet, { get: async () => ({}) }))
      .rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});
