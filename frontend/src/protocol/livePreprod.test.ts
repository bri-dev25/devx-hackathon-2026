import { describe, expect, it } from "vitest";
import { LiveProtocolSDK, paymentKeyHashOf } from "./liveProtocolSdk";

const SCRIPT = "addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej";
const POLICY = "9e4f5a16a9b5f0e773dba7ccb2705edeb8bda5c6bab5adcd1fd3734b";
const DEV_PKH = "ef7176c6ccc0d368e0c8a10d424671d01adf6a6863e791dde7f68938";
const HOLDER_PKH = "5d135e5c965f74155b18d02b7226c91df7a03d58e053f2746b1f7fc1";

async function signedInAs(pkh: string) {
  const sdk = new LiveProtocolSDK(SCRIPT, POLICY);
  const challenge = await sdk.requestAuthChallenge("00" + pkh + "00".repeat(28), 0);
  await sdk.verifyAuth({ challengeId: challenge.id } as never);
  return sdk;
}

describe("the live protocol, against Preprod", () => {
  it("reads the contract the developer issued", async () => {
    const sdk = await signedInAs(DEV_PKH);
    const issued = await sdk.getIssuedPositions();
    expect(issued.length).toBeGreaterThan(0);
    const rojas = issued.find((p) => p.id === "ROJAS1798-4B")!;
    expect(rojas).toBeTruthy();
    expect(rojas.developerAddress).toBe(DEV_PKH);
    expect(rojas.holderAddress).toBe(HOLDER_PKH);
    expect(rojas.totalPrice).toBe("131000000");
    expect(rojas.outstandingAmount).toBe("56000000");
    expect(rojas.paidInstallments).toBe(12);
    expect(rojas.totalInstallments).toBe(30);
    expect(rojas.asset.symbol).toBe("tADA");
    expect(rojas.revision).toMatch(/^[0-9a-f]{64}#\d+$/);
    // The developer issued it; they do not hold it.
    expect(await sdk.getPositions()).toEqual([]);
  }, 30000);

  it("shows the holder the same contract as theirs", async () => {
    const sdk = await signedInAs(HOLDER_PKH);
    const held = await sdk.getPositions();
    expect(held.some((p) => p.id === "ROJAS1798-4B")).toBe(true);
    expect(await sdk.getIssuedPositions()).toEqual([]);
    const full = await sdk.getPosition("ROJAS1798-4B");
    expect(full.installments).toHaveLength(30);
    expect(full.installments.filter((i) => i.status === "PAID")).toHaveLength(12);
    expect(full.nextInstallment?.amount).toBe("3000000");
  }, 30000);

  it("refuses to read without a session", async () => {
    const sdk = new LiveProtocolSDK(SCRIPT, POLICY);
    await expect(sdk.getPositions()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("takes the payment key hash out of a CIP-30 address", () => {
    expect(paymentKeyHashOf("00" + DEV_PKH + "ff".repeat(28))).toBe(DEV_PKH);
  });
});
