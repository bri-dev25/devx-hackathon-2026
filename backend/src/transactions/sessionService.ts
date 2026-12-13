import { randomUUID } from "node:crypto";

import type {
  RequiredSignature,
  Session,
  SubmitWitnessesInput,
  TransactionKind,
  TransactionReview,
  TransactionSession,
} from "devx-hackathon-2026-sdk/types";

import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { ActivationRecord, PositionOutput } from "./activation.js";

export type WitnessMergeResult = {
  tx: string;
  bodyHash: string;
  signedKeyHashes: string[];
};

export interface TransactionWitnessEngine {
  bodyHash(tx: string): string;
  merge(tx: string, witnesses: string): Promise<WitnessMergeResult>;
}

export type TransactionSubmitter = {
  submitTx(tx: string): Promise<string>;
};

export type CreateTransactionSessionInput = {
  idempotencyKey: string;
  kind: TransactionKind;
  referenceId: string;
  unsignedTxCbor: string;
  txBodyHash: string;
  requiredKeyHashes: string[];
  requiredSignatures: RequiredSignature[];
  feeLovelace: bigint;
  additionalMinAdaLovelace: bigint;
  collateralLovelace: bigint;
  review: TransactionReview;
  feePayerAddress: string;
  expiresAt?: Date;
};

export type StoredTransactionSession = Omit<
  TransactionSession,
  "canSign" | "unsignedTxCbor" | "requiredSignatures"
> & {
  idempotencyKey: string;
  unsignedTxCbor: string;
  mergedTxCbor: string;
  requiredKeyHashes: string[];
  requiredSignatures: RequiredSignature[];
  signedKeyHashes: string[];
  activation?: ActivationRecord;
  continuation?: { positionId: string; revision: string; output: PositionOutput };
};

type ServiceOptions = {
  now?: () => Date;
  ttlMs?: number;
  id?: () => string;
};

const DEFAULT_TTL_MS = 20 * 60 * 1_000;

