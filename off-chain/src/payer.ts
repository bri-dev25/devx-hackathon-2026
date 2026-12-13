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
    const fallback = utxos.filter(({ output }) => output.amount.length === 1 &&
      output.amount[0].unit === "lovelace" && BigInt(output.amount[0].quantity) >= 5_000_000n)
      .sort((left, right) => Number(BigInt(left.output.amount[0].quantity) - BigInt(right.output.amount[0].quantity)))[0];
    if (utxos.length > 1 && fallback) collateral.push(fallback);
  }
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
  refreshSpentOutputs = false,
): Promise<ExternalPayerSnapshot> {
  const found = await preprodFetcher.fetchAddressUTxOs(payer.changeAddress);
  for (const expected of [...payer.utxos, ...payer.collateral]) {
    const actual = found.find(
      ({ input }) =>
        input.txHash === expected.input.txHash &&
        input.outputIndex === expected.input.outputIndex,
    );
    if (!actual) {
      if (refreshSpentOutputs) continue;
      throw new Error(
        `Wallet UTxO ${expected.input.txHash}#${expected.input.outputIndex} is absent from the current network snapshot`,
      );
    }
    const difference = outputDifference(actual, expected);
    if (difference) throw new Error(`Wallet UTxO differs from the current network snapshot: ${difference}`);
  }
  if (refreshSpentOutputs) {
    const utxos = found.filter(({ output }) => output.address === payer.changeAddress);
    const eligible = utxos.filter(({ output }) => output.amount.length === 1 &&
      output.amount[0].unit === "lovelace" && BigInt(output.amount[0].quantity) >= 5_000_000n);
    const selected = eligible.find(({ input }) => payer.collateral.some((entry) =>
      entry.input.txHash === input.txHash && entry.input.outputIndex === input.outputIndex)) ??
      eligible.sort((left, right) => Number(BigInt(left.output.amount[0].quantity) - BigInt(right.output.amount[0].quantity)))[0];
    if (utxos.length < 2 || !selected) throw new Error("Payer wallet has no collateral");
    return { ...payer, utxos, collateral: [selected] };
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

function outputDifference(left: UTxO, right: UTxO): string | undefined {
  for (const field of ["address", "dataHash", "plutusData", "scriptRef", "scriptHash"] as const) {
    if ((left.output[field] ?? undefined) !== (right.output[field] ?? undefined)) return field;
  }
  const amounts = (utxo: UTxO) =>
    new Map(utxo.output.amount.map(({ unit, quantity }) => [unit, quantity]));
  const leftAmounts = amounts(left);
  const rightAmounts = amounts(right);
  if (leftAmounts.size !== rightAmounts.size ||
    ![...leftAmounts].every(
      ([unit, quantity]) => rightAmounts.get(unit) === quantity,
    )) return "amount";
}
