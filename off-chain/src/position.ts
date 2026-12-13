import {
  applyParamsToScript,
  builtinByteString,
  outputReference,
  deserializeDatum,
  mConStr0,
  mConStr1,
  MeshTxBuilder,
  resolveScriptHash,
  serializePlutusScript,
  stringToHex,
  type IEvaluator,
  type IFetcher,
  type ISubmitter,
  type UTxO,
} from "@meshsdk/core";

import { bundledBlueprint } from "./blueprint.generated.js";
import { findValidator, LANGUAGE_VERSION, type Blueprint } from "./contract.js";

// Bindings for the contractual position validator (see
// ../on-chain/validators/position.ak). Like the gift-card bindings, this
// module has no Node-only dependencies, so a browser can build the same
// transactions a service would.
//
// One UTxO per position, holding a unique identifying token at the position
// script address. The datum is the financial state; the validator decides
// what may change and who has to sign. Nothing here is a permission check —
// the script is what enforces it. These builders only shape transactions the
// script will accept.

/** The datum, in the field order the validator declares. */
export type PositionState = {
  /** Asset name of the identifying token, hex-encoded. */
  positionIdHex: string;
  /** Payment key hashes, hex. */
  developer: string;
  holder: string;
  /** The asset instalments are denominated in. */
  payPolicy: string;
  payNameHex: string;
  agreementHashHex: string;
  totalPrice: bigint;
  paid: bigint;
  outstanding: bigint;
  installmentsPaid: bigint;
  installmentsTotal: bigint;
  installmentAmount: bigint;
  transferFeeBps: bigint;
};

export type PositionScripts = {
  /** Policy of the identifying token, which parameterises the validator. */
  idPolicy: string;
  compiledCode: string;
  scriptCbor: string;
  scriptHash: string;
  address: string;
};

/** Network id as CIP-30 reports it: 0 testnet, 1 mainnet. */
export type NetworkId = 0 | 1;

export function getPositionCompiledCode(blueprint: Blueprint = bundledBlueprint as Blueprint): string {
  return findValidator(blueprint, "position.position.spend");
}

/**
 * The position script for one identifying-token policy.
 *
 * The policy is a parameter, so every position minted under the same one-shot
 * policy shares an address, and a token from another policy cannot be passed
 * off as a position.
 */
export function positionScripts(idPolicy: string, networkId: NetworkId = 0): PositionScripts {
  const compiledCode = getPositionCompiledCode();
  const scriptCbor = applyParamsToScript(compiledCode, [idPolicy]);
  const scriptHash = resolveScriptHash(scriptCbor, LANGUAGE_VERSION);
  const { address } = serializePlutusScript(
    { code: scriptCbor, version: LANGUAGE_VERSION },
    undefined,
    networkId,
  );
  return { idPolicy, compiledCode, scriptCbor, scriptHash, address };
}

/** The datum as Plutus data, in the validator's field order. */
export function positionDatum(state: PositionState) {
  return mConStr0([
    state.positionIdHex,
    state.developer,
    state.holder,
    state.payPolicy,
    state.payNameHex,
    state.agreementHashHex,
    state.totalPrice,
    state.paid,
    state.outstanding,
    state.installmentsPaid,
    state.installmentsTotal,
    state.installmentAmount,
    state.transferFeeBps,
  ]);
}

/** Read a datum back off the chain into the same shape. */
export function readPositionDatum(inlineDatumCbor: string): PositionState {
  const data = deserializeDatum<{ fields: Array<{ bytes?: string; int?: number | bigint }> }>(
    inlineDatumCbor,
  );
  const f = data.fields;
  const bytes = (index: number) => String(f[index]?.bytes ?? "");
  const int = (index: number) => BigInt(f[index]?.int ?? 0);
  return {
    positionIdHex: bytes(0),
    developer: bytes(1),
    holder: bytes(2),
    payPolicy: bytes(3),
    payNameHex: bytes(4),
    agreementHashHex: bytes(5),
    totalPrice: int(6),
    paid: int(7),
    outstanding: int(8),
    installmentsPaid: int(9),
    installmentsTotal: int(10),
    installmentAmount: int(11),
    transferFeeBps: int(12),
  };
}

export const PAY_INSTALLMENT = mConStr0([]);

export function transferRedeemer(newHolder: string, price: bigint) {
  return mConStr1([newHolder, price]);
}

/**
 * The developer's fee on a transfer: floor(price * bps / 10000).
 *
 * The same expression the validator uses. Integer division both sides, so a
 * builder can never offer a rounding the script would reject.
 */
export function developerFee(price: bigint, transferFeeBps: bigint): bigint {
  return (price * transferFeeBps) / 10000n;
}

/** What each party receives when a transfer settles. */
export function transferSplit(price: bigint, transferFeeBps: bigint) {
  const fee = developerFee(price, transferFeeBps);
  return { fee, sellerProceeds: price - fee, buyerPayment: price };
}

