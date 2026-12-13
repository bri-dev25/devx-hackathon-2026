import {
  applyParamsToScript,
  type BuiltTx,
  collateral as collateralInput,
  guard,
  type IFetcher,
  type ISubmitter,
  mint,
  type NetworkInput,
  output,
  mOutputReference,
  referenceInput,
  resolveScriptHash,
  spend,
  validity,
  TxBuilder,
  type TxWallet,
  type PayerSnapshotInput,
  type UTxO,
} from "@meshsdk/core";

import { bundledBlueprint } from "./blueprint.generated.js";
import {
  assertValidPosition,
  payInstallmentRedeemer,
  type PositionDatum,
  positionDatumData,
  transferRedeemer,
} from "./plutus.js";
import type { ExternalPayerSnapshot } from "./payer.js";

export const LANGUAGE_VERSION = "V3" as const;
const POSITION_MIN_ADA = 3_000_000n;

export type Blueprint = {
  validators: { title: string; compiledCode: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

export type PositionValidators = { position: string; positionToken: string };
export type SeedUtxo = { txHash: string; outputIndex: number };
export type SettingsRef = {
  policyId: string;
  tokenName: string;
  address: string;
  treasury: string;
};

export type PositionScripts = {
  positionScript: string;
  positionScriptHash: string;
  positionAddress: string;
  positionTokenScript: string;
  policyId: string;
  unit: string;
};

export function findValidator(blueprint: Blueprint, suffix: string): string {
  const validator = blueprint.validators.find(
    (candidate) =>
      candidate.title === suffix || candidate.title.endsWith(`.${suffix}`),
  );
  if (!validator) {
    const known = blueprint.validators.map((candidate) => candidate.title).join(", ");
    throw new Error(`Validator "${suffix}" not found. Available: ${known}`);
  }
  return validator.compiledCode;
}

export function getPositionValidators(blueprint: Blueprint): PositionValidators {
  return {
    position: findValidator(blueprint, "position.spend"),
    positionToken: findValidator(blueprint, "position_token.mint"),
  };
}

export { bundledBlueprint };

export function hasBundledBlueprint(): boolean {
  return bundledBlueprint !== null;
}

export function getBundledValidators(): PositionValidators {
  if (bundledBlueprint === null) {
    throw new Error(
      "No blueprint was bundled. Build the on-chain component before off-chain.",
    );
  }
  return getPositionValidators(bundledBlueprint);
}

export type PositionProvider = IFetcher & ISubmitter;

export async function findSettingsUtxo(
  fetcher: IFetcher,
  settings: SettingsRef,
): Promise<UTxO | undefined> {
  const utxos = await fetcher.fetchAddressUTxOs(
    settings.address,
    settings.policyId + settings.tokenName,
  );
  return utxos.find((utxo) => utxo.output.plutusData !== undefined);
}

type PositionContractCommonInput = {
  provider: PositionProvider;
  network: NetworkInput;
  settings: SettingsRef;
};

export type PositionContractInput = PositionContractCommonInput &
  (
    | { payer: ExternalPayerSnapshot; wallet?: never }
    | { wallet: TxWallet; payer?: never }
  );

function paymentValue(
  policyId: string,
  assetName: string,
  amount: bigint,
): Record<string, bigint> {
  return policyId === "" && assetName === ""
    ? { lovelace: amount }
    : { [policyId + assetName]: amount };
}

export class PositionContract {
  private readonly provider: PositionProvider;
  private readonly payer: TxWallet | PayerSnapshotInput;
  private readonly collateralUtxos: ExternalPayerSnapshot["collateral"];
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  private readonly positionCompiledCode: string;
  private readonly tokenCompiledCode: string;

  constructor(input: PositionContractInput) {
    this.provider = input.provider;
    this.payer = input.payer ?? input.wallet;
    this.collateralUtxos = input.payer?.collateral ?? [];
    this.settings = input.settings;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    const validators = getBundledValidators();
    this.positionCompiledCode = validators.position;
    this.tokenCompiledCode = validators.positionToken;
  }

  private positionCbor(): string {
    return applyParamsToScript(
      this.positionCompiledCode,
      [
        this.settings.policyId,
        this.settings.tokenName,
      ],
      "Mesh",
    );
  }

  getScripts(initial: PositionDatum, seed: SeedUtxo): PositionScripts {
    assertValidPosition(initial);
    const positionScript = this.positionCbor();
    const positionScriptHash = resolveScriptHash(positionScript, LANGUAGE_VERSION);
    const positionTokenScript = applyParamsToScript(
      this.tokenCompiledCode,
      [
        mOutputReference(seed.txHash, seed.outputIndex),
        positionScriptHash,
        positionDatumData(initial),
        this.settings.policyId,
        this.settings.tokenName,
      ],
      "Mesh",
    );
    const policyId = resolveScriptHash(positionTokenScript, LANGUAGE_VERSION);
    return {
      positionScript,
      positionScriptHash,
      positionAddress: this.builder.scriptAddress({
        code: positionScript,
        version: LANGUAGE_VERSION,
      }),
      positionTokenScript,
      policyId,
      unit: policyId + initial.tokenName,
    };
  }

  async activate(initial: PositionDatum, until?: Date): Promise<BuiltTx> {
    assertValidPosition(initial);
    if (initial.paidInstallments !== 0n) {
      throw new Error("Activation requires zero paid installments");
    }
    const settingsUtxo = await this.requireSettings();
    const { utxos } = await this.builder.readPayer(this.payer);
    const seed = utxos.find((utxo) => !this.collateralUtxos.some(({ input }) =>
      input.txHash === utxo.txHash && input.outputIndex === utxo.outputIndex,
    ));
    if (!seed) throw new Error("No UTxOs found in payer wallet");
    const scripts = this.getScripts(initial, seed);

    return this.builder.build(
      [
        until && validity({ until }),
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: { code: scripts.positionTokenScript, version: LANGUAGE_VERSION },
          redeemer: { data: "" },
          assets: { [initial.tokenName]: 1n },
        }),
        output({
          label: "position",
          address: scripts.positionAddress,
          value: { lovelace: POSITION_MIN_ADA, [scripts.unit]: 1n },
          datum: { type: "inline", data: positionDatumData(initial) },
        }),
        ...(initial.downPayment > 0n
          ? [
              output({
                address: initial.developer,
                value: paymentValue(
                  initial.paymentPolicy,
                  initial.paymentAssetName,
                  initial.downPayment,
                ),
              }),
            ]
          : []),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...this.collateralParts(),
        guard.pubKey({ address: initial.developer }),
        guard.pubKey({ address: initial.holder }),
      ],
      { payer: this.payer },
    );
  }

  async payInstallment(
    positionUtxo: UTxO,
    current: PositionDatum,
    until?: Date,
  ): Promise<{ built: BuiltTx; next: PositionDatum }> {
    assertValidPosition(current);
    if (current.paidInstallments >= current.installmentCount) {
      throw new Error("Position is already paid off");
    }
    const next: PositionDatum = {
      ...current,
      paidInstallments: current.paidInstallments + 1n,
      paidAmount: current.paidAmount + current.installmentAmount,
      outstandingAmount: current.outstandingAmount - current.installmentAmount,
    };
    const settingsUtxo = await this.requireSettings();
    const positionScript = this.positionCbor();
    const built = await this.builder.build(
      [
        until && validity({ until }),
        spend.plutus({
          utxo: positionUtxo,
          script: { code: positionScript, version: LANGUAGE_VERSION },
          redeemer: { data: payInstallmentRedeemer() },
          label: "positionInput",
        }),
        output({
          label: "position",
          address: positionUtxo.output.address,
          value: positionUtxo.output.amount,
          datum: { type: "inline", data: positionDatumData(next) },
        }),
        output({
          address: current.developer,
          value: paymentValue(
            current.paymentPolicy,
            current.paymentAssetName,
            current.installmentAmount,
          ),
        }),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...this.collateralParts(),
        guard.pubKey({ address: current.holder }),
      ],
      { payer: this.payer },
    );
    return { built, next };
  }

  async transfer(
    positionUtxo: UTxO,
    current: PositionDatum,
    newHolder: string,
    transferPrice: bigint,
    until?: Date,
  ): Promise<{ built: BuiltTx; next: PositionDatum; fee: bigint }> {
    assertValidPosition(current);
    if (transferPrice <= 0n) throw new Error("transferPrice must be positive");
    if (newHolder === current.holder || newHolder === current.developer) {
      throw new Error("new holder must differ from holder and developer");
    }
    const next: PositionDatum = { ...current, holder: newHolder };
    assertValidPosition(next);
    const fee = (transferPrice * current.transferFeeBps) / 10_000n;
    const sellerProceeds = transferPrice - fee;
    const settingsUtxo = await this.requireSettings();
    const positionScript = this.positionCbor();
    const built = await this.builder.build(
      [
        until && validity({ until }),
        spend.plutus({
          utxo: positionUtxo,
          script: { code: positionScript, version: LANGUAGE_VERSION },
          redeemer: { data: transferRedeemer(newHolder, transferPrice) },
          label: "positionInput",
        }),
        output({
          label: "position",
          address: positionUtxo.output.address,
          value: positionUtxo.output.amount,
          datum: { type: "inline", data: positionDatumData(next) },
        }),
        output({
          address: current.holder,
          value: paymentValue(
            current.paymentPolicy,
            current.paymentAssetName,
            sellerProceeds,
          ),
        }),
        ...(fee > 0n
          ? [
              output({
                address: this.settings.treasury,
                value: paymentValue(
                  current.paymentPolicy,
                  current.paymentAssetName,
                  fee,
                ),
              }),
            ]
          : []),
        referenceInput({ utxo: settingsUtxo, label: "settings" }),
        ...this.collateralParts(),
        guard.pubKey({ address: current.holder }),
        guard.pubKey({ address: newHolder }),
        guard.pubKey({ address: current.developer }),
      ],
      { payer: this.payer },
    );
    return { built, next, fee };
  }

  async findPositionUtxo(
    address: string,
    unit: string,
  ): Promise<UTxO | undefined> {
    const utxos = await this.provider.fetchAddressUTxOs(address, unit);
    return utxos.find(
      (utxo) =>
        utxo.output.plutusData !== undefined &&
        utxo.output.amount.some(
          (asset) => asset.unit === unit && BigInt(asset.quantity) === 1n,
        ),
    );
  }

  private async requireSettings(): Promise<UTxO> {
    const settingsUtxo = await findSettingsUtxo(this.provider, this.settings);
    if (!settingsUtxo) {
      throw new Error(`Settings UTxO not found at ${this.settings.address}`);
    }
    return settingsUtxo;
  }

  private collateralParts() {
    return this.collateralUtxos.map((utxo) => collateralInput({ utxo }));
  }
}