export class TransactionSessionService {
  private readonly now: () => Date;
  private readonly ttlMs: number;
  private readonly id: () => string;

  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly witnesses: TransactionWitnessEngine,
    private readonly submitter: TransactionSubmitter,
    options: ServiceOptions = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.id = options.id ?? (() => `txs_${randomUUID()}`);
  }

  async create(
    actor: Session,
    input: CreateTransactionSessionInput,
    persist?: (state: ProtocolState, transaction: StoredTransactionSession) => void,
  ): Promise<TransactionSession> {
    validateCreation(input);
    let actualBodyHash: string;
    try {
      actualBodyHash = this.witnesses.bodyHash(input.unsignedTxCbor);
    } catch {
      throw invalid("Unsigned transaction CBOR cannot be decoded");
    }
    if (actualBodyHash !== input.txBodyHash) {
      throw invalid("Unsigned transaction body hash does not match");
    }
    const existing = findByIdempotency(
      await this.repository.read(),
      input.idempotencyKey,
    );
    if (existing) {
      assertSamePreparation(existing, input);
      assertParticipant(existing, actor);
      return project(existing, actor, this.now());
    }

    const created = await this.repository.update((state) => {
      const concurrent = findByIdempotency(state, input.idempotencyKey);
      if (concurrent) {
        assertSamePreparation(concurrent, input);
        assertParticipant(concurrent, actor);
        return structuredClone(concurrent);
      }
      const id = this.id();
      if (state.transactionSessions[id]) {
        throw conflict("Transaction session ID already exists");
      }
      const expiresAt = (
        input.expiresAt ?? new Date(this.now().getTime() + this.ttlMs)
      ).toISOString();
      const stored: StoredTransactionSession = {
        id,
        idempotencyKey: input.idempotencyKey,
        kind: input.kind,
        status: "AWAITING_SIGNATURES",
        requiredSignatures: input.requiredSignatures.map((signature) => ({
          ...signature,
          signed: false,
        })),
        requiredKeyHashes: [...input.requiredKeyHashes],
        signedKeyHashes: [],
        unsignedTxCbor: input.unsignedTxCbor,
        mergedTxCbor: input.unsignedTxCbor,
        txBodyHash: input.txBodyHash,
        costs: {
          networkFeeLovelace: input.feeLovelace.toString(),
          additionalMinAdaLovelace: input.additionalMinAdaLovelace.toString(),
          collateralLovelace: input.collateralLovelace.toString(),
        },
        review: structuredClone(input.review),
        feePayerAddress: input.feePayerAddress,
        expiresAt,
        txHash: null,
        error: null,
        referenceId: input.referenceId,
      };
      assertParticipant(stored, actor);
      persist?.(state, stored);
      state.transactionSessions[id] = stored;
      return structuredClone(stored);
    });
    return project(created, actor, this.now());
  }

  async get(actor: Session, sessionId: string): Promise<TransactionSession> {
    const state = await this.repository.read();
    const stored = getStored(state, sessionId);
    assertParticipant(stored, actor);
    return project(stored, actor, this.now());
  }

  async submitWitnesses(
    actor: Session,
    input: SubmitWitnessesInput,
  ): Promise<TransactionSession> {
    const outcome = await this.repository.update(async (state) => {
      const stored = getStored(state, input.sessionId);
      assertParticipant(stored, actor);
      if (stored.status !== "AWAITING_SIGNATURES") {
        throw conflict("Transaction session is not accepting signatures");
      }
      if (Date.parse(stored.expiresAt) <= this.now().getTime()) {
        stored.status = "EXPIRED";
        return { stored: structuredClone(stored), expired: true } as const;
      }

      let merged: WitnessMergeResult;
      try {
        merged = await this.witnesses.merge(
          stored.mergedTxCbor,
          input.witnessesCbor,
        );
      } catch (error) {
        throw new ProtocolErrorImpl(
          "INVALID_INPUT",
          "Witness set is malformed or does not sign this transaction body",
          false,
          { witnessesCbor: "Invalid witness set" },
        );
      }
      if (merged.bodyHash !== stored.txBodyHash) {
        throw invalid("Witness merge changed the transaction body");
      }
      const expected = new Set(stored.requiredKeyHashes);
      if (merged.signedKeyHashes.some((hash) => !expected.has(hash))) {
        throw new ProtocolErrorImpl(
          "FORBIDDEN",
          "Witness set contains an unexpected signing key",
          false,
        );
      }
      const previous = new Set(stored.signedKeyHashes);
      const added = merged.signedKeyHashes.filter((hash) => !previous.has(hash));
      if (
        added.length === 0 ||
        added.some((hash) => hash !== actor.paymentKeyHash)
      ) {
        throw new ProtocolErrorImpl(
          "FORBIDDEN",
          "The submitted witness does not belong exclusively to this session actor",
          false,
        );
      }
      stored.mergedTxCbor = merged.tx;
      stored.signedKeyHashes = [...new Set(merged.signedKeyHashes)];
      if (stored.requiredKeyHashes.every((hash) => stored.signedKeyHashes.includes(hash))) {
        stored.status = "READY";
        stored.txHash = stored.txBodyHash;
      }
      return { stored: structuredClone(stored), expired: false } as const;
    });

    if (outcome.expired) {
      throw new ProtocolErrorImpl(
        "TRANSACTION_EXPIRED",
        "Transaction session expired",
        false,
      );
    }
    const ready = outcome.stored;

    if (ready.status !== "READY") return project(ready, actor, this.now());

    try {
      const submittedHash = await this.submitter.submitTx(ready.mergedTxCbor);
      if (submittedHash && submittedHash !== ready.txBodyHash) {
        throw new Error("Provider returned a different transaction hash");
      }
      const submitted = await this.repository.update((state) => {
        const stored = getStored(state, ready.id);
        if (stored.status === "READY") {
          stored.status = "SUBMITTED";
          stored.txHash = stored.txBodyHash;
        }
        return structuredClone(stored);
      });
      return project(submitted, actor, this.now());
    } catch (error) {
      await this.repository.update((state) => {
        const stored = getStored(state, ready.id);
        if (stored.status === "READY") {
          stored.status = "SUBMISSION_UNKNOWN";
          stored.error = {
            code: "UNAVAILABLE",
            message: "Transaction submission outcome is unknown; reconcile by hash",
            retryable: true,
          };
        }
      });
      throw new ProtocolErrorImpl(
        "UNAVAILABLE",
        "Transaction submission outcome is unknown; reconcile before retrying",
        true,
      );
    }
  }
}

