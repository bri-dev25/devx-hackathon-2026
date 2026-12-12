import { pubKeyAddress, serializeAddressObj, stringToHex } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import {
  getBundledValidators,
  hasBundledBlueprint,
  PositionContract,
  type SettingsRef,
} from "./contract.js";
import type { PositionDatum } from "./plutus.js";
import { settingsRefFor, type SettingsDeployment } from "./settings.js";

const SEED = { txHash: "00".repeat(32), outputIndex: 0 };
const BASE = {
  seedUtxo: SEED,
  authKeyHash: "00".repeat(28),
  applyDelay: 0,
};
const TREASURY = settingsRefFor({ ...BASE, treasury: "" }, 0).address;
const DEPLOYMENT: SettingsDeployment = { ...BASE, treasury: TREASURY };

function settingsRef(outputIndex = 0): SettingsRef {
  return settingsRefFor(
    {
      ...DEPLOYMENT,
      seedUtxo: { ...DEPLOYMENT.seedUtxo, outputIndex },
    },
    0,
  );
}

function contract(settings: SettingsRef): PositionContract {
  return new PositionContract({
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    settings,
  });
}

function initialPosition(): PositionDatum {
  return {
    version: 1n,
    tokenName: stringToHex("position-1"),
    developer: serializeAddressObj(pubKeyAddress("11".repeat(28)), 0),
    holder: serializeAddressObj(pubKeyAddress("22".repeat(28)), 0),
    agreementHash: "aa".repeat(32),
    paymentPolicy: "33".repeat(28),
    paymentAssetName: stringToHex("tUSD"),
    totalPrice: 100_000n,
    downPayment: 20_000n,
    installmentAmount: 2_000n,
    installmentCount: 40n,
    paidInstallments: 0n,
    paidAmount: 20_000n,
    outstandingAmount: 80_000n,
    transferFeeBps: 100n,
  };
}

describe("Position off-chain", () => {
  it.runIf(hasBundledBlueprint())("bundles both position validators", () => {
    const validators = getBundledValidators();
    expect(validators.position.length).toBeGreaterThan(0);
    expect(validators.positionToken.length).toBeGreaterThan(0);
  });

  it.runIf(hasBundledBlueprint())("derives stable scripts and token unit", () => {
    const scripts = contract(settingsRef()).getScripts(initialPosition(), SEED);
    expect(scripts.positionScriptHash).toMatch(/^[0-9a-f]{56}$/);
    expect(scripts.policyId).toMatch(/^[0-9a-f]{56}$/);
    expect(scripts.positionAddress).toMatch(/^addr_test/);
    expect(scripts.unit).toBe(scripts.policyId + stringToHex("position-1"));
    expect(contract(settingsRef()).getScripts(initialPosition(), SEED)).toEqual(scripts);
  });

  it.runIf(hasBundledBlueprint())("binds scripts to Settings and seed", () => {
    const initial = initialPosition();
    const first = contract(settingsRef()).getScripts(initial, SEED);
    const otherSettings = contract(settingsRef(1)).getScripts(initial, SEED);
    const otherSeed = contract(settingsRef()).getScripts(initial, {
      ...SEED,
      outputIndex: 1,
    });
    expect(otherSettings.positionScriptHash).not.toBe(first.positionScriptHash);
    expect(otherSeed.positionScriptHash).toBe(first.positionScriptHash);
    expect(otherSeed.policyId).not.toBe(first.policyId);
  });

  it.runIf(hasBundledBlueprint())("rejects inconsistent state before building", () => {
    const invalid = { ...initialPosition(), outstandingAmount: 79_999n };
    expect(() => contract(settingsRef()).getScripts(invalid, SEED)).toThrow(
      /outstandingAmount/,
    );
  });
});
