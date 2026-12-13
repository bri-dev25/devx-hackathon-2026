/**
 * Links out to the public Cardano Preprod explorer.
 *
 * Only for a hash the SDK actually returned, and only in live mode: the demo
 * store's hashes are fabricated, so linking them would send a visitor to a
 * page that does not exist and present a made-up transaction as real.
 */
const PREPROD_TX = "https://preprod.cardanoscan.io/transaction/";

export function explorerTxUrl(txHash: string, mode: "demo" | "live"): string | null {
  if (mode !== "live") return null;
  if (!/^[0-9a-f]{64}$/i.test(txHash)) return null;
  return `${PREPROD_TX}${txHash.toLowerCase()}`;
}
