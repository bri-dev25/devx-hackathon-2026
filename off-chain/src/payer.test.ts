import {
  Address,
  HexBlob,
  toTxUnspentOutput,
} from "@meshsdk/core-cst";
import type { UTxO } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import {
  payerSnapshotFromWalletContext,
  validatePayerSnapshotOnChain,
} from "./payer.js";

const addressHex =
  "0097cab94302b6d471d54db7052335dbfcf980f8dfc924dd1777ee784a18987c1612069d4080a0eb247820cb987fea81bddeaafdd41f996281";
const address = Address.fromBytes(HexBlob(addressHex)).toBech32();
const foreignHex = `00${"44".repeat(28)}${"55".repeat(28)}`;
const foreignAddress = Address.fromBytes(HexBlob(foreignHex)).toBech32();

function cborUtxo(owner = address, assets = [{ unit: "lovelace", quantity: "10000000" }]): string {
  const utxo: UTxO = {
    input: { txHash: "aa".repeat(32), outputIndex: 0 },
    output: { address: owner, amount: assets },
  };
  return toTxUnspentOutput(utxo).toCbor();
}

function context() {
  const spendable = cborUtxo();
  return {
    networkId: 0,
    changeAddress: addressHex,
    usedAddresses: [addressHex],
    unusedAddresses: [],
    utxos: [spendable],
    collateral: [spendable],
  };
}

describe("payerSnapshotFromWalletContext", () => {
  it("decodes a Preprod CIP-30 snapshot without reading wallet state again", () => {
    const payer = payerSnapshotFromWalletContext(context(), address);
    expect(payer.changeAddress).toBe(address);
    expect(payer.utxos).toHaveLength(1);
    expect(payer.collateral).toHaveLength(1);
    expect(payer.utxos[0]?.output.address).toBe(address);
  });

  it("rejects wrong network or an account-changed address", () => {
    expect(() =>
      payerSnapshotFromWalletContext({ ...context(), networkId: 1 }, address),
    ).toThrow(/Preprod/);
    expect(() =>
      payerSnapshotFromWalletContext(context(), foreignAddress),
    ).toThrow(/authenticated address/);
  });

  it("rejects malformed or foreign UTxOs", () => {
    expect(() =>
      payerSnapshotFromWalletContext({ ...context(), utxos: ["not-cbor"] }, address),
    ).toThrow(/UTxO/);
    expect(() =>
      payerSnapshotFromWalletContext(
        { ...context(), utxos: [cborUtxo(foreignAddress)] },
        address,
      ),
    ).toThrow(/foreign/);
  });

  it("requires pure-lovelace collateral owned by the authenticated payer", () => {
    expect(() =>
      payerSnapshotFromWalletContext({ ...context(), collateral: [] }, address),
    ).toThrow(/collateral/);
    expect(() =>
      payerSnapshotFromWalletContext(
        {
          ...context(),
          collateral: [
            cborUtxo(address, [
              { unit: "lovelace", quantity: "10000000" },
              { unit: `${"11".repeat(28)}01`, quantity: "1" },
            ]),
          ],
        },
        address,
      ),
    ).toThrow(/lovelace/);
  });

  it("checks every claimed output against the configured Preprod provider", async () => {
    const payer = payerSnapshotFromWalletContext(context(), address);
    const fetcher = {
      fetchAddressUTxOs: async () => payer.utxos.map((utxo) => ({
        ...utxo,
        // Blockfrost-compatible providers may return null for absent scripts.
        output: { ...utxo.output, scriptHash: null },
      })),
    } as never;
    await expect(validatePayerSnapshotOnChain(payer, fetcher)).resolves.toBe(payer);
    await expect(
      validatePayerSnapshotOnChain(payer, {
        fetchAddressUTxOs: async () => [],
      } as never),
    ).rejects.toThrow(/absent from the current network snapshot/);
  });
});