/** The state after a correct instalment payment. */
export function afterPayment(state: PositionState): PositionState {
  return {
    ...state,
    paid: state.paid + state.installmentAmount,
    outstanding: state.outstanding - state.installmentAmount,
    installmentsPaid: state.installmentsPaid + 1n,
  };
}

/** The state after a settled transfer: only the holder moves. */
export function afterTransfer(state: PositionState, newHolder: string): PositionState {
  return { ...state, holder: newHolder };
}

export type PositionProvider = IFetcher & ISubmitter;

export type BuilderDeps = {
  provider: PositionProvider;
  evaluator?: IEvaluator;
  networkId?: NetworkId;
};

function newBuilder(provider: PositionProvider, evaluator?: IEvaluator) {
  return new MeshTxBuilder({ fetcher: provider, submitter: provider, evaluator, verbose: false });
}

/** The payment asset as Mesh writes a unit: policy + hex name, or "lovelace". */
export function payUnit(state: PositionState): string {
  return state.payPolicy === "" ? "lovelace" : `${state.payPolicy}${state.payNameHex}`;
}

export type PayInstallmentInput = {
  /** The position UTxO being spent. */
  position: UTxO;
  state: PositionState;
  idPolicy: string;
  /** Bech32 address the developer is paid at. */
  developerAddress: string;
  /** The holder's own wallet: pays the fee and receives the change. */
  changeAddress: string;
  utxos: UTxO[];
  collateral: UTxO;
  /** Minimum ADA to keep alongside the token at the script. */
  scriptLovelace?: string;
  /** Bounds a Preprod preparation to the validity of its review. */
  preprodInvalidHereafter?: number;
};

/**
 * Pay the next instalment.
 *
 * The validator requires the holder's signature, the instalment paid in full
 * to the developer, and exactly one successor at the same address carrying
 * the same token with the counter advanced by one.
 */
export async function buildPayInstallment(
  deps: BuilderDeps,
  input: PayInstallmentInput,
): Promise<string> {
  const { scriptCbor, address } = positionScripts(input.idPolicy, deps.networkId ?? 0);
  const next = afterPayment(input.state);
  const unit = payUnit(input.state);
  const lovelace = input.scriptLovelace ?? "2000000";

  const tx = newBuilder(deps.provider, deps.evaluator);
  if (input.preprodInvalidHereafter !== undefined) {
    tx.setNetwork("preprod").invalidHereafter(input.preprodInvalidHereafter);
  }
  await tx
    .spendingPlutusScriptV3()
    .txIn(
      input.position.input.txHash,
      input.position.input.outputIndex,
      input.position.output.amount,
      input.position.output.address,
    )
    .txInInlineDatumPresent()
    .txInRedeemerValue(PAY_INSTALLMENT)
    .txInScript(scriptCbor)
    .txOut(address, [
      { unit: "lovelace", quantity: lovelace },
      { unit: `${input.idPolicy}${input.state.positionIdHex}`, quantity: "1" },
    ])
    .txOutInlineDatumValue(positionDatum(next))
    .txOut(input.developerAddress, [
      { unit, quantity: input.state.installmentAmount.toString() },
    ])
    .requiredSignerHash(input.state.holder)
    .changeAddress(input.changeAddress)
    .txInCollateral(
      input.collateral.input.txHash,
      input.collateral.input.outputIndex,
      input.collateral.output.amount,
      input.collateral.output.address,
    )
    .selectUtxosFrom(input.utxos)
    .complete();
  return tx.txHex;
}

export type TransferInput = {
  position: UTxO;
  state: PositionState;
  idPolicy: string;
  /** Payment key hash of the incoming holder. */
  newHolder: string;
  price: bigint;
  sellerAddress: string;
  developerAddress: string;
  /** The buyer's wallet: pays the price, the fee and the collateral. */
  changeAddress: string;
  utxos: UTxO[];
  collateral: UTxO;
  scriptLovelace?: string;
  /** The last slot for a prepared Preprod settlement. */
  preprodInvalidHereafter?: number;
};

/**
 * Settle a transfer: payment and position move in one transaction.
 *
 * All three signatures are required by the validator, so there is no state in
 * which the money has moved and the position has not. The split is computed
 * with the same integer arithmetic the script checks.
 */
export async function buildTransfer(deps: BuilderDeps, input: TransferInput): Promise<string> {
  const { scriptCbor, address } = positionScripts(input.idPolicy, deps.networkId ?? 0);
  const { fee, sellerProceeds } = transferSplit(input.price, input.state.transferFeeBps);
  const next = afterTransfer(input.state, input.newHolder);
  const unit = payUnit(input.state);
  const lovelace = input.scriptLovelace ?? "2000000";

  const tx = newBuilder(deps.provider, deps.evaluator);
  if (input.preprodInvalidHereafter !== undefined) {
    tx.setNetwork("preprod").invalidHereafter(input.preprodInvalidHereafter);
  }
  await tx
    .spendingPlutusScriptV3()
    .txIn(
      input.position.input.txHash,
      input.position.input.outputIndex,
      input.position.output.amount,
      input.position.output.address,
    )
    .txInInlineDatumPresent()
    .txInRedeemerValue(transferRedeemer(input.newHolder, input.price))
    .txInScript(scriptCbor)
    .txOut(address, [
      { unit: "lovelace", quantity: lovelace },
      { unit: `${input.idPolicy}${input.state.positionIdHex}`, quantity: "1" },
    ])
    .txOutInlineDatumValue(positionDatum(next))
    .txOut(input.sellerAddress, [{ unit, quantity: sellerProceeds.toString() }])
    .txOut(input.developerAddress, [{ unit, quantity: fee.toString() }])
    .requiredSignerHash(input.state.holder)
    .requiredSignerHash(input.state.developer)
    .requiredSignerHash(input.newHolder)
    .changeAddress(input.changeAddress)
    .txInCollateral(
      input.collateral.input.txHash,
      input.collateral.input.outputIndex,
      input.collateral.output.amount,
      input.collateral.output.address,
    )
    .selectUtxosFrom(input.utxos)
    .complete();
  return tx.txHex;
}

