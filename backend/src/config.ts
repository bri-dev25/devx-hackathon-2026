export type BackendConfig = {
  network: "preprod";
  host: string;
  port: number;
  dataDir: string;
  publicBaseUrl: string;
  frontendOrigin: string;
  provider:
    | { kind: "yaci"; url: string; adminUrl?: string }
    | { kind: "blockfrost"; url: string };
};

function nonBlank(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadBackendConfig(
  env: Record<string, string | undefined> = process.env,
): BackendConfig {
  const network = nonBlank(env.CARDANO_NETWORK) ?? "preprod";
  if (network !== "preprod") {
    throw new Error("Protocol backend supports only CARDANO_NETWORK=preprod");
  }
  const port = Number(nonBlank(env.PROTOCOL_PORT) ?? "8787");
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
    throw new Error("PROTOCOL_PORT must be an integer from 1 to 65535");
  }

  const indexerUrl = nonBlank(env.INDEXER_URL);
  const apiKey = nonBlank(env.DEMETER_API_KEY);
  if (!indexerUrl && !apiKey) {
    throw new Error("Set INDEXER_URL for Yaci or DEMETER_API_KEY for Preprod");
  }
  const provider: BackendConfig["provider"] = indexerUrl
    ? {
        kind: "yaci",
        url: indexerUrl,
        ...(nonBlank(env.YACI_ADMIN_URL)
          ? { adminUrl: nonBlank(env.YACI_ADMIN_URL) }
          : {}),
      }
    : {
        kind: "blockfrost",
        url: `https://${apiKey}.cardano-preprod.blockfrost-m1.demeter.run/api/v0`,
      };

  return {
    network: "preprod",
    host: nonBlank(env.PROTOCOL_HOST) ?? "127.0.0.1",
    port,
    dataDir: nonBlank(env.PROTOCOL_DATA_DIR) ?? ".data",
    publicBaseUrl:
      nonBlank(env.PROTOCOL_PUBLIC_BASE_URL) ?? `http://localhost:${port}`,
    frontendOrigin:
      nonBlank(env.PROTOCOL_FRONTEND_ORIGIN) ?? "http://localhost:5173",
    provider,
  };
}
