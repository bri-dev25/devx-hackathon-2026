import { deserializeAddress, type UTxO } from "@meshsdk/core";
import { deserializeTx } from "@meshsdk/core-cst";

import {
  buildPayInstallment,
  buildTransfer,
  buildActivate,
  positionScripts,
  readPositionDatum,
  type BuilderDeps,
  type ActivateInput,
  type PayInstallmentInput,
  type TransferInput,
} from "./position.js";

export type DeployedPosition = {
  idPolicy: string;
  idHex: string;
  expectedRevision: string;
};

export async function prepareDeployedActivation(deps: BuilderDeps, input: ActivateInput) {
  const result = await buildActivate(deps, input);
  return { ...summarize(result.txHex), policyId: result.policyId, address: result.scriptAddress };
}

/** Resolve the position from the deployed script and compare the quoted revision. */
export async function readDeployedPosition(deps: BuilderDeps, request: DeployedPosition) {
  const { address } = positionScripts(request.idPolicy, deps.networkId);
  const unit = request.idPolicy + request.idHex;
  const entries = await deps.provider.fetchAddressUTxOs(address, unit);
  const position = entries.find((entry) => entry.output.amount.some(
    (asset) => asset.unit === unit && asset.quantity === "1",
  ));
  if (!position?.output.plutusData ||
      request.expectedRevision !== `${position.input.txHash}#${position.input.outputIndex}`) {
    throw new Error("The deployed position no longer matches the quoted revision.");
  }
  const state = readPositionDatum(position.output.plutusData);
  if (state.positionIdHex !== request.idHex) throw new Error("The position token and datum do not match.");
  return { position, state, unit, address };
}

function assertCredential(address: string, expected: string) {
  if (deserializeAddress(address).pubKeyHash !== expected) {
    throw new Error("The address does not match the position's payment credential.");
  }
}

function lovelace(position: UTxO) {
  return position.output.amount.find((asset) => asset.unit === "lovelace")?.quantity;
}

function summarize(tx: string) {
  const body = deserializeTx(tx).body();
  return {
    tx,
    txHash: body.hash(),
    fee: body.fee(),
    collateral: body.totalCollateral() ?? 0n,
    requiredKeyHashes: body.requiredSigners()?.values().map((hash) => hash.toCore()) ?? [],
  };
}

export async function prepareDeployedInstallment(
  deps: BuilderDeps,
  request: DeployedPosition & Omit<PayInstallmentInput, "position" | "state" | "scriptLovelace">,
) {
  const { position, state } = await readDeployedPosition(deps, request);
  assertCredential(request.changeAddress, state.holder);
  assertCredential(request.developerAddress, state.developer);
  if (state.installmentsPaid >= state.installmentsTotal ||
      state.installmentAmount <= 0n || state.installmentAmount > state.outstanding) {
    throw new Error("The position has no payable installment.");
  }
  return summarize(await buildPayInstallment(deps, { ...request, position, state, scriptLovelace: lovelace(position) }));
}

export async function prepareDeployedTransfer(
  deps: BuilderDeps,
  request: DeployedPosition & Omit<TransferInput, "position" | "state" | "scriptLovelace">,
) {
  const { position, state } = await readDeployedPosition(deps, request);
  assertCredential(request.sellerAddress, state.holder);
  assertCredential(request.developerAddress, state.developer);
  assertCredential(request.changeAddress, request.newHolder);
  if (request.newHolder === state.holder || request.newHolder === state.developer || request.price <= 0n) {
    throw new Error("The settlement requires a new holder and a positive price.");
  }
  return summarize(await buildTransfer(deps, { ...request, position, state, scriptLovelace: lovelace(position) }));
}