function validateCreation(input: CreateTransactionSessionInput): void {
  if (!input.idempotencyKey.trim()) throw invalid("Idempotency key is required");
  if (!/^[0-9a-f]{64}$/.test(input.txBodyHash)) {
    throw invalid("Transaction body hash must be 32-byte lowercase hex");
  }
  const required = new Set(input.requiredKeyHashes);
  const declared = new Set(
    input.requiredSignatures.map(({ paymentKeyHash }) => paymentKeyHash),
  );
  if (
    required.size === 0 ||
    required.size !== input.requiredKeyHashes.length ||
    required.size !== declared.size ||
    [...required].some((hash) => !declared.has(hash))
  ) {
    throw invalid("Required signing keys do not match the transaction roles");
  }
  for (const amount of [
    input.feeLovelace,
    input.additionalMinAdaLovelace,
    input.collateralLovelace,
  ]) {
    if (amount < 0n) throw invalid("Transaction costs must not be negative");
  }
}

function findByIdempotency(
  state: ProtocolState,
  key: string,
): StoredTransactionSession | undefined {
  return Object.values(state.transactionSessions)
    .map((value) => value as StoredTransactionSession)
    .find(({ idempotencyKey }) => idempotencyKey === key);
}

function assertSamePreparation(
  stored: StoredTransactionSession,
  input: CreateTransactionSessionInput,
): void {
  if (
    stored.kind !== input.kind ||
    stored.referenceId !== input.referenceId ||
    stored.txBodyHash !== input.txBodyHash ||
    stored.unsignedTxCbor !== input.unsignedTxCbor
  ) {
    throw conflict("Idempotency key was already used for another transaction body");
  }
}

function getStored(
  state: ProtocolState,
  sessionId: string,
): StoredTransactionSession {
  const stored = (Object.hasOwn(state.transactionSessions, sessionId)
    ? state.transactionSessions[sessionId] : undefined) as
    | StoredTransactionSession
    | undefined;
  if (!stored) {
    throw new ProtocolErrorImpl("NOT_FOUND", "Transaction session not found", false);
  }
  return stored;
}

function assertParticipant(
  stored: StoredTransactionSession,
  actor: Session,
): void {
  if (
    !stored.requiredSignatures.some(
      ({ paymentKeyHash }) => paymentKeyHash === actor.paymentKeyHash,
    )
  ) {
    throw new ProtocolErrorImpl("FORBIDDEN", "Transaction session access denied", false);
  }
}

function project(
  stored: StoredTransactionSession,
  actor: Session,
  now: Date,
): TransactionSession {
  const signed = new Set(stored.signedKeyHashes);
  const participant = stored.requiredSignatures.some(
    ({ paymentKeyHash }) => paymentKeyHash === actor.paymentKeyHash,
  );
  const canSign =
    participant &&
    stored.status === "AWAITING_SIGNATURES" &&
    Date.parse(stored.expiresAt) > now.getTime() &&
    !signed.has(actor.paymentKeyHash);
  return {
    id: stored.id,
    kind: stored.kind,
    status: stored.status,
    requiredSignatures: stored.requiredSignatures.map((signature) => ({
      ...signature,
      signed: signed.has(signature.paymentKeyHash),
    })),
    canSign,
    unsignedTxCbor:
      participant && stored.status === "AWAITING_SIGNATURES"
        ? stored.unsignedTxCbor
        : null,
    txBodyHash: stored.txBodyHash,
    costs: structuredClone(stored.costs),
    review: structuredClone(stored.review),
    feePayerAddress: stored.feePayerAddress,
    expiresAt: stored.expiresAt,
    txHash: stored.txHash,
    error: stored.error ? structuredClone(stored.error) : null,
    referenceId: stored.referenceId,
  };
}

function invalid(message: string): ProtocolErrorImpl {
  return new ProtocolErrorImpl("INVALID_INPUT", message, false);
}

function conflict(message: string): ProtocolErrorImpl {
  return new ProtocolErrorImpl("CONFLICT", message, false);
}
