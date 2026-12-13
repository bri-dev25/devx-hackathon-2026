import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { ID, Offer, PositionSummary, TransferRequest } from "../../../sdk/types";
import type { ProtocolSDK } from "../../../sdk/protocol";

import { transferNeedsAction } from "../lib/property";
import { useApp } from "./AppContext";

/**
 * Everything the signed-in account takes part in, loaded once per session.
 *
 * Before this, the navigation, the dashboard and each list screen all called
 * `getPositions` / `getOffers` / `getTransferRequests` on their own, so moving
 * between sections re-fetched the same three lists and the screen sat on a
 * spinner every time. One load, shared, revalidated on demand: a section
 * change is now instant, and a completed operation refreshes every screen
 * that shows it instead of only the one that triggered it.
 */
export type Workspace = {
  positions: PositionSummary[];
  offers: Offer[];
  transfers: TransferRequest[];
  /** True only until the first load lands; a reload keeps the data on screen. */
  loading: boolean;
  revalidating: boolean;
  error: unknown;
  reload: () => Promise<void>;
  capabilities: Capabilities;
};

/**
 * Which sections this account needs — derived from the contracts it is part of,
 * never from a role registry. Any authenticated wallet can issue an offer, so
 * `issuesOffers` only says "this account has issued one", not "this account is
 * a registered developer" (docs/DECISIONS.md D04).
 */
export type Capabilities = {
  holdsPositions: boolean;
  issuesOffers: boolean;
  receivesOffers: boolean;
  /** Developer on at least one contract: has collections to watch. */
  collects: boolean;
  /** Transfer requests waiting on this account. */
  pendingTransfers: number;
  /** Offers this account was designated on and can still activate. */
  pendingInvitations: number;
  /** Instalments due or overdue on contracts this account holds. */
  duePayments: number;
};

const EMPTY: Capabilities = {
  holdsPositions: false,
  issuesOffers: false,
  receivesOffers: false,
  collects: false,
  pendingTransfers: 0,
  pendingInvitations: 0,
  duePayments: 0,
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { sdk, session } = useApp();
  const [positions, setPositions] = useState<PositionSummary[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [revalidating, setRevalidating] = useState(false);
  const [error, setError] = useState<unknown>(null);
  /**
   * Which account the data on screen belongs to.
   *
   * Derived rather than a `loading` flag, because a flag is only set once the
   * effect runs — one render too late. For that render the new account's name
   * was already on screen above the previous account's empty state, which is
   * exactly the inconsistency testing reported when switching profiles.
   */
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const requested = useRef<string | null>(null);
  const key = session?.userId ?? null;
  const loading = key !== null && loadedKey !== key;

  const read = useCallback(
    async (first: boolean) => {
      if (!first) setRevalidating(true);
      try {
        const [held, issued, nextOffers, nextTransfers] = await Promise.all([
          sdk.getPositions(),
          sdk.getIssuedPositions(),
          sdk.getOffers(),
          sdk.getTransferRequests(),
        ]);
        setOffers(nextOffers);
        setTransfers(nextTransfers);
        setPositions(await withIssued(sdk, [...held, ...issued], nextTransfers));
        setError(null);
      } catch (caught) {
        setError(caught);
      } finally {
        setRevalidating(false);
      }
    },
    [sdk],
  );

  // One load per account. Switching identity drops the previous account's
  // contracts first, so they are never shown under the new name.
  useEffect(() => {
    if (requested.current === key) return;
    requested.current = key;
    setPositions([]);
    setOffers([]);
    setTransfers([]);
    if (!key) {
      setLoadedKey(null);
      return;
    }
    let cancelled = false;
    void read(true).finally(() => {
      if (!cancelled) setLoadedKey(key);
    });
    return () => {
      cancelled = true;
    };
  }, [key, read]);

  const capabilities = useMemo<Capabilities>(() => {
    if (!session) return EMPTY;
    const me = session.address;
    const issued = offers.filter((offer) => offer.developerAddress === me);
    const received = offers.filter((offer) => offer.buyerAddress === me);
    return {
      holdsPositions: positions.some((position) => position.holderAddress === me),
      issuesOffers: issued.length > 0,
      receivesOffers: received.length > 0,
      collects: issued.length > 0 || transfers.some((request) => request.developerAddress === me),
      pendingTransfers: transfers.filter(
        (request) => transferNeedsAction(request.status) && request.allowedActions.length > 0,
      ).length,
      pendingInvitations: received.filter((offer) => offer.allowedActions.includes("START_ACTIVATION")).length,
      duePayments: positions.filter((position) => installmentDue(position, me)).length,
    };
  }, [offers, positions, session, transfers]);

  const value = useMemo<Workspace>(
    () => ({
      positions,
      offers,
      transfers,
      loading,
      revalidating,
      error,
      reload: () => read(false),
      capabilities,
    }),
    [capabilities, error, loading, offers, positions, read, revalidating, transfers],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/**
 * The contracts this account issued, added to the ones it holds.
 *
 * `getPositions` lists only the *holder's* positions — the integration
 * contract says so explicitly (§ "Ofertas inmutables"), so a developer's
 * portfolio cannot be read from it. What the contract does allow is
 * `getPosition(id)` for the issuer, and an activated offer carries that id in
 * `positionId`. Walking the account's own offers therefore produces the
 * developer's contracts without inventing a call or widening a permission.
 *
 * A position that cannot be read is skipped rather than failing the load: a
 * cancelled or reassigned contract must not blank the whole workspace.
 */
async function withIssued(
  sdk: ProtocolSDK,
  own: PositionSummary[],
  transfers: TransferRequest[] = [],
): Promise<PositionSummary[]> {
  const seen = new Set<ID>();
  const held = own.filter((item) => (seen.has(item.id) ? false : seen.add(item.id)));
  // What this account holds and what it issued both come from the service.
  // The one case left is the designated new buyer of a transfer: the contract
  // lets them read that position, but it is neither theirs nor issued by
  // them, so without this they had a request waiting and no contract to act
  // on. One read, only for the positions under transfer.
  const missing = transfers
    .map((item) => item.positionId)
    .filter((id): id is ID => Boolean(id) && !seen.has(id as ID));
  if (missing.length === 0) return held;
  const extra = await Promise.all(
    [...new Set(missing)].map((id) => sdk.getPosition(id).catch(() => null)),
  );
  return [...held, ...extra.filter((item): item is NonNullable<typeof item> => item !== null)];
}

/**
 * A hint that this account has an instalment to pay on a contract.
 *
 * `PositionSummary` carries no `allowedActions` — only the full `Position`
 * does — so a list can only say "there is an instalment outstanding and no
 * operation already in flight". The authoritative permission is read off
 * `Position.allowedActions` on the contract screen, which is where the payment
 * is actually started.
 */
export function installmentDue(position: PositionSummary, me: string): boolean {
  return (
    position.holderAddress === me &&
    position.status === "ACTIVE" &&
    position.nextInstallment !== null &&
    position.pendingTransactionSessionId === null
  );
}

export function useWorkspace(): Workspace {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace tiene que usarse dentro de WorkspaceProvider");
  return value;
}
