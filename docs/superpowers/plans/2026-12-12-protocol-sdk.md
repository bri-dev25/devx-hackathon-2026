# Protocol SDK Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the real non-custodial `ProtocolSDK` v2.1, its local backend, persistent domain state, CIP-30 authentication, multisignature transaction sessions, and Cardano reconciliation without changing Bri's shared interfaces.

**Architecture:** A browser-safe HTTP client implements `ProtocolSDK`; a Node backend owns authorization, persistence, private documents, MeshJS transaction construction, witness validation/assembly, submission, and confirmation. The backend is a single-process MVP with an atomic filesystem repository and content-addressed document store; Cardano remains the authority for position revisions and economic state.

**Tech Stack:** TypeScript, Node 22, Fastify, MeshJS 2.0.1, Cardano Foundation CIP-30 signature verification, Vitest, Yaci DevKit, existing Aiken V3 validators.

**Spec:** `docs/frontend-integration-contract.md`, `sdk/types.ts`, `sdk/protocol.ts`, `spec/position.md`

## Global Constraints

- Do not modify `sdk/types.ts` or `sdk/protocol.ts` without coordinating with Bri.
- Do not import MeshJS, provider credentials, filesystem code, or private keys into the browser client.
- Never store wallet seeds or private keys; every user signature comes from CIP-30.
- Use decimal strings/`bigint` for money and floor basis-point fees once.
- Treat the current position UTxO reference as the revision and reject stale revisions.
- Keep one immutable transaction body per signing session; never reuse witnesses across bodies.
- Pin production dependencies exactly and keep ContractsLibrary limited to the already implemented Settings component.
- Target Preprod only; local Yaci is the required automated integration environment.

## Review Focus

- A valid signature for a different challenge, address, network, or expired nonce must not authenticate.
- A witness for a different transaction body or unauthorized key must be rejected without corrupting the session.
- An uncertain submission must reconcile by tx hash before rebuilding, expiring, or marking stale.
- A stale UTxO revision must reject payment/transfer preparation and invalidate outstanding sessions safely.
- Document/share URLs must never bypass participant authorization.

---

### Task 1: Backend component and durable repository

**Files:**
- Create: `backend/package.json`, `backend/tsconfig.json`, `backend/Justfile`
- Create: `backend/src/store/schema.ts`, `backend/src/store/jsonRepository.ts`
- Create: `backend/src/errors.ts`, `backend/src/config.ts`
- Modify: `Justfile`, `.gitignore`, `README.md`
- Test: `backend/src/store/jsonRepository.test.ts`, `backend/src/config.test.ts`

**Interfaces:**
- Produces: `JsonRepository.read<T>()`, `JsonRepository.update<T>(mutation)`, `ProtocolErrorImpl`, and validated Preprod/backend configuration.

- [ ] Write failing tests for atomic updates, serialized concurrent mutations, restart persistence, corrupt-state refusal, and normalized protocol errors.
- [ ] Run the backend tests and verify they fail because the component does not exist.
- [ ] Implement the backend package, atomic temporary-file-plus-rename persistence, single-process mutation queue, configuration validation, and gitignored `.data/` directory.
- [ ] Add backend build/test tasks to the root orchestration and document local startup.
- [ ] Run build/tests and commit `feat: scaffold protocol backend persistence`.

### Task 2: CIP-30 challenge authentication and authorization context

**Files:**
- Create: `backend/src/auth/challenges.ts`, `backend/src/auth/cip30Verifier.ts`, `backend/src/auth/sessions.ts`
- Test: `backend/src/auth/challenges.test.ts`, `backend/src/auth/cip30Verifier.test.ts`, `backend/src/auth/sessions.test.ts`

**Interfaces:**
- Consumes: repository and `AuthChallenge`, `VerifyAuthInput`, `Session` shared types.
- Produces: `requestChallenge(addressHex, networkId)`, `verifyChallenge(input)`, `requireSession(token)`.

- [ ] Write failing tests for one-time nonces, expiry, Preprod network ID, payload/domain binding, address/key binding, replay, malformed CBOR, and session logout.
- [ ] Pin the Cardano Foundation CIP-30 verification package and add captured wallet-compatible fixtures.
- [ ] Implement server-side CIP-8/COSE verification; derive bech32 address and payment key hash from verified bytes, never client claims.
- [ ] Run auth/security tests and commit `feat: add cip30 authentication`.

### Task 3: Private documents, assets, offers, and canonical commitments

**Files:**
- Create: `backend/src/documents/service.ts`, `backend/src/domain/assets.ts`
- Create: `backend/src/domain/canonicalAgreement.ts`, `backend/src/domain/offers.ts`
- Test: matching `*.test.ts` files and canonical hash vectors.

**Interfaces:**
- Produces: document upload/read authorization, configured tUSD `Asset`, immutable offer CRUD, and `agreementHashV1(terms, parties, documentHash)`.

- [ ] Write failing tests for byte-exact SHA-256, duplicate files, filename/path traversal, unauthorized reads, immutable offers, cancellation rules, integer amount validation, ordered equal installments, and stable canonical hashes.
- [ ] Implement content-addressed documents under `.data/documents`, explicit participant ACL checks, asset configuration, offer projections, and versioned canonical JSON encoding.
- [ ] Run domain tests and commit `feat: implement documents and offers`.

