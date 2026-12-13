import type { ProtocolSDK } from "../../../sdk/protocol";
import type { WalletAdapter } from "../../../sdk/types";

import { getSharedDemoStore, type DemoStore } from "../demo/store";
import { MockProtocolSDK } from "../protocol/mockProtocolSdk";
import { LiveProtocolSDK } from "../protocol/liveProtocolSdk";
import { HttpProtocolSDK } from "../../../sdk/httpProtocolSdk";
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
 *  The live protocol, on Cardano Preprod.
 *
 *  Positions are read directly from Preprod. Local development can enable
 *  a payment preview through the server-side builder.
 *
 *  Contexto y decisiones: docs/HANDOFF-FRONTEND.md
 * ─────────────────────────────────────────────────────────────────────────
 */
export function createLiveProtocolSDK(): ProtocolSDK {
  if (import.meta.env.DEV && import.meta.env.VITE_PROTOCOL_BACKEND === "1") {
    return new HttpProtocolSDK("");
  }
  const preview = import.meta.env.DEV && import.meta.env.VITE_PREPROD_PAYMENT_PREVIEW === "1"
    ? {
        positionId: "ROJAS1798-4B",
        recipient: "addr_test1qrhhzakxenqdx68qezss6sjxw8gp4hm2dp370ywaulmgjwy4qs0geaxt2fls2qlzkcttel0sfn08em07k5h0dpmluemq3e8hy5",
      }
    : undefined;
  return new LiveProtocolSDK(PREPROD_POSITION_SCRIPT, PREPROD_ID_POLICY, undefined, preview);
}

/** Where the first contract lives. Published in the README. */
export const PREPROD_POSITION_SCRIPT =
  "addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej";
export const PREPROD_ID_POLICY =
  "9e4f5a16a9b5f0e773dba7ccb2705edeb8bda5c6bab5adcd1fd3734b";
