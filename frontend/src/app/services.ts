import type { ProtocolSDK } from "../../../sdk/protocol";
import type { WalletAdapter } from "../../../sdk/types";

import { getSharedDemoStore, type DemoStore } from "../demo/store";
import { MockProtocolSDK } from "../protocol/mockProtocolSdk";
import { UnavailableProtocolSDK } from "../protocol/unavailableProtocolSdk";
import { Cip30WalletAdapter } from "../wallet/cip30WalletAdapter";
import { MockWalletAdapter } from "../wallet/mockWalletAdapter";
import type { AppMode } from "./mode";

export type AppServices = {
  mode: AppMode;
  sdk: ProtocolSDK;
  wallet: WalletAdapter;
  /** Present only in demo. Screens never touch it; the shell uses it for the actor switcher. */
  demo: { store: DemoStore; wallet: MockWalletAdapter } | null;
};

/**
 * Single injection point. Demo pairs the mock SDK with the mock wallet.
 * Live pairs the CIP-30 adapter with Luis's SDK.
 * Replace `createLiveProtocolSDK` when that SDK is ready — screens stay the same.
 */
export function createServices(mode: AppMode): AppServices {
  if (mode === "demo") {
    const store = getSharedDemoStore();
    // Just enough delay to show a pending state, not enough to make a section
    // change feel slow. 160/280ms was the main cause of the sluggishness
    // reported in testing: every screen paid it on every navigation.
    const wallet = new MockWalletAdapter(store, { latencyMs: 40 });
    return {
      mode,
      sdk: new MockProtocolSDK(store, { latencyMs: 70 }),
      wallet,
      demo: { store, wallet },
    };
  }
  return {
    mode,
    sdk: createLiveProtocolSDK(),
    wallet: new Cip30WalletAdapter(),
    demo: null,
  };
}

/**
 * ─────────────────────────────────────────────────────────────────────────
 *  LUIS: este es el único punto a conectar.
 *
 *  Devolvé acá tu implementación de `ProtocolSDK` (`sdk/protocol.ts`, sin
 *  cambios) y toda la app pasa a operar contra Preprod real. Ninguna pantalla
 *  cambia: los permisos salen de `allowedActions` y `canSign`, no del diseño.
 *
 *  Si una operación todavía no está lista, rechazá con un `ProtocolError` y
 *  su `code`: la interfaz ya muestra el mensaje y deja el resto usable.
 *
 *  Contexto, cómo probarlo y las tres decisiones que necesito de vos:
 *  docs/HANDOFF-FRONTEND.md
 * ─────────────────────────────────────────────────────────────────────────
 */
export function createLiveProtocolSDK(): ProtocolSDK {
  return new UnavailableProtocolSDK();
}
