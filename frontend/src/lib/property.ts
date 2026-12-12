/**
 * How a contract's property is presented.
 *
 * The integration contract carries exactly one piece of property data:
 * `propertyReference`, free text written by the developer. Everything on screen
 * is derived from that string — no listing database, no photographs, no
 * neighbourhood facts and no commercial association this app is not party to.
 *
 * A developer who published the unit on their own site can put that URL in the
 * reference; it is then offered as a secondary "view original listing" link.
 * The link is informational: it never carries a private invitation.
 *
 * INTERIM — contract v2.1 has no field for that URL (`OfferTerms` is reference
 * text only). Reading it out of the reference is the smallest change that needs
 * no contract edit; a dedicated optional `propertyUrl` has to be agreed with
 * Luis before it can replace this.
 */
export type PropertyView = {
  /** Head of the reference: what the unit is called. */
  name: string;
  /** Remainder of the reference, if the developer wrote more. */
  detail: string | null;
  /** The developer's own published page, when they supplied one. */
  originalUrl: string | null;
};

const URL_PATTERN = /https?:\/\/[^\s|·]+/i;

export function propertyView(reference: string): PropertyView {
  const raw = (reference ?? "").trim();
  const match = raw.match(URL_PATTERN);
  const originalUrl = match ? trimTrailingPunctuation(match[0]) : null;
  const text = (originalUrl ? raw.replace(match?.[0] ?? "", "") : raw)
    .replace(/[·|]\s*$/, "")
    .trim();
  const parts = text
    .split(/[·|]/)
    .map((part) => part.trim())
    .filter(Boolean);
  return {
    name: parts[0] ?? text ?? "",
    detail: parts.length > 1 ? parts.slice(1).join(" · ") : null,
    originalUrl,
  };
}

/** Initials for the avatar: at most two letters, uppercase. */
export function initials(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "—";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function trimTrailingPunctuation(url: string): string {
  return url.replace(/[.,;:)\]}]+$/, "");
}

const OPEN_TRANSFER = new Set([
  "AWAITING_BUYER",
  "AWAITING_DEVELOPER",
  "READY_TO_SIGN",
  "SIGNING",
  "SUBMISSION_UNKNOWN",
  "SUBMITTED",
]);

/** A transfer still moving: somebody owes it an action. */
export function transferNeedsAction(status: string): boolean {
  return OPEN_TRANSFER.has(status);
}

export function positionNeedsAction(
  position: { pendingTransactionSessionId: string | null; nextInstallment: { status: string } | null },
  openTransfer: boolean,
): boolean {
  return openTransfer || Boolean(position.pendingTransactionSessionId) || position.nextInstallment?.status === "OVERDUE";
}
