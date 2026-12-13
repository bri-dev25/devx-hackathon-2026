import { randomUUID } from "node:crypto";

import {
  Address,
  AddressType,
  CredentialType,
  HexBlob,
} from "@meshsdk/core-cst";
import type {
  AuthChallenge,
  VerifyAuthInput,
} from "devx-hackathon-2026-sdk/types";

import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { IssuedSession, SessionService } from "./sessions.js";

export type Cip30Verification = {
  signature: string;
  key: string;
  message: string;
  address: string;
};

export interface Cip30Verifier {
  verify(input: Cip30Verification): boolean;
}

type ChallengeOptions = {
  origin: string;
  now?: () => Date;
  ttlMs?: number;
  id?: () => string;
};

type StoredChallenge = {
  id: string;
  addressHex: string;
  address: string;
  paymentKeyHash: string;
  payload: string;
  payloadHex: string;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

const DEFAULT_TTL_MS = 5 * 60 * 1_000;

export class ChallengeService {
  private readonly origin: string;
  private readonly now: () => Date;
  private readonly ttlMs: number;
  private readonly id: () => string;

  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly sessions: SessionService,
    private readonly verifier: Cip30Verifier,
    options: ChallengeOptions,
  ) {
    this.origin = normalizeOrigin(options.origin);
    this.now = options.now ?? (() => new Date());
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.id = options.id ?? randomUUID;
  }

  async requestChallenge(
    addressHex: string,
    networkId: number,
  ): Promise<AuthChallenge> {
    if (networkId !== 0) {
      throw new ProtocolErrorImpl(
        "WRONG_NETWORK",
        "Connect the wallet to Cardano Preprod",
        false,
      );
    }

    const normalizedAddressHex = normalizeHex(addressHex, "addressHex");
    const identity = decodePreprodPaymentAddress(normalizedAddressHex);
    const id = this.id();
    const createdAt = this.now();
    const expiresAt = new Date(createdAt.getTime() + this.ttlMs).toISOString();
    const payload = [
      "cedo-mi-pozo-auth-v1",
      `origin:${this.origin}`,
      "network:preprod",
      `challenge:${id}`,
      `address:${normalizedAddressHex}`,
      `expires:${expiresAt}`,
    ].join("\n");
    const stored: StoredChallenge = {
      id,
      addressHex: normalizedAddressHex,
      ...identity,
      payload,
      payloadHex: Buffer.from(payload, "utf8").toString("hex"),
      createdAt: createdAt.toISOString(),
      expiresAt,
      usedAt: null,
    };

    await this.repository.update((state) => {
      state.challenges[id] = stored;
    });
    return {
      id,
      addressHex: normalizedAddressHex,
      payloadHex: stored.payloadHex,
      expiresAt,
    };
  }

  async verifyChallenge(input: VerifyAuthInput): Promise<IssuedSession> {
    const state = await this.repository.read();
    const challenge = state.challenges[input.challengeId] as
      | StoredChallenge
      | undefined;
    assertUsable(challenge, this.now());

    const valid = this.verifier.verify({
      signature: normalizeHex(input.signature, "signature"),
      key: normalizeHex(input.key, "key"),
      message: challenge.payload,
      address: challenge.address,
    });
    if (!valid) {
      throw unauthenticated("The wallet signature is invalid");
    }

    await this.repository.update((current) => {
      const latest = current.challenges[input.challengeId] as
        | StoredChallenge
        | undefined;
      const usedAt = this.now();
      assertUsable(latest, usedAt);
      latest.usedAt = usedAt.toISOString();
    });

    return this.sessions.issue({
      address: challenge.address,
      paymentKeyHash: challenge.paymentKeyHash,
    });
  }
}

function decodePreprodPaymentAddress(addressHex: string): {
  address: string;
  paymentKeyHash: string;
} {
  try {
    const address = Address.fromBytes(HexBlob(addressHex));
    const props = address.getProps();
    const paymentKeyAddressTypes = new Set([
      AddressType.BasePaymentKeyStakeKey,
      AddressType.BasePaymentKeyStakeScript,
      AddressType.PointerKey,
      AddressType.EnterpriseKey,
    ]);
    if (
      address.getNetworkId() !== 0 ||
      !paymentKeyAddressTypes.has(address.getType()) ||
      !props.paymentPart ||
      props.paymentPart.type !== CredentialType.KeyHash
    ) {
      throw new Error("Not a Preprod payment-key address");
    }
    return {
      address: address.toBech32(),
      paymentKeyHash: props.paymentPart.hash,
    };
  } catch (error) {
    throw new ProtocolErrorImpl(
      "INVALID_INPUT",
      "addressHex must encode a Preprod payment-key address",
      false,
      { addressHex: "Invalid Preprod payment-key address" },
    );
  }
}

function normalizeHex(value: string, field: string): string {
  if (!/^(?:[0-9a-fA-F]{2})+$/.test(value)) {
    throw new ProtocolErrorImpl(
      "INVALID_INPUT",
      `${field} must be non-empty, even-length hexadecimal without 0x`,
      false,
      { [field]: "Invalid hexadecimal value" },
    );
  }
  return value.toLowerCase();
}

function normalizeOrigin(origin: string): string {
  const parsed = new URL(origin);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new Error("Authentication origin must use HTTPS");
  }
  return parsed.origin;
}

function assertUsable(
  challenge: StoredChallenge | undefined,
  now: Date,
): asserts challenge is StoredChallenge {
  if (
    !challenge ||
    challenge.usedAt !== null ||
    Date.parse(challenge.expiresAt) <= now.getTime()
  ) {
    throw unauthenticated("The authentication challenge is invalid or expired");
  }
}

function unauthenticated(message: string): ProtocolErrorImpl {
  return new ProtocolErrorImpl("UNAUTHENTICATED", message, false);
}
