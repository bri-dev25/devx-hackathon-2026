import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { DEMO_POSITION_ID, type ActorId } from "./actors";

/**
 * The scripted run through the protocol, as five things to do.
 *
 * Without this, demo mode drops a visitor on a list of contracts with no hint
 * of what the product is for: every action is reachable but none is suggested,
 * so the only way through is to click everything. This turns the same flow into
 * a task at a time — who you are, what to do, and one button that takes you
 * there.
 *
 * Nothing here drives the protocol. Each step is marked done by reading state
 * the SDK already reports, so the tour follows the real data: do a step by hand
 * and the tour notices; reset the demo and it starts over.
 */
export type TourStepId = "PAY" | "REQUEST" | "ACCEPT" | "APPROVE" | "SETTLE";

export type TourStep = {
  id: TourStepId;
  /** Who has to be signed in for this step to be possible. */
  actor: ActorId;
  route: string;
  done: boolean;
};

export type Tour = {
  steps: TourStep[];
  /** The first step not yet done, or null once the run is complete. */
  current: TourStep | null;
  doneCount: number;
  total: number;
};

/** Instalments the Rojas position starts with, so "paid one" is detectable. */
const ROJAS_SEEDED_INSTALMENTS = 12;

const DEAD = new Set(["REJECTED", "CANCELLED", "STALE"]);

export function demoTour(positions: PositionSummary[], transfers: TransferRequest[]): Tour {
  const rojas = positions.find((position) => position.id === DEMO_POSITION_ID) ?? null;

  // The run follows one contract. A rejected or cancelled request is not the
  // one being followed, so it does not count as progress.
  const request =
    transfers.find((item) => item.positionId === DEMO_POSITION_ID && !DEAD.has(item.status)) ?? null;
  const transferRoute = request ? `/transfers/${request.id}` : "/transfers";

  const steps: TourStep[] = [
    {
      id: "PAY",
      actor: "mock_buyer_a",
      route: `/positions/${DEMO_POSITION_ID}`,
      // Settled: the contract has changed hands, so the seller can no longer
      // pay this instalment and the run has moved past the step. Without
      // this the tour pointed at a person who no longer holds the contract.
      done: (rojas?.paidInstallments ?? 0) > ROJAS_SEEDED_INSTALMENTS || request?.status === "COMPLETED",
    },
    {
      id: "REQUEST",
      actor: "mock_buyer_a",
      route: `/positions/${DEMO_POSITION_ID}/transfer/new`,
      done: request !== null,
    },
    {
      id: "ACCEPT",
      actor: "mock_buyer_b",
      route: transferRoute,
      done: request?.buyerAccepted ?? false,
    },
    {
      id: "APPROVE",
      actor: "mock_developer",
      route: "/transfers",
      done: request?.developerApproved ?? false,
    },
    {
      id: "SETTLE",
      actor: "mock_buyer_b",
      route: transferRoute,
      done: request?.status === "COMPLETED",
    },
  ];

  return {
    steps,
    current: steps.find((step) => !step.done) ?? null,
    doneCount: steps.filter((step) => step.done).length,
    total: steps.length,
  };
}
