import type {
  CborHex,
  DataSignature,
  Hex,
  WalletAdapter,
  WalletBalance,
  WalletConnection,
  WalletContext,
  WalletInfo,
} from "../../../sdk/types";

import { parseCardanoValue } from "../lib/cbor";
import { WalletActionError } from "../lib/errors";
import { isCip30Wallet, isEnabledApi, mapCip30Error, readCardanoInjectors } from "./cip30";
import type { Cip30Api } from "./cip30Types";

const LAST_WALLET_KEY = "cedo.cip30.walletId";

/**
 * Browser CIP-30 adapter. `signTx(cbor, true)` returns the witness set from the
 * extension. This adapter never submits a transaction and never sees a seed.
 */
export class Cip30WalletAdapter implements WalletAdapter {
  private api: Cip30Api | null = null;
  private walletId: string | null = null;

  async listAvailableWallets(): Promise<WalletInfo[]> {
    const wallets: WalletInfo[] = [];
    for (const [id, value] of Object.entries(readCardanoInjectors())) {
      if (!isCip30Wallet(value)) continue;
      wallets.push({ id, name: value.name, icon: value.icon || undefined });
    }
    return wallets;
  }

  async connect(walletId: string): Promise<void> {
    const injected = readCardanoInjectors()[walletId];
    if (!isCip30Wallet(injected)) {
      throw new Error("Esa billetera no está disponible en este navegador.");
    }
    try {
      const api = await injected.enable();
      if (!isEnabledApi(api)) throw new Error("La billetera no expuso la API esperada.");
      this.api = api;
      this.walletId = walletId;
      sessionStorage.setItem(LAST_WALLET_KEY, walletId);
    } catch (error) {
      throw asWalletError(error);
    }
  }

  async disconnect(): Promise<void> {
    this.api = null;
    this.walletId = null;
    sessionStorage.removeItem(LAST_WALLET_KEY);
  }

  /** Reattach a wallet the user already authorized. Does not prompt when `isEnabled` is false. */
  async restore(): Promise<boolean> {
    const walletId = sessionStorage.getItem(LAST_WALLET_KEY);
    if (!walletId) return false;
    const injected = readCardanoInjectors()[walletId];
    if (!isCip30Wallet(injected)) return false;
    try {
      if (!(await injected.isEnabled())) return false;
      const api = await injected.enable();
      if (!isEnabledApi(api)) return false;
      this.api = api;
      this.walletId = walletId;
      return true;
    } catch {
      return false;
    }
  }

  async getConnection(): Promise<WalletConnection | null> {
    if (!this.api || !this.walletId) return null;
    try {
      const [networkId, changeAddress] = await Promise.all([
        this.api.getNetworkId(),
        this.api.getChangeAddress(),
      ]);
      return { walletId: this.walletId, networkId, changeAddress };
    } catch {
      return null;
    }
  }

  async getContext(): Promise<WalletContext> {
    const api = this.requireApi();
    try {
      const [networkId, changeAddress, usedAddresses, unusedAddresses, utxos, collateral] = await Promise.all([
        api.getNetworkId(),
        api.getChangeAddress(),
        api.getUsedAddresses(),
        api.getUnusedAddresses(),
        api.getUtxos(),
        api.getCollateral ? api.getCollateral().catch(() => []) : Promise.resolve([]),
      ]);
      return {
        networkId,
        changeAddress,
        usedAddresses: usedAddresses ?? [],
        unusedAddresses: unusedAddresses ?? [],
        utxos: utxos ?? [],
        collateral: collateral ?? [],
      };
    } catch (error) {
      throw asWalletError(error);
    }
  }

  async getBalance(): Promise<WalletBalance> {
    const api = this.requireApi();
    try {
      const parsed = parseCardanoValue(await api.getBalance());
      return { lovelace: parsed.lovelace, assets: parsed.assets };
    } catch (error) {
      throw asWalletError(error);
    }
  }

  async signData(addressHex: Hex, payloadHex: Hex): Promise<DataSignature> {
    const api = this.requireApi();
    try {
      const signed = await api.signData(addressHex, payloadHex);
      if (!signed?.signature || !signed.key) throw new Error("La billetera no devolvió la prueba de ingreso.");
      return { signature: signed.signature, key: signed.key };
    } catch (error) {
      throw asWalletError(error);
    }
  }

  async signTx(unsignedTxCbor: CborHex, partialSign: true): Promise<CborHex> {
    if (partialSign !== true) {
      throw new Error("La aplicación solo pide una firma parcial.");
    }
    const api = this.requireApi();
    try {
      const witnesses = await api.signTx(unsignedTxCbor, true);
      if (typeof witnesses !== "string" || witnesses.length === 0) {
        throw new Error("La billetera no devolvió el conjunto de firmas.");
      }
      return witnesses;
    } catch (error) {
      throw asWalletError(error);
    }
  }

  private requireApi(): Cip30Api {
    if (!this.api) throw new Error("Conectá una billetera para continuar.");
    return this.api;
  }
}

function asWalletError(error: unknown): Error {
  const mapped = mapCip30Error(error);
  const code = "code" in mapped ? mapped.code : undefined;
  if (code === "ACCOUNT_CHANGED" || code === "WALLET_REJECTED") {
    return new WalletActionError(code, mapped.message);
  }
  return mapped;
}
