import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState } from "../store/schema.js";
import { Reconciler } from "./reconciler.js";

it.each(["block", "slot"])("recovers an activation using its %s after observing the exact position output", async (source) => {
  const dir = await mkdtemp(join(tmpdir(), "protocol-reconcile-"));
  try {
    const repository = new JsonRepository(join(dir, "state.json"), emptyProtocolState);
    const txHash = "ba".repeat(32);
    const output = { address: "position-script", unit: "position-token", datum: "00", outputIndex: 1 };
    await repository.update((state) => {
      state.transactionSessions.session = {
        id: "session", referenceId: "offer", status: "SUBMISSION_UNKNOWN", txBodyHash: txHash,
        activation: { output },
      };
      state.offers.offer = {
        id: "offer", status: "ACTIVATING", transactionSessionId: "session",
        downPayment: "2", totalPrice: "5", installments: [{ amount: "3", dueDate: "2027-01-01" }],
      };
    });
    let datum = "01";
    const fetchTxInfo = vi.fn(async () => (source === "block" ? { block: "block" } : { slot: "123" }) as never);
    const devnetSlotTime = vi.fn(() => 1_800_000_000_000);
    const reconciler = new Reconciler(repository, {
      fetchAddressUTxOs: async () => [{
        input: { txHash, outputIndex: 1 },
        output: { address: output.address, amount: [{ unit: output.unit, quantity: "1" }], plutusData: datum },
      }],
      fetchTxInfo,
      fetchBlockInfo: async () => ({ time: 1_800_000_000 }) as never,
    }, source === "slot" ? devnetSlotTime : undefined);
    await reconciler.reconcile("session");
    expect(fetchTxInfo).not.toHaveBeenCalled();
    expect((await repository.read()).positions).toEqual({});
    datum = "00";
    await reconciler.reconcile("session");
    await reconciler.reconcile("session");
    const state = await repository.read();
    expect(state.offers.offer).toMatchObject({ status: "ACTIVE", positionId: "offer" });
    expect(state.transactionSessions.session).toMatchObject({ status: "CONFIRMED", txHash });
    expect(state.positions.offer).toMatchObject({
      position: {
        revision: `${txHash}#1`, paidAmount: "2", outstandingAmount: "3",
        payments: [{ paidAt: new Date(1_800_000_000_000).toISOString() }],
      },
    });
    if (source === "slot") expect(devnetSlotTime).toHaveBeenCalledWith(123);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