/** Hex for an asset name written as plain text. */
export function assetNameHex(name: string): string {
  return stringToHex(name);
}

// --------------------------------------------------------------------------
// Activation: mint the identifying token and lock the position.
//
// The token is minted by the gift-card one-shot policy already in this
// repository, parameterised by a UTxO the issuer spends in the same
// transaction. Spending that UTxO can only happen once, so the token — and
// therefore the position — cannot be created twice.
// --------------------------------------------------------------------------

export type IdPolicyInput = {
  /** Asset name of the position token, hex. */
  positionIdHex: string;
  /** The seed UTxO the mint consumes; spent here, never again. */
  seedTxHash: string;
  seedOutputIndex: number;
};

/** The one-shot policy script and id for a given seed UTxO. */
export function identifyingPolicy(input: IdPolicyInput): { scriptCbor: string; policyId: string } {
  const compiled = findValidator(bundledBlueprint as Blueprint, "gift_card.mint");
  const scriptCbor = applyParamsToScript(
    compiled,
    [
      builtinByteString(input.positionIdHex),
      outputReference(input.seedTxHash, input.seedOutputIndex),
    ],
    "JSON",
  );
  return { scriptCbor, policyId: resolveScriptHash(scriptCbor, LANGUAGE_VERSION) };
}

export type ActivateInput = IdPolicyInput & {
  /** The opening state. `positionIdHex` must match the token being minted. */
  state: Omit<PositionState, "positionIdHex">;
  /** The issuer's wallet: spends the seed UTxO, pays the fee, takes the change. */
  changeAddress: string;
  utxos: UTxO[];
  scriptLovelace?: string;
  agreement?: {
    developerAddress: string;
    downPayment: bigint;
    preprodInvalidHereafter: number;
    collateral: UTxO;
  };
};

export type ActivateResult = {
  txHex: string;
  policyId: string;
  scriptAddress: string;
  state: PositionState;
};

/**
 * Create a position on chain.
 *
 * Mints exactly one identifying token and locks it at the position script
 * with the opening datum. From here every move is the validator's business.
 */
export async function buildActivate(
  deps: BuilderDeps,
  input: ActivateInput,
): Promise<ActivateResult> {
  const { scriptCbor: policyCbor, policyId } = identifyingPolicy(input);
  const { address } = positionScripts(policyId, deps.networkId ?? 0);
  const state: PositionState = { ...input.state, positionIdHex: input.positionIdHex };
  const lovelace = input.scriptLovelace ?? "2000000";

  const seed = input.utxos.find(
    (u) => u.input.txHash === input.seedTxHash && u.input.outputIndex === input.seedOutputIndex,
  );
  if (!seed) throw new Error("El UTxO semilla no está entre los de la billetera.");

  const tx = newBuilder(deps.provider, deps.evaluator);
  if (input.agreement) {
    const { input: collateralRef, output: collateralOutput } = input.agreement.collateral;
    tx.setNetwork("preprod").invalidHereafter(input.agreement.preprodInvalidHereafter)
      .requiredSignerHash(state.developer).requiredSignerHash(state.holder)
      .txInCollateral(collateralRef.txHash, collateralRef.outputIndex, collateralOutput.amount, collateralOutput.address);
  }
  tx
    .txIn(seed.input.txHash, seed.input.outputIndex, seed.output.amount, seed.output.address)
    .mintPlutusScriptV3()
    .mint("1", policyId, input.positionIdHex)
    .mintingScript(policyCbor)
    .mintRedeemerValue(mConStr0([]))
    .txOut(address, [
      { unit: "lovelace", quantity: lovelace },
      { unit: `${policyId}${input.positionIdHex}`, quantity: "1" },
    ])
    .txOutInlineDatumValue(positionDatum(state));
  if (input.agreement && input.agreement.downPayment > 0n) {
    tx.txOut(input.agreement.developerAddress, [{ unit: payUnit(state), quantity: input.agreement.downPayment.toString() }]);
  }
  await tx.changeAddress(input.changeAddress)
    .selectUtxosFrom(input.utxos)
    .complete();

  return { txHex: tx.txHex, policyId, scriptAddress: address, state };
}
