import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { settingsRefFor, type PositionProvider, type SettingsRef } from "devx-hackathon-2026-off-chain";
import type { Asset } from "devx-hackathon-2026-sdk/types";
import { clearChainReadCache, createProvider, loadDeployment, resolveNetwork, transactionSlotTime } from "devx-hackathon-2026-off-chain/node";
import { ChallengeService } from "./auth/challenges.js";
import { CardanoFoundationCip30Verifier } from "./auth/cip30Verifier.js";
import { SessionService } from "./auth/sessions.js";
import { Reconciler } from "./chain/reconciler.js";
import { loadBackendConfig } from "./config.js";
import { DocumentService } from "./documents/service.js";
import { loadPaymentAsset } from "./domain/assets.js";
import { OfferService } from "./domain/offers.js";
import { PositionService } from "./domain/positions.js";
import { TransferService } from "./domain/transfers.js";
import { createProtocolServer } from "./http/server.js";
import { JsonRepository } from "./store/jsonRepository.js";
import { emptyProtocolState } from "./store/schema.js";
import { ActivationService, type PositionNetwork } from "./transactions/activation.js";
import { InstallmentService } from "./transactions/installments.js";
import { TransactionSessionService } from "./transactions/sessionService.js";
import { TransferSettlementService } from "./transactions/transfers.js";
import { MeshTransactionWitnessEngine } from "./transactions/witnesses.js";

async function main() {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const env = join(root, ".env");
  if (existsSync(env)) process.loadEnvFile(env);
  const config = loadBackendConfig();
  const provider = createProvider(config.provider);
  const network = await resolveNetwork(config, provider);
  const deployment = loadDeployment(process.env.PROTOCOL_SETTINGS_FILE || join(root, "off-chain", "settings.json"));
  if (!deployment) throw new Error("Missing Settings deployment file");
  const settings = settingsRefFor(deployment, 0);
  const asset = loadPaymentAsset();
  if (!/^[0-9a-f]{56}(?:[0-9a-f]{2}){0,32}$/.test(asset.id) &&
      !(config.provider.kind === "yaci" && asset.id === "lovelace")) {
    throw new Error("Set PAYMENT_ASSET_ID to the Cardano tUSD asset unit");
  }
  const server = wireProtocolServer({ ...config, provider, network, settings, asset });
  server.listen(config.port, config.host, () => console.log(`Protocol API listening on ${config.host}:${config.port}`));
}

export function wireProtocolServer(config: {
  provider: PositionProvider;
  network: PositionNetwork;
  settings: SettingsRef;
  asset: Asset;
  dataDir: string;
  frontendOrigin: string;
  publicBaseUrl: string;
}) {
  const { provider, network, settings, asset } = config;
  const repository = new JsonRepository(join(config.dataDir, "state.json"), emptyProtocolState);
  const auth = new SessionService(repository);
  const challenges = new ChallengeService(repository, auth, new CardanoFoundationCip30Verifier(), {
    origin: config.frontendOrigin,
  });
  const documents = new DocumentService(repository, join(config.dataDir, "documents"));
  const offers = new OfferService(repository, documents, { asset, publicBaseUrl: config.frontendOrigin });
  const positions = new PositionService(repository, provider);
  const transfers = new TransferService(repository, positions, config.frontendOrigin);
  const transactions = new TransactionSessionService(repository, new MeshTransactionWitnessEngine(), {
    async submitTx(cbor) {
      try {
        return await provider.submitTx(cbor);
      } finally {
        clearChainReadCache(provider);
      }
    },
  });
  const reconciler = new Reconciler(repository, provider, typeof network === "object"
    ? (slot) => transactionSlotTime(network, slot)
    : undefined);
  const activation = new ActivationService(repository, offers, transactions, provider, network, settings);
  const installments = new InstallmentService(repository, positions, transactions, provider, network, settings);
  const settlement = new TransferSettlementService(repository, transfers, positions, transactions, provider, network, settings);
  return createProtocolServer({
    auth, challenges, documents, offers, positions, transfers, transactions, reconciler,
    activation, installments, settlement, asset,
  }, { origin: config.frontendOrigin, secure: new URL(config.publicBaseUrl).protocol === "https:" });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch(() => {
  console.error("Protocol API could not start. Check the provider, Settings deployment, payment asset, and local configuration.");
  process.exitCode = 1;
});
