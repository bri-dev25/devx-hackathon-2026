import type { TransactionSession, TransferRequest } from "../../../sdk/types";

/**
 * The five things that have to happen for a transfer to close, derived from
 * what the SDK already reports.
 *
 * Nothing here is a new protocol state: every step reads an existing field —
 * `buyerAccepted`, `developerApproved`, the signatures on the transaction
 * session, and the request status. The screen turns this into a visual
 * sequence so the person can see where the operation is and who it is waiting
 * for; the authoritative state stays with the SDK.
 *
 * Note that approving (step 3) and signing (step 4) are kept apart on purpose.
 * The developer's approval is administrative — `developerApproved` is
 * documented as "NOT the final signature" — and showing them as one step would
 * suggest a transfer has settled when it has not.
 */
export type JourneyStepId = "PROPOSAL" | "BUYER" | "DEVELOPER" | "SIGNATURES" | "SETTLED";

/** `stopped` is a journey that ended without settling: rejected, cancelled or stale. */
export type JourneyState = "done" | "current" | "waiting" | "stopped";

export type JourneyActor = "SELLER" | "BUYER" | "DEVELOPER" | "PARTIES" | null;

export type JourneyStep = {
  id: JourneyStepId;
  state: JourneyState;
  /** Who the step waits on. Null once nobody has to do anything. */
  actor: JourneyActor;
  /** True when the signed-in account is the one that has to act. */
  yours: boolean;
};

export type Journey = {
  steps: JourneyStep[];
  /** The step the operation sits on, or null once it settled or stopped. */
  current: JourneyStep | null;
  stopped: boolean;
};

const HALTED = new Set(["REJECTED", "CANCELLED", "STALE"]);

export function transferJourney(
  request: TransferRequest,
  tx: TransactionSession | null,
  viewerAddress: string | null,
): Journey {
  const stopped = HALTED.has(request.status);
  const settled = request.status === "COMPLETED";
  const signaturesDone = settled || request.status === "SUBMITTED" || tx?.status === "CONFIRMED";

  const done: Record<JourneyStepId, boolean> = {
    PROPOSAL: true,
    BUYER: request.buyerAccepted,
    DEVELOPER: request.developerApproved,
    SIGNATURES: signaturesDone,
    SETTLED: settled,
  };

  const actors: Record<JourneyStepId, JourneyActor> = {
    PROPOSAL: "SELLER",
    BUYER: "BUYER",
    DEVELOPER: "DEVELOPER",
    SIGNATURES: "PARTIES",
    SETTLED: null,
  };

  const order: JourneyStepId[] = ["PROPOSAL", "BUYER", "DEVELOPER", "SIGNATURES", "SETTLED"];
  const firstOpen = order.find((id) => !done[id]) ?? null;

  const steps = order.map<JourneyStep>((id) => {
    const state: JourneyState = done[id]
      ? "done"
      : stopped
        ? "stopped"
        : id === firstOpen
          ? "current"
          : "waiting";
    return { id, state, actor: done[id] ? null : actors[id], yours: isYours(id, request, tx, viewerAddress) };
  });

  return { steps, current: steps.find((step) => step.state === "current") ?? null, stopped };
}

/**
 * Whether the signed-in account is the one holding the step up. Signing asks
 * the SDK (`canSign`) rather than comparing addresses, because only the SDK
 * knows whether this account's signature is still outstanding.
 */
function isYours(
  id: JourneyStepId,
  request: TransferRequest,
  tx: TransactionSession | null,
  viewer: string | null,
): boolean {
  if (!viewer) return false;
  switch (id) {
    case "BUYER":
      return !request.buyerAccepted && viewer === request.newBuyerAddress;
    case "DEVELOPER":
      return !request.developerApproved && viewer === request.developerAddress;
    case "SIGNATURES":
      return tx ? tx.canSign : request.allowedActions.includes("START_SETTLEMENT");
    default:
      return false;
  }
}

/** Signatures still outstanding on the settlement transaction. */
export function pendingSignatures(tx: TransactionSession | null): TransactionSession["requiredSignatures"] {
  if (!tx) return [];
  return tx.requiredSignatures.filter((signature) => !signature.signed);
}