### Task 4: External payer snapshots and transaction-session coordinator

**Files:**
- Modify: `off-chain/src/contract.ts`
- Create: `off-chain/src/payer.ts`
- Create: `backend/src/transactions/sessionService.ts`, `backend/src/transactions/witnesses.ts`
- Test: `off-chain/src/payer.test.ts`, backend transaction tests.

**Interfaces:**
- Produces: builders accepting a `PayerSnapshotInput` decoded from `WalletContext`; persisted immutable session records; `submitWitnesses` based on MeshJS `addWitnesses`/`signedKeyHashes`.

- [ ] Write failing tests that reject wrong network, mismatched change address, malformed/foreign UTxOs, absent collateral, duplicate prepare calls, wrong-body witnesses, unexpected signing keys, and body mutation.
- [ ] Refactor `PositionContract` to build from a validated external payer snapshot rather than a mnemonic-backed `TxWallet`.
- [ ] Implement session creation with unsigned CBOR, body hash, exact required key hashes, review derived from the built body, costs, expiry, and idempotency key.
- [ ] Implement cryptographic witness verification/merge, READY transition, provider submission, and SUBMISSION_UNKNOWN handling using MeshJS transaction APIs outside ContractsLibrary.
- [ ] Run unit tests and commit `feat: coordinate cip30 transaction witnesses`.

### Task 5: Activation and on-chain position projection

**Files:**
- Create: `backend/src/domain/positions.ts`, `backend/src/chain/positionRepository.ts`
- Create: `backend/src/transactions/activation.ts`, `backend/src/chain/reconciler.ts`
- Test: corresponding unit and Yaci integration tests.

**Interfaces:**
- Produces: `prepareActivation`, `getPositions`, `getPosition`, confirmation/reconciliation, and offer-to-position projection.

- [ ] Write failing tests for actor permissions, unique activation session, correct initial datum, developer/buyer signatures, fee payer, confirmed state projection, uncertain submission reconciliation, and offer status recovery.
- [ ] Implement activation using the existing one-shot policy and Settings reference; store seed/policy/address provenance needed to recognize genuine positions.
- [ ] Decode and validate the resulting state UTxO against the expected datum before marking CONFIRMED.
- [ ] Run Yaci activation with two wallet witnesses and commit `feat: implement position activation flow`.

### Task 6: Installments and transfer workflow

**Files:**
- Create: `backend/src/transactions/installments.ts`, `backend/src/domain/transfers.ts`, `backend/src/transactions/transfers.ts`
- Test: matching unit tests and Yaci round-trip tests.

**Interfaces:**
- Produces: quote/prepare installment methods, complete transfer-request state machine, quote/prepare transfer methods, and updated position/payment projections.

- [ ] Write failing tests for next-installment quotes, paid-off positions, stale revisions, contextual permissions, transfer fee floor, immutable accepted quotes, buyer acceptance, developer approval, three required witnesses, and conflicting confirmed spends.
- [ ] Implement installment preparation/submission/reconciliation and reuse the current state UTxO as the sole revision authority.
- [ ] Implement transfer request lifecycle and atomic transfer builder; administrative approval never substitutes for the developer's transaction witness.
- [ ] Run Yaci activation → installment → transfer with separate actors and commit `feat: implement payments and transfers`.

### Task 7: HTTP API and browser-safe `ProtocolSDK` client

**Files:**
- Create: `backend/src/http/server.ts`, `backend/src/http/routes.ts`, `backend/src/main.ts`
- Create: `sdk/httpProtocolSdk.ts`
- Test: `backend/src/http/routes.test.ts`, `sdk/httpProtocolSdk.test.ts`

**Interfaces:**
- Produces: `HttpProtocolSDK implements ProtocolSDK`, authenticated HTTP routes, multipart upload, private document responses, and structured `ProtocolError` transport.

- [ ] Write contract tests exercising every `ProtocolSDK` method through HTTP, including auth token lifecycle, multipart files, errors, idempotency, and access denial.
- [ ] Implement explicit routes rather than exposing arbitrary method names; keep the browser client free of Node/Mesh dependencies.
- [ ] Add restrictive CORS/configured origin, request size limits, security headers, redacted logging, and health endpoint.
- [ ] Compile the real client against the unchanged v2.1 interface and commit `feat: expose real protocol sdk`.

### Task 8: Full verification, deployment tooling, and handoff

**Files:**
- Create: `backend/src/e2e/protocol.e2e.test.ts`
- Create: `docs/protocol-sdk.md`, `docs/preprod-runbook.md`
- Modify: `.env.example`, `README.md`, `docs/decisions.md`

**Interfaces:**
- Produces: repeatable local demo backend, documented recovery behavior, and Preprod deployment commands/configuration.

- [ ] Run the full SDK sequence with three Yaci wallets through HTTP and CIP-30-compatible witnesses, including restart/recovery and one forced stale revision.
- [ ] Run build, Aiken tests, backend tests, off-chain tests, frontend tests, dependency audit, secret scan, and Yaci E2E.
- [ ] Document the direct developer-signature architecture, confirmation policy, local data limitations, and exactly which secrets/funds are required for Preprod.
- [ ] Create final commits; do not push or deploy to Preprod without explicit authorization and credentials.

