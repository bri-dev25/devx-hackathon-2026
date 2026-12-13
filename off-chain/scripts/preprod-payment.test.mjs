import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PROTOCOL_PARAMETERS, deserializeAddress, serializeData } from "@meshsdk/core";
import { Address, deserializeTx, toTxUnspentOutput } from "@meshsdk/core-cst";

import { assetNameHex, positionDatum, readPositionDatum } from "../dist/position.js";
import { deployment, preparePayment } from "./preprod-payment.mjs";

const holder = "addr_test1qpw3xhjuje0hg92mrrgzku3xeywl0gpatrs98un5dv0hlswq53yu7m8z9dz96esk68tnldgda8ty38ekrgdfttghh4vsyaclws";
const positionIdHex = assetNameHex(deployment.id);
const state = {
  positionIdHex, developer: deserializeAddress(deployment.developer).pubKeyHash,
  holder: deserializeAddress(holder).pubKeyHash, payPolicy: "", payNameHex: "",
  agreementHashHex: "", totalPrice: 131_000_000n, paid: 75_000_000n, outstanding: 56_000_000n,
  installmentsPaid: 12n, installmentsTotal: 30n, installmentAmount: 3_000_000n, transferFeeBps: 100n,
};
const utxo = (byte, address, quantity) => ({
  input: { txHash: byte.repeat(32), outputIndex: 0 },
  output: { address, amount: [{ unit: "lovelace", quantity }] },
});
const position = utxo("aa", deployment.script, "2000000");
position.output.amount.push({ unit: deployment.policy + positionIdHex, quantity: "1" });
position.output.plutusData = serializeData(positionDatum(state));
const funds = utxo("bb", holder, "15000000");
const collateral = utxo("cc", holder, "5000000");
const chain = [position, funds, collateral];
const provider = {
  fetchAddressUTxOs: async (address) => chain.filter((entry) => entry.output.address === address),
  fetchUTxOs: async (hash) => chain.filter((entry) => entry.input.txHash === hash),
  fetchLatestBlock: async () => ({ slot: "141484288", time: 1797150000, epoch: 307 }),
  fetchProtocolParameters: async () => DEFAULT_PROTOCOL_PARAMETERS,
  fetchCostModels: async () => [[], [], []],
  evaluateTx: async () => [{ index: 0, tag: "SPEND", budget: { mem: 3_000_000, steps: 500_000_000 } }],
};
const input = {
  expectedRevision: position.input.txHash + "#0",
  walletContext: {
    networkId: 0,
    changeAddress: Address.fromBech32(holder).toBytes(),
    utxos: [toTxUnspentOutput(funds).toCbor(), toTxUnspentOutput(collateral).toCbor()],
    collateral: [toTxUnspentOutput(collateral).toCbor()],
  },
};

test("builds an unsigned review for the next installment with a separate collateral input", async () => {
  const preview = await preparePayment(provider, { positionId: deployment.id, input });
  const body = deserializeTx(preview.unsignedTxCbor).body();
  const successor = body.outputs().find((item) => item.address().toBech32() === deployment.script);
  const developerPayment = body.outputs().find((item) => item.address().toBech32() === deployment.developer);
  const updated = readPositionDatum(successor.datum().asInlineData().toCbor());
  assert.equal(updated.holder, state.holder);
  assert.equal(updated.installmentsPaid, 13n);
  assert.equal(updated.outstanding, 53_000_000n);
  assert.equal(developerPayment.amount().coin(), 3_000_000n);
  assert.equal(preview.review.payment.outstandingAfter, "53000000");
  assert.equal(preview.txBodyHash, body.hash());
  assert.equal(preview.costs.networkFeeLovelace, body.fee().toString());
  assert.equal(preview.canSign, false);
  assert.equal(preview.txHash, null);
});

test("rejects stale revisions and wallets without a distinct live collateral output", async () => {
  await assert.rejects(preparePayment(provider, {
    positionId: deployment.id, input: { ...input, expectedRevision: "stale" },
  }), { code: "STALE_STATE" });
  await assert.rejects(preparePayment(provider, {
    positionId: deployment.id, input: { ...input, walletContext: { ...input.walletContext, collateral: [] } },
  }), { code: "INSUFFICIENT_COLLATERAL" });
  await assert.rejects(preparePayment(provider, {
    positionId: deployment.id, input: {
      ...input, walletContext: { ...input.walletContext, utxos: input.walletContext.collateral },
    },
  }), { code: "INSUFFICIENT_FUNDS" });
});
