export type Cip30Api = {
  getNetworkId(): Promise<number>;
  getChangeAddress(): Promise<string>;
  getUsedAddresses(): Promise<string[]>;
  getUnusedAddresses(): Promise<string[]>;
  getUtxos(): Promise<string[] | undefined>;
  getCollateral?(params?: { amount?: string }): Promise<string[] | undefined>;
  getBalance(): Promise<string>;
  signData(address: string, payload: string): Promise<{ signature: string; key: string }>;
  signTx(tx: string, partialSign?: boolean): Promise<string>;
};

export type Cip30InitialApi = {
  name: string;
  icon: string;
  apiVersion: string;
  enable(): Promise<Cip30Api>;
  isEnabled(): Promise<boolean>;
};

declare global {
  interface Window {
    cardano?: Record<string, unknown>;
  }
}
