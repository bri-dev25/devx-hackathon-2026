import { DEMO_ACTOR_LIST } from "../demo/actors";

/**
 * How a counterparty is named on screen.
 *
 * In demo mode the three actors are people with names, because "mock_buyer_a"
 * tells a visitor nothing and reads like a bug. In live mode there is no name
 * to show: the protocol authenticates a payment key, not an identity, so the
 * address is shortened for reading and kept in full in the `title`.
 *
 * Matching is by address against the demo actors. A real Cardano address is
 * bech32 and can never collide with the literal ids the demo store uses, so
 * this needs no mode flag to be correct.
 *
 * `kind` is what the caller renders: a `person` gets ordinary type, an
 * `address` gets the monospace face so two of them can be compared character
 * by character.
 */
export type PartyName =
  | { kind: "person"; text: string; full: string }
  | { kind: "address"; text: string; full: string };

export function partyName(address: string): PartyName {
  const actor = DEMO_ACTOR_LIST.find((item) => item.address === address);
  if (actor) return { kind: "person", text: actor.label, full: actor.label };
  return { kind: "address", text: shortAddress(address), full: address };
}

/**
 * First and last characters of an address, which is how a person actually
 * checks one. Anything short enough to read whole is left alone.
 */
export function shortAddress(address: string, head = 10, tail = 6): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}
