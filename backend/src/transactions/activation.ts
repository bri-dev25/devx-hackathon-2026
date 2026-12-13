import { Address, HexBlob, PlutusData, deserializeTx } from "@meshsdk/core-cst";
import {
  PositionContract,
  chainTime,
  payerSnapshotFromWalletContext,
  validatePayerSnapshotOnChain,
  type PositionDatum,
} from "devx-hackathon-2026-off-chain";
import type { PrepareTransactionInput, Session } from "devx-hackathon-2026-sdk/types";
import type { OfferService, StoredOffer } from "../domain/offers.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { StoredTransactionSession, TransactionSessionService } from "./sessionService.js";
import type { PositionProvider, SettingsRef } from "devx-hackathon-2026-off-chain";

export type PositionNetwork = ConstructorParameters<typeof PositionContract>[0]["network"];

export async function signingDeadline(
  network: PositionNetwork,
  provider: Pick<PositionProvider, "get">,
): Promise<Date> {
  if (typeof network === "string") return new Date(Date.now() + 20 * 60_000);
  // Yaci's fast epochs give Plutus a short forecast horizon. Measure from
  // the observed chain tip and keep the upper bound within the devnet window.
  const tip = await chainTime(provider);
  if (!Number.isFinite(tip)) {
    throw new ProtocolErrorImpl("UNAVAILABLE", "Chain tip time is unavailable", true);
  }
  return new Date(tip + 90_000);
}

export type PositionOutput = {
  address: string;
  unit: string;
  datum: string;
  outputIndex: number;
};

export type ActivationRecord = {
  output: PositionOutput;
  seed: { txHash: string; outputIndex: number };
};

export function positionOutput(
  cbor: string,
  address: string,
  unit: string,
): PositionOutput {
  const outputs = deserializeTx(cbor).body().outputs();
  const matches = outputs.flatMap((output, outputIndex) =>
    output.address().toBech32() === address &&
    output.amount().multiasset()?.get(unit as never) === 1n
      ? [{ output, outputIndex }]
      : [],
  );
  const match = matches[0];
  const datum = match?.output.datum()?.asInlineData()?.toCbor();
  if (matches.length !== 1 || !datum || !match) {
    throw new Error("Built transaction is missing its unique inline position output");
  }
  return { address, unit, datum, outputIndex: match.outputIndex };
}

export function sameDatum(left: string, right: string): boolean {
  // The original serialized bytes are part of the output committed by the body.
  return PlutusData.fromCbor(HexBlob(left)).toCbor() ===
    PlutusData.fromCbor(HexBlob(right)).toCbor();
}

export function initialDatum(offer: StoredOffer): PositionDatum {
  const asset = offer.asset.id.toLowerCase().replace(".", "");
  if (asset !== "lovelace" && !/^[0-9a-f]{56}(?:[0-9a-f]{2}){0,32}$/.test(asset)) {
    throw new ProtocolErrorImpl("UNAVAILABLE", "Configure a valid test payment asset", false);
  }
  const downPayment = BigInt(offer.downPayment);
  const totalPrice = BigInt(offer.totalPrice);
  return {
    version: 1n,
    tokenName: offer.agreementHash,
    developer: offer.developerAddress,
    holder: offer.buyerAddress,
    agreementHash: offer.agreementHash,
    paymentPolicy: asset === "lovelace" ? "" : asset.slice(0, 56),
    paymentAssetName: asset === "lovelace" ? "" : asset.slice(56),
    totalPrice,
    downPayment,
    installmentAmount: BigInt(offer.installments[0].amount),
    installmentCount: BigInt(offer.installments.length),
    paidInstallments: 0n,
    paidAmount: downPayment,
    outstandingAmount: totalPrice - downPayment,
    transferFeeBps: BigInt(offer.transferFeeBps),
  };
}

