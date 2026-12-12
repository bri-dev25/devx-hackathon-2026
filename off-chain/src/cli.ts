import { getBundledValidators, hasBundledBlueprint } from "./contract.js";
import {
  createPositionContractFromEnv,
  createWalletFromEnv,
  DEPLOYMENT_FILE,
  type PositionEnv,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import { launchSettings } from "./settings.js";

async function printStatus(): Promise<void> {
  if (!hasBundledBlueprint()) {
    console.log("No blueprint bundled. Build on-chain first.");
    return;
  }
  const validators = getBundledValidators();
  console.log("Bundled contractual-position validators:");
  console.log(`  position spend: ${validators.position.length} hex chars`);
  console.log(`  position token: ${validators.positionToken.length} hex chars`);

  const result = loadEnv();
  if (!result.ok) {
    console.log("Missing configuration:");
    for (const key of result.missing) console.log(`  - ${key}`);
    return;
  }
  const deployment = loadDeployment();
  if (!deployment) {
    console.log("Environment ready; launch Settings with: npm start settings-init");
    return;
  }
  const { settings } = await createPositionContractFromEnv({
    env: result.env,
    deployment,
  });
  const state = await settings.read();
  console.log(`Settings: paused=${state.paused}, treasury=${state.treasury}`);
}

function requireEnv(): PositionEnv {
  if (!hasBundledBlueprint()) throw new Error("Build on-chain first");
  const result = loadEnv();
  if (!result.ok) {
    throw new Error(`Missing configuration: ${result.missing.join(", ")}`);
  }
  return result.env;
}

async function settingsInit(applyDelay: number): Promise<void> {
  const env = requireEnv();
  const { wallet, provider } = await createWalletFromEnv(env);
  const address = await wallet.getChangeAddress();
  await topupOnDevnet(provider, address, "10000");
  const { built, deployment } = await launchSettings({
    provider,
    wallet,
    network: await resolveNetwork(env, provider),
    applyDelay,
    treasury: address,
  });
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, address);
  saveDeployment(deployment);
  console.log(`Settings launched; deployment saved to ${DEPLOYMENT_FILE}`);
  console.log(`tx: ${built.txHash}`);
}

async function setPaused(paused: boolean): Promise<void> {
  const env = requireEnv();
  const deployment = loadDeployment();
  if (!deployment) throw new Error(`Missing ${DEPLOYMENT_FILE}`);
  const { settings, provider, wallet } = await createPositionContractFromEnv({
    env,
    deployment,
  });
  const state = await settings.read();
  if (state.paused === paused && !state.pending) {
    console.log(`Already paused=${paused}`);
    return;
  }
  let applyAfter: number;
  if (state.pending?.paused === paused) {
    applyAfter = state.pending.applyAfter;
  } else {
    const proposal = await settings.proposePaused(paused);
    await proposal.built.sign();
    await proposal.built.submit();
    await waitForTx(provider, proposal.built.txHash, await wallet.getChangeAddress());
    applyAfter = proposal.applyAfter;
  }
  await waitUntil(provider, applyAfter);
  const apply = await settings.apply();
  await apply.sign();
  await apply.submit();
  await waitForTx(provider, apply.txHash, await wallet.getChangeAddress());
  console.log(`Settings updated: paused=${paused}`);
}

async function main(): Promise<void> {
  const [command, arg] = process.argv.slice(2);
  switch (command) {
    case undefined:
    case "status":
      await printStatus();
      return;
    case "settings-init": {
      const delay = Number(arg ?? "0");
      if (!Number.isSafeInteger(delay) || delay < 0) {
        throw new Error("usage: settings-init [applyDelayMs]");
      }
      await settingsInit(delay);
      return;
    }
    case "pause":
      await setPaused(true);
      return;
    case "unpause":
      await setPaused(false);
      return;
    default:
      throw new Error("Use: status | settings-init | pause | unpause");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
