import { BlockfrostProvider, BrowserWallet } from "@meshsdk/core";

import { demeterUrl, type NetworkName } from "./config";

export type InstalledWallet = {
  id: string;
  name: string;
  icon: string;
};

export type ConnectedWallet = {
  name: string;
  address: string;
  networkId: number;
};

export function listWallets(): InstalledWallet[] {
  try {
    // `id` is the CIP-30 key (`window.cardano[id]`). `name` is the label.
    return BrowserWallet.getInstalledWallets().map((wallet) => ({
      id: wallet.id,
      name: wallet.name,
      icon: wallet.icon,
    }));
  } catch {
    return [];
  }
}

export async function connectWallet(walletName: string): Promise<ConnectedWallet> {
  const wallet = await BrowserWallet.enable(walletName);
  const [address, networkId] = await Promise.all([
    wallet.getChangeAddress(),
    wallet.getNetworkId(),
  ]);
  return { name: walletName, address, networkId };
}

/** Lovelace held at `address` on the configured public network. */
export async function fetchLovelace(
  network: NetworkName,
  apiKey: string,
  address: string,
): Promise<string> {
  if (network === "mainnet") {
    throw new Error("mainnet no está habilitado");
  }
  const provider = new BlockfrostProvider(demeterUrl(network, apiKey));
  try {
    // Mesh's Blockfrost provider returns a unit → quantity map, not an Asset[].
    const assets = await provider.fetchAddressAssets(address);
    return assets.lovelace ?? "0";
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // An address with no preprod history is a 404, which is an empty balance.
    if (/404|not found/i.test(message)) return "0";
    throw err;
  }
}

export function formatAda(lovelace: string): string {
  const value = BigInt(lovelace);
  const whole = value / 1_000_000n;
  const frac = (value % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac.length > 0 ? `${whole}.${frac} ADA` : `${whole} ADA`;
}