export async function verifiedPayer(
  actor: Session,
  { walletContext }: PrepareTransactionInput,
  provider: PositionProvider,
) {
  if (walletContext.networkId !== 0) {
    throw new ProtocolErrorImpl("WRONG_NETWORK", "Connect to Cardano Preprod", false);
  }
  if (!walletContext.collateral.length) {
    throw new ProtocolErrorImpl("INSUFFICIENT_COLLATERAL", "Wallet has no collateral", false);
  }
  try {
    const payer = payerSnapshotFromWalletContext(walletContext, actor.address);
    return await validatePayerSnapshotOnChain(payer, provider);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("authenticated address")) {
      throw new ProtocolErrorImpl("ACCOUNT_CHANGED", message, false);
    }
    throw new ProtocolErrorImpl("INVALID_INPUT", "Wallet outputs could not be verified against the configured network", true);
  }
}

export function signingRole(address: string, role: "DEVELOPER" | "BUYER" | "SELLER") {
  const paymentKeyHash = Address.fromBech32(address).getProps().paymentPart?.hash;
  if (!paymentKeyHash) throw new Error("Missing payment credential");
  return { address, role, paymentKeyHash, signed: false };
}

export class ActivationService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly offers: OfferService,
    private readonly sessions: TransactionSessionService,
    private readonly provider: PositionProvider,
    private readonly network: PositionNetwork,
    private readonly settings: SettingsRef,
  ) {}

  async prepare(actor: Session, offerId: string, input: PrepareTransactionInput) {
    const offer = await this.offers.get(actor, offerId);
    if (offer.transactionSessionId) return this.sessions.get(actor, offer.transactionSessionId);
    if (offer.buyerAddress !== actor.address || offer.status !== "OPEN") {
      throw new ProtocolErrorImpl("FORBIDDEN", "Only the buyer can activate an open offer", false);
    }
    const payer = await verifiedPayer(actor, input, this.provider);
    const initial = initialDatum(offer);
    const contract = new PositionContract({ payer, network: this.network, provider: this.provider, settings: this.settings });
    const firstSpendable = payer.utxos.find(({ input }) => !payer.collateral.some(
      (item) => item.input.txHash === input.txHash && item.input.outputIndex === input.outputIndex,
    ));
    if (!firstSpendable) {
      throw new ProtocolErrorImpl("INSUFFICIENT_FUNDS", "Activation requires a spendable input separate from collateral", false);
    }
    const seed = firstSpendable.input;
    const scripts = contract.getScripts(initial, seed);
    const built = await contract.activate(initial, await signingDeadline(this.network, this.provider));
    const output = positionOutput(built.tx, scripts.positionAddress, scripts.unit);
    return this.sessions.create(actor, {
      idempotencyKey: `activate:${offer.id}`,
      kind: "ACTIVATE_POSITION",
      referenceId: offer.id,
      unsignedTxCbor: built.tx,
      txBodyHash: built.txHash,
      requiredKeyHashes: built.signers.keyHashes,
      requiredSignatures: [signingRole(offer.developerAddress, "DEVELOPER"), signingRole(offer.buyerAddress, "BUYER")],
      feeLovelace: built.fee,
      additionalMinAdaLovelace: built.outputs.filter((item) => !built.change.includes(item))
        .reduce((sum, item) => sum + (item.value.lovelace ?? 0n), 0n)
        - (initial.paymentPolicy === "" ? initial.downPayment : 0n),
      collateralLovelace: built.collateral?.total ?? 0n,
      review: {
        kind: "ACTIVATE_POSITION", offerId, agreementHash: offer.agreementHash,
        asset: offer.asset, downPayment: offer.downPayment,
        outstandingAfter: initial.outstandingAmount.toString(),
        developerAddress: offer.developerAddress, buyerAddress: offer.buyerAddress,
      },
      feePayerAddress: actor.address,
      expiresAt: built.validity?.until === undefined ? undefined : new Date(built.validity.until),
    }, (state, transaction) => {
      const current = state.offers[offerId] as StoredOffer;
      if (current.status !== "OPEN" || current.transactionSessionId) {
        throw new ProtocolErrorImpl("CONFLICT", "Offer activation already in progress", true);
      }
      current.status = "ACTIVATING";
      current.transactionSessionId = transaction.id;
      transaction.activation = { output, seed };
    });
  }
}
