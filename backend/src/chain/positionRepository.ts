import type { PositionProvider } from "devx-hackathon-2026-off-chain";
import { sameDatum, type PositionOutput } from "../transactions/activation.js";

export type ChainOutput = Awaited<ReturnType<PositionProvider["fetchAddressUTxOs"]>>[number];

export function revisionOf(txHash: string, outputIndex: number): string {
  return `${txHash}#${outputIndex}`;
}

export async function currentPositionOutput(
  provider: Pick<PositionProvider, "fetchAddressUTxOs">,
  expected: PositionOutput,
): Promise<ChainOutput | undefined> {
  const matches = (await provider.fetchAddressUTxOs(expected.address, expected.unit))
    .filter(({ output }) => output.address === expected.address &&
      output.amount.some(({ unit, quantity }) => unit === expected.unit && quantity === "1"));
  return matches.length === 1 ? matches[0] : undefined;
}

export function matchesPositionOutput(
  observed: Awaited<ReturnType<typeof currentPositionOutput>>,
  expected: PositionOutput,
  txHash: string,
): boolean {
  return !!observed?.output.plutusData &&
    observed.input.txHash === txHash &&
    observed.input.outputIndex === expected.outputIndex &&
    sameDatum(observed.output.plutusData, expected.datum);
}
