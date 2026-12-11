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

import { DEMO_ASSET, actorByAddress, type ActorId } from "../demo/actors";
import type { DemoStore } from "../demo/store";
import { mockDataSignature, mockWitness } from "../demo/witness";
import { WalletActionError } from "../lib/errors";

/** Demo wallet. One injector, three switchable identities, no extension and no seed. */
export class MockWalletAdapter implements WalletAdapter {
  latencyMs: number;
  private connected = false;

  constructor(
    private readonly store: DemoStore,
    options: { latencyMs?: number } = {},
  ) {
    this.latencyMs = options.latencyMs ?? 0;
  }

  listAvailableWallets(): Promise<WalletInfo[]> {
    return Promise.resolve([{ id: "demo", name: "Billetera demo" }]);
  }

  connect(walletId: string): Promise<void> {
    return this.store.exclusive(async () => {
      if (walletId !== "demo") throw new Error("Esa billetera demo no existe.");
      await this.pause();
      this.connected = true;
    });
  }

  disconnect(): Promise<void> {
    return this.store.exclusive(async () => {
      this.connected = false;
    });
  }

  setActor(actorId: ActorId): Promise<void> {
    return this.store.exclusive(async () => {
      if (!actorByAddress(actorId)) throw new Error("Identidad demo desconocida.");
      this.store.current.selectedActorId = actorId;
    });
  }

  getActorId(): Promise<ActorId> {
    return this.store.exclusive(async () => this.store.current.selectedActorId);
  }

  getConnection(): Promise<WalletConnection | null> {
    return this.store.exclusive(async () => {
      if (!this.connected) return null;
      const actor = this.actor();
      return { walletId: "demo", networkId: 0, changeAddress: actor.addressHex };
    });
  }

  getContext(): Promise<WalletContext> {
    return this.store.exclusive(async () => {
      await this.pause();
      const actor = this.actor();
      if (!this.connected) throw new Error("Conectá la billetera demo para continuar.");
      return {
        networkId: 0,
        changeAddress: actor.addressHex,
        usedAddresses: [actor.addressHex],
        unusedAddresses: [],
        utxos: [`mock-utxo.${actor.addressHex}`],
        collateral: [`mock-collateral.${actor.addressHex}`],
      };
    });
  }

  getBalance(): Promise<WalletBalance> {
    return this.store.exclusive(async () => {
      const actor = this.actor();
      if (!this.connected) throw new Error("Conectá la billetera demo para continuar.");
      const balance = this.store.current.balances[actor.address];
      return {
        lovelace: balance?.lovelace ?? "0",
        assets: [{ assetId: DEMO_ASSET.id, amount: balance?.tusd ?? "0" }],
      };
    });
  }

  signData(addressHex: Hex, payloadHex: Hex): Promise<DataSignature> {
    return this.store.exclusive(async () => {
      await this.pause();
      this.assertConnected();
      this.consumeRejection();
      const actor = this.actor();
      if (addressHex !== actor.addressHex) {
        throw new WalletActionError("ACCOUNT_CHANGED", "La cuenta de la billetera demo no coincide.");
      }
      return mockDataSignature(addressHex, payloadHex);
    });
  }

  signTx(unsignedTxCbor: CborHex, partialSign: true): Promise<CborHex> {
    return this.store.exclusive(async () => {
      if (partialSign !== true) throw new Error("La aplicación solo pide una firma parcial.");
      await this.pause();
      this.assertConnected();
      this.consumeRejection();
      const actor = this.actor();
      const parts = unsignedTxCbor.split(".");
      const txBodyHash = parts[parts.length - 1] ?? "";
      if (parts.length !== 3 || parts[0] !== "mock-unsigned" || !txBodyHash) {
        throw new Error("La operación de demostración no es válida para la billetera demo.");
      }
      return mockWitness(actor.paymentKeyHash, txBodyHash);
    });
  }

  private actor() {
    const actor = actorByAddress(this.store.current.selectedActorId);
    if (!actor) throw new Error("Identidad demo desconocida.");
    return actor;
  }

  private assertConnected(): void {
    if (!this.connected) throw new Error("Conectá la billetera demo para continuar.");
  }

  private consumeRejection(): void {
    if (!this.store.rejectNextSignature) return;
    this.store.rejectNextSignature = false;
    throw new WalletActionError(
      "WALLET_REJECTED",
      "Rechazaste la firma en la billetera demo. La operación sigue vigente.",
    );
  }

  private async pause(): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
  }
}

export const DEMO_WALLET_ID = "demo";
