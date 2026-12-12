import { existsSync } from "node:fs";

import {
  MeshWallet,
  type BuiltTx,
  stringToHex,
  YaciProvider,
} from "@meshsdk/core";
import { config as loadDotenv } from "dotenv";
import { describe, expect, it } from "vitest";

import { PositionContract } from "./contract.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import type { PositionDatum } from "./plutus.js";
import { launchSettings, ProtocolSettings } from "./settings.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function signAndSubmit(built: BuiltTx): Promise<string> {
  await built.sign();
  await built.submit();
  return built.txHash;
}

async function poll<T>(
  operation: () => Promise<T>,
  ready: (value: T) => boolean,
  tries = 60,
): Promise<T> {
  let last!: T;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    last = await operation();
    if (ready(last)) return last;
    await wait(1_000);
  }
  throw new Error("Timed out waiting for the devnet state");
}

(canRun ? describe : describe.skip)("Position Settings on a Yaci devnet", () => {
  it("launches and applies the typed pause setting with a treasury", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const brewed = MeshWallet.brew();
    const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
    const wallet = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words },
    });
    await wallet.init();
    const treasury = await wallet.getChangeAddress();

    await provider.addressTopup(treasury, "10");
    await provider.addressTopup(treasury, "10000");
    await provider.addressTopup(treasury, "10000");
    await poll(
      () => provider.fetchAddressUTxOs(treasury),
      (utxos) => utxos.length >= 3,
    );

    const network = await resolveNetwork(
      {
        network: "preprod",
        networkId: 0,
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
        mnemonic: words,
      },
      provider,
    );
    const input = { provider, wallet, network };
    const launched = await launchSettings({
      ...input,
      applyDelay: 0,
      treasury,
    });
    await waitForTx(provider, await signAndSubmit(launched.built));

    const settings = new ProtocolSettings({
      ...input,
      deployment: launched.deployment,
    });
    expect(await settings.read()).toEqual({
      paused: false,
      treasury,
      pending: null,
    });

    // Build and locally evaluate the real activation policy. Do not submit:
    // the resulting body deliberately needs the separate developer witness.
    const developerBrewed = MeshWallet.brew();
    const developerWords = Array.isArray(developerBrewed)
      ? developerBrewed
      : String(developerBrewed).split(" ");
    const developerWallet = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: developerWords },
    });
    await developerWallet.init();
    const initial: PositionDatum = {
      version: 1n,
      tokenName: stringToHex("integration-position"),
      developer: await developerWallet.getChangeAddress(),
      holder: treasury,
      agreementHash: "ab".repeat(32),
      paymentPolicy: "",
      paymentAssetName: "",
      totalPrice: 10_000_000n,
      downPayment: 2_000_000n,
      installmentAmount: 2_000_000n,
      installmentCount: 4n,
      paidInstallments: 0n,
      paidAmount: 2_000_000n,
      outstandingAmount: 8_000_000n,
      transferFeeBps: 100n,
    };
    const contract = new PositionContract({
      provider,
      network,
      wallet,
      settings: settings.ref,
    });
    const activation = await contract.activate(initial);
    expect(activation.txHash).toMatch(/^[0-9a-f]{64}$/);

    const proposal = await settings.proposePaused(true);
    await waitForTx(provider, await signAndSubmit(proposal.built));
    await waitUntil(provider, proposal.applyAfter);
    await waitForTx(provider, await signAndSubmit(await settings.apply()));
    expect(await settings.read()).toEqual({
      paused: true,
      treasury,
      pending: null,
    });
  }, 600_000);
});
