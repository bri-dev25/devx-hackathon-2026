import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { Session } from "devx-hackathon-2026-sdk/types";

import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";

export type AuthenticatedIdentity = Pick<Session, "address" | "paymentKeyHash">;

export type IssuedSession = {
  token: string;
  session: Session;
  expiresAt: string;
};

type StoredSession = {
  id: string;
  session: Session;
  createdAt: string;
  expiresAt: string;
};

type SessionOptions = {
  now?: () => Date;
  ttlMs?: number;
  token?: () => string;
};

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1_000;

export class SessionService {
  private readonly now: () => Date;
  private readonly ttlMs: number;
  private readonly token: () => string;

  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    options: SessionOptions = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.token = options.token ?? (() => randomBytes(32).toString("hex"));
  }

  async issue(identity: AuthenticatedIdentity): Promise<IssuedSession> {
    const now = this.now();
    const token = this.token();
    const expiresAt = new Date(now.getTime() + this.ttlMs).toISOString();
    const session: Session = {
      userId: `user_${identity.paymentKeyHash}`,
      ...identity,
      network: "PREPROD",
    };
    const stored: StoredSession = {
      id: randomUUID(),
      session,
      createdAt: now.toISOString(),
      expiresAt,
    };

    await this.repository.update((state) => {
      state.authSessions[tokenDigest(token)] = stored;
    });
    return { token, session, expiresAt };
  }

  async requireSession(token: string): Promise<Session> {
    const state = await this.repository.read();
    const stored = state.authSessions[tokenDigest(token)] as
      | StoredSession
      | undefined;
    if (!stored || Date.parse(stored.expiresAt) <= this.now().getTime()) {
      throw unauthenticated();
    }
    return structuredClone(stored.session);
  }

  async logout(token: string): Promise<void> {
    await this.repository.update((state) => {
      delete state.authSessions[tokenDigest(token)];
    });
  }
}

function tokenDigest(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function unauthenticated(): ProtocolErrorImpl {
  return new ProtocolErrorImpl(
    "UNAUTHENTICATED",
    "The authentication session is invalid or expired",
    false,
  );
}
