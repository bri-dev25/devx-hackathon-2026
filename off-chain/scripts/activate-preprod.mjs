// Builds the activation transaction for one contractual position on Preprod:
// mints its identifying token and locks it at the position script with the
// opening datum.
//
// It does not sign. The transaction comes back as unsigned CBOR, which the
// issuer signs in their own wallet. No key, seed phrase or signature is ever
// handled here.
//
//   node scripts/activate-preprod.mjs
//

import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { KoiosProvider, deserializeAddress } from "@meshsdk/core";

import { assetNameHex, buildActivate } from "../dist/position.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");

// The three Preprod accounts of the walkthrough. Public addresses only.
const DEVELOPER =
  "addr_test1qrhhzakxenqdx68qezss6sjxw8gp4hm2dp370ywaulmgjwy4qs0geaxt2fls2qlzkcttel0sfn08em07k5h0dpmluemq3e8hy5";
const HOLDER =
  "addr_test1qpw3xhjuje0hg92mrrgzku3xeywl0gpatrs98un5dv0hlswq53yu7m8z9dz96esk68tnldgda8ty38ekrgdfttghh4vsyaclws";

// Amounts in lovelace. tADA is the settlement asset on Preprod: real value
// moving on a real network, with nothing invented to stand in for a currency.
const ADA = 1_000_000n;
const STATE = {
  developer: deserializeAddress(DEVELOPER).pubKeyHash,
  holder: deserializeAddress(HOLDER).pubKeyHash,
  payPolicy: "",
  payNameHex: "",
  agreementHashHex: "",
  totalPrice: 131n * ADA,
  paid: 75n * ADA,
  outstanding: 56n * ADA,
  installmentsPaid: 12n,
  installmentsTotal: 30n,
  installmentAmount: 3n * ADA,
  transferFeeBps: 100n,
};

// Koios serves Preprod without a key, so nothing secret is needed to read
// the chain or submit. The Demeter port stays configured in .env as the
// alternative provider.
const provider = new KoiosProvider("preprod");
const utxos = await provider.fetchAddressUTxOs(DEVELOPER);
if (utxos.length === 0) throw new Error("La cuenta de la desarrolladora no tiene UTxOs.");

// The seed: the largest pure-ADA UTxO, so the mint has room for fees.
const seed = utxos
  .filter((u) => u.output.amount.every((a) => a.unit === "lovelace"))
  .sort((a, b) => Number(BigInt(b.output.amount[0].quantity) - BigInt(a.output.amount[0].quantity)))[0];
if (!seed) throw new Error("No hay un UTxO solo con ADA para usar de semilla.");

const positionIdHex = assetNameHex("ROJAS1798-4B");

const result = await buildActivate(
  { provider, networkId: 0 },
  { positionIdHex, seedTxHash: seed.input.txHash, seedOutputIndex: seed.input.outputIndex, state: STATE, changeAddress: DEVELOPER, utxos },
);

const out = resolve(root, "frontend", "public", "preprod-activation.json");
writeFileSync(
  out,
  JSON.stringify(
    {
      built: new Date().toISOString(),
      network: "preprod",
      operation: "Crear posición contractual (mint + lock)",
      signer: "Desarrolladora",
      signerAddress: DEVELOPER,
      policyId: result.policyId,
      scriptAddress: result.scriptAddress,
      positionId: "ROJAS1798-4B",
      seed: `${seed.input.txHash}#${seed.input.outputIndex}`,
      summary: {
        locks: "2 tADA + 1 token de posición en el script",
        contractValue: "131 tADA",
        instalment: "3 tADA",
        outstanding: "56 tADA",
        feeBps: 100,
      },
      txHex: result.txHex,
    },
    null,
    2,
  ),
);

console.log("policy id      :", result.policyId);
console.log("script address :", result.scriptAddress);
console.log("semilla        :", `${seed.input.txHash}#${seed.input.outputIndex}`);
console.log("cbor bytes     :", result.txHex.length / 2);
console.log("escrito en     :", out);
