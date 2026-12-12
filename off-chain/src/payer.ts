import {
  Address,
  HexBlob,
  deserializeTxUnspentOutput,
  fromTxUnspentOutput,
} from "@meshsdk/core-cst";
import type { IFetcher, PayerSnapshotInput, UTxO } from "@meshsdk/core";

export type WalletContextInput = {
  networkId: number;
  changeAddress: string;
  usedAddresses: readonly string[];
  unusedAddresses: readonly string[];
  utxos: readonly string[];
  collateral: readonly string[];
};

export type ExternalPayerSnapshot = Omit<PayerSnapshotInput, "utxos"> & {
  readonly utxos: readonly UTxO[];
  readonly collateral: readonly UTxO[];
};

export function payerSnapshotFromWalletContext(
  context: WalletContextInput,
  authenticatedAddress: string,
): ExternalPayerSnapshot {
  if (context.networkId !== 0) {
    throw new Error("Payer wallet must be connected to Cardano Preprod");
  }
  const changeAddress = decodeAddress(context.changeAddress, "change address");
  if (changeAddress !== authenticatedAddress) {
    throw new Error("Wallet change address differs from the authenticated address");
  }
  const utxos = decodeUtxos(context.utxos, "UTxO");
  if (utxos.length === 0) throw new Error("Payer wallet has no UTxOs");
  const collateral = decodeUtxos(context.collateral, "collateral UTxO");
  if (collateral.length === 0) {
    throw new Error("Payer wallet has no collateral");
  }
  assertOwned(utxos, changeAddress, "UTxO");
  assertOwned(collateral, changeAddress, "collateral UTxO");
  for (const entry of collateral) {
    if (
      entry.output.amount.some(
        ({ unit, quantity }) => unit !== "lovelace" && BigInt(quantity) !== 0n,
      )
    ) {
      throw new Error("Collateral UTxOs must contain lovelace only");
    }
  }
  return { changeAddress, utxos, collateral };
}

export async function validatePayerSnapshotOnChain(
  payer: ExternalPayerSnapshot,
  preprodFetcher: IFetcher,
): Promise<ExternalPayerSnapshot> {
  const unique = new Map<string, UTxO>();
  for (const utxo of [...payer.utxos, ...payer.collateral]) {
    unique.set(`${utxo.input.txHash}#${utxo.input.outputIndex}`, utxo);
  }
  for (const expected of unique.values()) {
    const found = await preprodFetcher.fetchUTxOs(
      expected.input.txHash,
      expected.input.outputIndex,
    );
    const actual = found.find(
      ({ input }) =>
        input.txHash === expected.input.txHash &&
        input.outputIndex === expected.input.outputIndex,
    );
    if (!actual || !sameOutput(actual, expected)) {
      throw new Error(
        `Wallet UTxO ${expected.input.txHash}#${expected.input.outputIndex} is not an unspent Preprod output`,
      );
    }
  }
  return payer;
}

function decodeAddress(hex: string, label: string): string {
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(hex)) {
    throw new Error(`Wallet ${label} is not valid hexadecimal`);
  }
  try {
    const address = Address.fromBytes(HexBlob(hex.toLowerCase()));
    if (address.getNetworkId() !== 0) {
      throw new Error("wrong network");
    }
    return address.toBech32();
  } catch {
    throw new Error(`Wallet ${label} is not a valid Preprod address`);
  }
}

function decodeUtxos(values: readonly string[], label: string): UTxO[] {
  try {
    return values.flatMap((value) => {
      if (!/^(?:[0-9a-fA-F]{2})+$/.test(value)) throw new Error("bad hex");
      return [fromTxUnspentOutput(deserializeTxUnspentOutput(value))];
    });
  } catch {
    throw new Error(`Wallet ${label} cannot be decoded`);
  }
}

function assertOwned(
  utxos: readonly UTxO[],
  address: string,
  label: string,
): void {
  if (utxos.some((utxo) => utxo.output.address !== address)) {
    throw new Error(`Wallet supplied a foreign ${label}`);
  }
}

function sameOutput(left: UTxO, right: UTxO): boolean {
  if (
    left.output.address !== right.output.address ||
    left.output.dataHash !== right.output.dataHash ||
    left.output.plutusData !== right.output.plutusData ||
    left.output.scriptRef !== right.output.scriptRef ||
    left.output.scriptHash !== right.output.scriptHash
  ) {
    return false;
  }
  const amounts = (utxo: UTxO) =>
    new Map(utxo.output.amount.map(({ unit, quantity }) => [unit, quantity]));
  const leftAmounts = amounts(left);
  const rightAmounts = amounts(right);
  return (
    leftAmounts.size === rightAmounts.size &&
    [...leftAmounts].every(
      ([unit, quantity]) => rightAmounts.get(unit) === quantity,
    )
  );
}
