import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { ProtocolSDK } from "../../../sdk/protocol";
import type { Session, TransactionSession, WalletAdapter, WalletBalance, WalletConnection, WalletContext, WalletInfo } from "../../../sdk/types";

import { ADDRESS_STORAGE_KEY, DEMO_ACTOR_LIST, type ActorId } from "../demo/actors";
import type { DemoFault } from "../demo/store";
import { ProtocolError, WalletActionError } from "../lib/errors";
import { readPublicConfig } from "../config";
import { Cip30WalletAdapter } from "../wallet/cip30WalletAdapter";
import { APP_ROUTE, openMode, resolveMode, type AppMode } from "./mode";
import { createServices } from "./services";

type DemoControls = {
  actorId: ActorId;
  fault: DemoFault | null;
  rejectArmed: boolean;
  busy: boolean;
  switchActor: (actorId: ActorId) => Promise<void>;
  reset: () => Promise<void>;
  setFault: (fault: DemoFault | null) => void;
  /** Store changes, so the guided run can retick itself without a reload. */
  subscribe: (listener: () => void) => () => void;
  armSignatureRejection: () => void;
  exitDemo: () => void;
};

type AppContextValue = {
  mode: AppMode;
  sdk: ProtocolSDK;
  wallet: WalletAdapter;
  booting: boolean;
  session: Session | null;
  connection: WalletConnection | null;
  balance: WalletBalance | null;
  wallets: WalletInfo[];
  authError: string | null;
  connectWallet: (walletId: string) => Promise<void>;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  ensureAccount: () => Promise<WalletContext>;
  signTx: (unsignedTxCbor: string) => Promise<string>;
  enterDemo: () => void;
  demo: DemoControls | null;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [services] = useState(() => createServices(resolveMode()));
  const config = useMemo(() => readPublicConfig(), []);
  const addressRef = useRef<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [connection, setConnection] = useState<WalletConnection | null>(null);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [wallets, setWallets] = useState<WalletInfo[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actorId, setActorId] = useState<ActorId>("mock_developer");
  const [fault, setFaultState] = useState<DemoFault | null>(null);
  const [rejectArmed, setRejectArmed] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const logout = useCallback(async () => {
    await services.sdk.logout();
    await services.wallet.disconnect();
    sessionStorage.removeItem(ADDRESS_STORAGE_KEY);
    addressRef.current = null;
    setSession(null);
    setBalance(null);
    setConnection(null);
  }, [services]);

  const refreshWallet = useCallback(async () => {
    setWallets(await services.wallet.listAvailableWallets());
    const next = await services.wallet.getConnection();
    setConnection(next);
    if (next) setBalance(await services.wallet.getBalance());
    else setBalance(null);
    return next;
  }, [services]);

  const login = useCallback(async () => {
    if (config.blocked) {
      throw new ProtocolError({ code: "WRONG_NETWORK", message: config.blocked, retryable: true });
    }
    const context = await services.wallet.getContext();
    if (context.networkId === 1) {
      throw new ProtocolError({
        code: "WRONG_NETWORK",
        message: "La billetera está en la red principal. Cambiala a la red de prueba para continuar.",
        retryable: true,
      });
    }
    const challenge = await services.sdk.requestAuthChallenge(context.changeAddress, context.networkId);
    const current = await services.wallet.getConnection();
    if (!current || current.changeAddress !== context.changeAddress || challenge.addressHex !== context.changeAddress) {
      throw new WalletActionError("ACCOUNT_CHANGED", "La cuenta cambió antes de firmar el ingreso.");
    }
    const proof = await services.wallet.signData(challenge.addressHex, challenge.payloadHex);
    const next = await services.sdk.verifyAuth({
      challengeId: challenge.id,
      signature: proof.signature,
      key: proof.key,
    });
    sessionStorage.setItem(ADDRESS_STORAGE_KEY, challenge.addressHex);
    addressRef.current = challenge.addressHex;
    setSession(next);
    setConnection(current);
    setBalance(await services.wallet.getBalance());
    setAuthError(null);
  }, [config.blocked, services]);

  const ensureAccount = useCallback(async () => {
    const context = await services.wallet.getContext();
    if (!addressRef.current || context.changeAddress !== addressRef.current) {
      await logout();
      throw new WalletActionError("ACCOUNT_CHANGED", "La cuenta de la billetera cambió. Volvé a ingresar.");
    }
    return context;
  }, [logout, services]);

  const signTx = useCallback(
    async (unsignedTxCbor: string) => {
      await ensureAccount();
      try {
        return await services.wallet.signTx(unsignedTxCbor, true);
      } catch (error) {
        if (error instanceof WalletActionError && error.code === "ACCOUNT_CHANGED") await logout();
        throw error;
      }
    },
    [ensureAccount, logout, services],
  );

  const connectWallet = useCallback(
    async (walletId: string) => {
      await services.wallet.connect(walletId);
      await refreshWallet();
      setAuthError(null);
    },
    [refreshWallet, services],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (new URLSearchParams(window.location.search).get("reset") === "1" && services.demo) {
          await services.demo.store.reset();
          const url = new URL(window.location.href);
          url.searchParams.delete("reset");
          window.history.replaceState(null, "", `${url.pathname}${url.search}`);
        }
        if (services.wallet instanceof Cip30WalletAdapter) await services.wallet.restore();
        if (services.demo) {
          const selected = await services.demo.wallet.getActorId();
          if (!cancelled) setActorId(selected);
        }
        const existing = await services.sdk.getSession();
        const storedHex = sessionStorage.getItem(ADDRESS_STORAGE_KEY);
        if (existing && storedHex) {
          if (services.demo) await services.demo.wallet.connect("demo");
          const conn = await services.wallet.getConnection();
          if (conn?.changeAddress === storedHex) {
            addressRef.current = storedHex;
            if (!cancelled) {
              setSession(existing);
              setConnection(conn);
              setBalance(await services.wallet.getBalance());
            }
          } else {
            await services.sdk.logout();
            sessionStorage.removeItem(ADDRESS_STORAGE_KEY);
          }
        } else if (existing) {
          await services.sdk.logout();
        }
        // Demo mode signs itself in. Asking a visitor to pick an identity
        // before anything is on screen is the step where the demo lost them.
        if (services.demo && !cancelled) {
          const current = await services.sdk.getSession();
          if (!current) {
            try {
              await services.demo.wallet.connect("demo");
              await refreshWallet();
              await login();
            } catch {
              /* the visitor can still pick an identity by hand */
            }
          }
        }
        if (!cancelled) setWallets(await services.wallet.listAvailableWallets());
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [services]);

  useEffect(() => {
    if (!services.demo) return;
    return services.demo.store.subscribe(() => {
      setFaultState(services.demo?.store.fault ?? null);
      setRejectArmed(services.demo?.store.rejectNextSignature ?? false);
    });
  }, [services]);

  useEffect(() => {
    const onFocus = () => {
      void (async () => {
        const conn = await services.wallet.getConnection();
        setConnection(conn);
        if (addressRef.current && conn && conn.changeAddress !== addressRef.current) {
          await logout();
          setAuthError("ACCOUNT_CHANGED");
          return;
        }
        if (conn) setBalance(await services.wallet.getBalance());
        setWallets(await services.wallet.listAvailableWallets());
      })();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [logout, services]);

  const demo = useMemo<DemoControls | null>(() => {
    if (!services.demo) return null;
    return {
      actorId,
      fault,
      rejectArmed,
      busy: demoBusy,
      switchActor: async (nextActor) => {
        if (demoBusy) return;
        setDemoBusy(true);
        setAuthError(null);
        try {
          await logout();
          await services.demo?.wallet.setActor(nextActor);
          setActorId(nextActor);
          await services.demo?.wallet.connect("demo");
          await refreshWallet();
          await login();
        } catch (error) {
          setAuthError("DEMO_SWITCH");
        } finally {
          setDemoBusy(false);
        }
      },
      reset: async () => {
        await services.demo?.store.reset();
        sessionStorage.removeItem(ADDRESS_STORAGE_KEY);
        openMode("demo", APP_ROUTE);
      },
      subscribe: (listener) => services.demo?.store.subscribe(listener) ?? (() => {}),
      setFault: (next) => {
        if (services.demo) services.demo.store.fault = next;
      },
      armSignatureRejection: () => {
        if (services.demo) services.demo.store.rejectNextSignature = true;
      },
      exitDemo: () => openMode("live", APP_ROUTE),
    };
  }, [actorId, demoBusy, fault, login, logout, refreshWallet, rejectArmed, services.demo]);

  const value: AppContextValue = {
    mode: services.mode,
    sdk: services.sdk,
    wallet: services.wallet,
    booting,
    session,
    connection,
    balance,
    wallets,
    authError,
    connectWallet,
    login,
    logout,
    ensureAccount,
    signTx,
    enterDemo: () => openMode("demo", APP_ROUTE),
    demo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp tiene que usarse dentro de AppProvider");
  return value;
}

export function actorLabel(actorId: ActorId): string {
  return DEMO_ACTOR_LIST.find((actor) => actor.id === actorId)?.label ?? actorId;
}

export type { TransactionSession };
