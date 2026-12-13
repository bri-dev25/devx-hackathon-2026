import type { ProtocolSDK } from "../../../sdk/protocol";
import type { WalletAdapter } from "../../../sdk/types";

import { getSharedDemoStore, type DemoStore } from "../demo/store";
import { MockProtocolSDK } from "../protocol/mockProtocolSdk";
import { LiveProtocolSDK } from "../protocol/liveProtocolSdk";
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
 *  Reading is real: positions are UTxOs at the validator address and the
 *  datum is their financial state. Paying and transferring are built and
 *  tested in off-chain/src/position.ts; wiring them through here is the next
 *  step, and until then those calls fail loudly instead of pretending.
 *
 *  Contexto y decisiones: docs/HANDOFF-FRONTEND.md
 * ─────────────────────────────────────────────────────────────────────────
 */
export function createLiveProtocolSDK(): ProtocolSDK {
  return new LiveProtocolSDK(PREPROD_POSITION_SCRIPT, PREPROD_ID_POLICY);
}

/** Where the first contract lives. Published in the README. */
export const PREPROD_POSITION_SCRIPT =
  "addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej";
export const PREPROD_ID_POLICY =
  "9e4f5a16a9b5f0e773dba7ccb2705edeb8bda5c6bab5adcd1fd3734b";
