// Same public-network names cardano-init writes to CARDANO_NETWORK.
// preprod and preview are testnets (network id 0). mainnet is refused.
export const NETWORKS = ["preview", "preprod", "mainnet"] as const;
export type NetworkName = (typeof NETWORKS)[number];

export type PublicConfig = {
  network: NetworkName;
  apiKey: string;
  problem: string | null;
};

function isNetworkName(value: string): value is NetworkName {
  return (NETWORKS as readonly string[]).includes(value);
}

/** Network and Demeter key from the repo root .env (see vite.config.ts). */
export function readPublicConfig(): PublicConfig {
  const raw = (import.meta.env.CARDANO_NETWORK ?? "preprod").trim();
  const apiKey = (import.meta.env.DEMETER_API_KEY ?? "").trim();

  if (!isNetworkName(raw)) {
    return {
      network: "preprod",
      apiKey,
      problem: `CARDANO_NETWORK debe ser preprod (ahora es "${raw}").`,
    };
  }
  if (raw === "mainnet") {
    return {
      network: raw,
      apiKey,
      problem: "Esta app no usa mainnet. Dejá CARDANO_NETWORK=preprod en .env.",
    };
  }
  return { network: raw, apiKey, problem: null };
}

/**
 * Demeter's Blockfrost-compatible API. The key is the first label of the host,
 * the same URL the off-chain component builds in off-chain/src/node.ts.
 */
export function demeterUrl(network: "preview" | "preprod", apiKey: string): string {
  return `https://${apiKey}.cardano-${network}.blockfrost-m1.demeter.run/api/v0`;
}
