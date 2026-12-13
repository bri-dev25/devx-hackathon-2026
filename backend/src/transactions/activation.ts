import { Address, HexBlob, PlutusData, deserializeTx } from "@meshsdk/core-cst";
import {
  prepareDeployedActivation,
  payerSnapshotFromWalletContext,
  validatePayerSnapshotOnChain,
  type PositionState,
} from "devx-hackathon-2026-off-chain";
import type { PrepareTransactionInput, Session } from "devx-hackathon-2026-sdk/types";
import type { OfferService, StoredOffer } from "../domain/offers.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { StoredTransactionSession, TransactionSessionService } from "./sessionService.js";
import type { PositionProvider } from "devx-hackathon-2026-off-chain";

export async function signingDeadline(provider: Pick<PositionProvider, "fetchLatestBlock">, seconds = 1200) {
  const tip = await provider.fetchLatestBlock?.();
  const slot = Number(tip?.slot);
  if (!tip || !Number.isSafeInteger(slot) || slot <= 0 || !Number.isFinite(tip.time)) {
    throw new ProtocolErrorImpl("UNAVAILABLE", "Chain tip is unavailable", true);
  }
  return { slot: slot + seconds, expiresAt: new Date((tip.time + seconds) * 1000) };
}
export function deployedReference(unit: string, expectedRevision: string) {
  return { idPolicy: unit.slice(0, 56), idHex: unit.slice(56), expectedRevision };
}
export function walletFunding(payer: Awaited<ReturnType<typeof verifiedPayer>>): {
  changeAddress: string;
  utxos: Awaited<ReturnType<PositionProvider["fetchAddressUTxOs"]>>;
  collateral: Awaited<ReturnType<PositionProvider["fetchAddressUTxOs"]>>[number];
} {
  const [collateral] = payer.collateral;
  if (!collateral) throw new ProtocolErrorImpl("INSUFFICIENT_COLLATERAL", "Wallet has no collateral", false);
  const utxos = payer.utxos.filter(({ input }) =>
    input.txHash !== collateral.input.txHash || input.outputIndex !== collateral.input.outputIndex);
  return { changeAddress: payer.changeAddress, utxos, collateral };
}
export function paymentKeyHash(address: string) {
  return signingRole(address, "BUYER").paymentKeyHash;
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

export function initialDatum(offer: StoredOffer): Omit<PositionState, "positionIdHex"> {
  const asset = offer.asset.id.toLowerCase().replace(".", "");
  if (asset !== "lovelace" && !/^[0-9a-f]{56}(?:[0-9a-f]{2}){0,32}$/.test(asset)) {
    throw new ProtocolErrorImpl("UNAVAILABLE", "Configure a valid test payment asset", false);
  }
  const downPayment = BigInt(offer.downPayment);
  const totalPrice = BigInt(offer.totalPrice);
  const amount = BigInt(offer.installments[0]?.amount ?? "0");
  if (amount <= 0n || offer.installments.some((entry) => BigInt(entry.amount) !== amount) ||
      amount * BigInt(offer.installments.length) !== totalPrice - downPayment) {
    throw new ProtocolErrorImpl("INVALID_INPUT", "The deployed contract requires equal installments", false);
  }
  return {
    developer: paymentKeyHash(offer.developerAddress), holder: paymentKeyHash(offer.buyerAddress),
    agreementHashHex: offer.agreementHash,
    payPolicy: asset === "lovelace" ? "" : asset.slice(0, 56),
    payNameHex: asset === "lovelace" ? "" : asset.slice(56),
    totalPrice, paid: downPayment, outstanding: totalPrice - downPayment,
    installmentsPaid: 0n, installmentsTotal: BigInt(offer.installments.length),
    installmentAmount: amount, transferFeeBps: BigInt(offer.transferFeeBps),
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
  try {
    const payer = payerSnapshotFromWalletContext(walletContext, actor.address);
    return await validatePayerSnapshotOnChain(payer, provider, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Payer wallet has no collateral") {
      throw new ProtocolErrorImpl("INSUFFICIENT_COLLATERAL", "Wallet has no suitable collateral", true);
    }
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
    private readonly validitySeconds = 1200,
  ) {}

  async prepare(actor: Session, offerId: string, input: PrepareTransactionInput) {
    const offer = await this.offers.get(actor, offerId);
    if (offer.transactionSessionId) return this.sessions.get(actor, offer.transactionSessionId);
    if (offer.buyerAddress !== actor.address || offer.status !== "OPEN") {
      throw new ProtocolErrorImpl("FORBIDDEN", "Only the buyer can activate an open offer", false);
    }
    const payer = await verifiedPayer(actor, input, this.provider);
    const initial = initialDatum(offer);
    const funding = walletFunding(payer);
    const spendable = funding.utxos[0];
    if (!spendable) {
      throw new ProtocolErrorImpl("INSUFFICIENT_FUNDS", "Activation requires a spendable input separate from collateral", false);
    }
    const seed = spendable.input;
    const deadline = await signingDeadline(this.provider, this.validitySeconds);
    const built = await prepareDeployedActivation({ provider: this.provider }, {
      ...funding, positionIdHex: offer.agreementHash,
      seedTxHash: seed.txHash, seedOutputIndex: seed.outputIndex, state: initial,
      agreement: {
        developerAddress: offer.developerAddress, downPayment: initial.paid,
        preprodInvalidHereafter: deadline.slot, collateral: funding.collateral,
      },
    });
    const output = positionOutput(built.tx, built.address, built.policyId + offer.agreementHash);
    return this.sessions.create(actor, {
      idempotencyKey: `activate:${offer.id}`,
      kind: "ACTIVATE_POSITION",
      referenceId: offer.id,
      unsignedTxCbor: built.tx,
      txBodyHash: built.txHash,
      requiredKeyHashes: [...new Set([...built.requiredKeyHashes, initial.holder, initial.developer])],
      requiredSignatures: [signingRole(offer.developerAddress, "DEVELOPER"), signingRole(offer.buyerAddress, "BUYER")],
      feeLovelace: built.fee,
      additionalMinAdaLovelace: deserializeTx(built.tx).body().outputs()[output.outputIndex].amount().coin(),
      collateralLovelace: built.collateral,
      review: {
        kind: "ACTIVATE_POSITION", offerId, agreementHash: offer.agreementHash,
        asset: offer.asset, downPayment: offer.downPayment,
        outstandingAfter: initial.outstanding.toString(),
        developerAddress: offer.developerAddress, buyerAddress: offer.buyerAddress,
      },
      feePayerAddress: actor.address,
      expiresAt: deadline.expiresAt,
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
