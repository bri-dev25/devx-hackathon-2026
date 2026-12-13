import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import type { MessageKey } from "../i18n/messages";
import type { Tone } from "./status";
import { positionNeedsAction, transferNeedsAction } from "./property";

export type CardTag = { label: string; tone: Tone };

/**
 * The one or two words a contract card carries about its state.
 *
 * Derived from the SDK's own flags: an open transfer outranks everything, then
 * anything the holder must act on, then "up to date". Never more than two, so
 * the card stays readable at phone width.
 */
export function contractTags(
  position: PositionSummary,
  transfers: TransferRequest[],
  t: (key: MessageKey, vars?: Record<string, string | number>) => string,
): CardTag[] {
  const openTransfer = transfers.some(
    (request) => request.positionId === position.id && transferNeedsAction(request.status),
  );
  if (openTransfer) return [{ label: t("tag.transfer"), tone: "warn" }];
  if (position.status === "PAID_OFF") return [{ label: t("tag.paidOff"), tone: "good" }];
  if (positionNeedsAction(position, false)) return [{ label: t("tag.action"), tone: "warn" }];
  return [{ label: t("tag.upToDate"), tone: "good" }];
}
