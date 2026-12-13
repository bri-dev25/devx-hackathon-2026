import { deserializeAddress } from "@meshsdk/core";
import { Address, deserializeTx, deserializeTxUnspentOutput, fromTxUnspentOutput } from "@meshsdk/core-cst";
import { randomUUID } from "node:crypto";

import { assetNameHex, buildPayInstallment, positionScripts, readPositionDatum } from "../dist/position.js";
import { createProvider, demeterUrl } from "../dist/node.js";

export const deployment = {
  id: "ROJAS1798-4B",
  policy: "9e4f5a16a9b5f0e773dba7ccb2705edeb8bda5c6bab5adcd1fd3734b",
  script: "addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej",
  developer: "addr_test1qrhhzakxenqdx68qezss6sjxw8gp4hm2dp370ywaulmgjwy4qs0geaxt2fls2qlzkcttel0sfn08em07k5h0dpmluemq3e8hy5",
};

export class PaymentPreviewError extends Error {
  constructor(code, message, retryable = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

export function preprodProvider(env = process.env) {
  const key = env.DEMETER_API_KEY?.trim();
  if (!key || !/^[a-z0-9-]+$/i.test(key)) throw new Error("Configurá DEMETER_API_KEY en el .env local.");
  return createProvider({ kind: "blockfrost", url: demeterUrl("preprod", key) });
}

const asset = { id: "lovelace", symbol: "tADA", decimals: 6 };
const ref = ({ input }) => `${input.txHash}#${input.outputIndex}`;
const ada = ({ output }) => BigInt(output.amount.find(({ unit }) => unit === "lovelace")?.quantity ?? "0");

function walletAddress(hex) {
  if (typeof hex === "string" && /^(?:[\da-f]{2}){29,64}$/i.test(hex)) {
    try {
      const address = Address.fromBytes(hex);
      if (address.getNetworkId() === 0) return address.toBech32();
    } catch {
      // Report malformed and unsupported address types uniformly.
    }
  }
  throw new PaymentPreviewError("INVALID_INPUT", "La dirección de cambio de la billetera no es válida.");
}

function walletRefs(values) {
  if (Array.isArray(values) && values.length <= 100) {
    try {
      return new Set(values.map((hex) => ref(fromTxUnspentOutput(deserializeTxUnspentOutput(hex)))));
    } catch {
      // The payment builder accepts CIP-30 UTxO CBOR only.
    }
  }
  throw new PaymentPreviewError("INVALID_INPUT", "La billetera devolvió entradas que no se pueden leer.");
}

export async function preparePayment(provider, { positionId, input } = {}) {
  if (positionId !== deployment.id) {
    throw new PaymentPreviewError("NOT_FOUND", "No se encontró la posición de Preprod.");
  }
  const wallet = input?.walletContext;
  if (wallet?.networkId !== 0) {
    throw new PaymentPreviewError("WRONG_NETWORK", "Conectá la billetera a Preprod.");
  }
  const changeAddress = walletAddress(wallet.changeAddress);
  const spendingRefs = walletRefs(wallet.utxos);
  const collateralRefs = walletRefs(wallet.collateral);
  if (positionScripts(deployment.policy).address !== deployment.script) {
    throw new Error("The compiled blueprint does not match the deployed position.");
  }

  const unit = deployment.policy + assetNameHex(positionId);
  const positions = await provider.fetchAddressUTxOs(deployment.script, unit);
  const position = positions.find((entry) => entry.output.amount.some(
    (amount) => amount.unit === unit && amount.quantity === "1",
  ));
  if (!position || ref(position) !== input.expectedRevision || !position.output.plutusData) {
    throw new PaymentPreviewError("STALE_STATE", "La posición cambió. Actualizá la cotización.", true);
  }
  const state = readPositionDatum(position.output.plutusData);
  if (deserializeAddress(changeAddress).pubKeyHash !== state.holder) {
    throw new PaymentPreviewError("FORBIDDEN", "Solo la billetera titular puede preparar esta cuota.");
  }
  if (state.positionIdHex !== assetNameHex(positionId) || state.payPolicy || state.payNameHex ||
      deserializeAddress(deployment.developer).pubKeyHash !== state.developer) {
    throw new Error("The position datum does not match the supported Preprod deployment.");
  }
  if (state.installmentsPaid >= state.installmentsTotal || state.installmentAmount <= 0n ||
      state.outstanding < state.installmentAmount) {
    throw new PaymentPreviewError("CONFLICT", "La posición no tiene una cuota disponible en el validador.");
  }

  // Only use current unspent outputs supplied by the wallet for this address.
  // The chain, rather than the client-supplied CBOR, provides the output amounts.
  const funds = await provider.fetchAddressUTxOs(changeAddress);
  const collateral = funds.find((entry) => collateralRefs.has(ref(entry)) &&
    entry.output.amount.length === 1 && ada(entry) >= 5_000_000n);
  if (!collateral) {
    throw new PaymentPreviewError(
      "INSUFFICIENT_COLLATERAL",
      "Reservá en la billetera una salida de al menos 5 tADA como colateral y mantené otra para pagar la cuota.",
      true,
    );
  }
  const utxos = funds.filter((entry) => spendingRefs.has(ref(entry)) && ref(entry) !== ref(collateral));
  if (utxos.reduce((sum, entry) => sum + ada(entry), 0n) <= state.installmentAmount) {
    throw new PaymentPreviewError(
      "INSUFFICIENT_FUNDS", "Hace falta otra salida disponible para la cuota y la comisión de red.", true,
    );
  }
  const tip = await provider.fetchLatestBlock();
  const slot = Number(tip.slot);
  if (!Number.isSafeInteger(slot) || slot <= 0) throw new Error("Could not resolve the Preprod tip slot.");
  const expiresAt = new Date((Number(tip.time) + 600) * 1000).toISOString();
  const unsignedTxCbor = await buildPayInstallment({ provider, evaluator: provider }, {
    position, state, idPolicy: deployment.policy, developerAddress: deployment.developer,
    changeAddress, utxos, collateral, scriptLovelace: ada(position).toString(),
    preprodInvalidHereafter: slot + 600,
  });
  const body = deserializeTx(unsignedTxCbor).body();
  const successor = body.outputs().find((output) => output.address().toBech32() === deployment.script);
  if (!successor) throw new Error("The prepared transaction is missing the successor output.");
  const additionalAda = successor.amount().coin() - ada(position);
  return {
    id: randomUUID(),
    kind: "PAY_INSTALLMENT",
    status: "AWAITING_SIGNATURES",
    requiredSignatures: [{ address: state.holder, paymentKeyHash: state.holder, role: "BUYER", signed: false }],
    canSign: false,
    unsignedTxCbor,
    txBodyHash: body.hash(),
    costs: {
      networkFeeLovelace: body.fee().toString(),
      additionalMinAdaLovelace: additionalAda.toString(),
      collateralLovelace: (body.totalCollateral() ?? ada(collateral)).toString(),
    },
    review: { kind: "PAY_INSTALLMENT", payment: {
      positionId, revision: ref(position), installmentIndex: Number(state.installmentsPaid + 1n),
      amount: state.installmentAmount.toString(), asset, recipientAddress: deployment.developer,
      outstandingBefore: state.outstanding.toString(),
      outstandingAfter: (state.outstanding - state.installmentAmount).toString(),
    } },
    feePayerAddress: changeAddress,
    expiresAt,
    txHash: null,
    error: null,
    referenceId: positionId,
  };
}
