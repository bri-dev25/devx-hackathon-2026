import { describe, expect, it } from "vitest";

import {
  CborSet,
  Address,
  Ed25519PrivateKey,
  Ed25519PrivateNormalKeyHex,
  HexBlob,
  Transaction,
  TransactionBody,
  TransactionId,
  TransactionInput,
  TransactionOutput,
  TransactionWitnessSet,
  Value,
  VkeyWitness,
  buildEnterpriseAddress,
} from "@meshsdk/core-cst";

import { MeshTransactionWitnessEngine } from "./witnesses.js";

describe("MeshTransactionWitnessEngine", () => {
  it("rejects malformed transactions and witness CBOR", async () => {
    const engine = new MeshTransactionWitnessEngine();
    expect(() => engine.bodyHash("00")).toThrow();
    await expect(engine.merge("00", "00")).rejects.toBeDefined();
  });

  it("cryptographically verifies witnesses and refuses one for another body", async () => {
    const engine = new MeshTransactionWitnessEngine();
    const fixture = signedFixture(170_000n);
    const merged = await engine.merge(fixture.tx, fixture.witnesses);
    expect(merged.bodyHash).toBe(fixture.bodyHash);
    expect(merged.signedKeyHashes).toEqual([fixture.paymentKeyHash]);

    const anotherBody = signedFixture(170_001n);
    await expect(
      engine.merge(anotherBody.tx, fixture.witnesses),
    ).rejects.toBeDefined();
  });
});

function signedFixture(fee: bigint) {
  const key = Ed25519PrivateKey.fromNormalHex(
    Ed25519PrivateNormalKeyHex("11".repeat(32)),
  );
  const publicKey = key.toPublic();
  const paymentKeyHash = publicKey.hash().hex();
  const address = buildEnterpriseAddress(0, paymentKeyHash).toAddress().toBech32();
  const input = new TransactionInput(TransactionId("aa".repeat(32)), 0n);
  const inputs = CborSet.fromCore([input.toCore()], TransactionInput.fromCore);
  const output = new TransactionOutput(
    Address.fromBech32(address) as never,
    new Value(2_000_000n as never),
  );
  const body = new TransactionBody(inputs, [output], fee as never);
  const witnessSet = new TransactionWitnessSet();
  const tx = new Transaction(body, witnessSet).toCbor();
  const bodyHash = body.hash();
  const signature = key.sign(HexBlob(bodyHash));
  const witness = new VkeyWitness(publicKey.hex(), signature.hex());
  const witnesses = new TransactionWitnessSet();
  witnesses.setVkeys(
    CborSet.fromCore([witness.toCore()], VkeyWitness.fromCore),
  );
  return {
    tx,
    bodyHash,
    paymentKeyHash,
    witnesses: witnesses.toCbor(),
  };
}
