<p align="center">
  <img src="frontend/public/andiamo-logo.png" alt="Andiamo" width="340">
</p>

<h3 align="center">Real estate commitments shouldn't lock your capital.</h3>

<p align="center">
  Andiamo lets off-plan buyers pay their instalments and hand over their contract —<br>
  payment and position settling in one atomic transaction on Cardano.
</p>

<p align="center">
  <a href="https://andiamo-pozo.vercel.app"><b>Landing</b></a> ·
  <a href="https://andiamo-pozo.vercel.app/app"><b>Live app (Preprod)</b></a> ·
  <a href="https://andiamo-pozo.vercel.app/app?mode=demo"><b>Interactive example</b></a>
</p>

<p align="center">
  <img alt="Aiken" src="https://img.shields.io/badge/Aiken-v1.1.24-0F172A">
  <img alt="Plutus" src="https://img.shields.io/badge/Plutus-V3-0F172A">
  <img alt="Cardano" src="https://img.shields.io/badge/Cardano-Preprod-1D4ED8">
  <img alt="MeshJS" src="https://img.shields.io/badge/MeshJS-2.0.1-1D4ED8">
  <img alt="React" src="https://img.shields.io/badge/React-19-C2562B">
  <img alt="tests" src="https://img.shields.io/badge/tests-116%20passing-0F766E">
</p>

<p align="center">
  <img src="docs/assets/landing.jpg" alt="Andiamo landing page" width="100%">
</p>

---

## The problem

María bought a flat under construction in Buenos Aires. She put down USD 39.000 and has paid
twelve monthly instalments of USD 3.070. Delivery is July 2028.

She needs her money back now.

Her contract is transferable — on paper. In practice: find a buyer herself, negotiate, chase the
developer for written authorisation, sign at a notary, and hope nobody walks away mid-way. The
buyer wires first and waits, or she signs first and waits. Someone always carries the risk.

Her receipts are a folder of screenshots and a WhatsApp thread.

The developer has the mirror problem: a spreadsheet of who owes what, authorisation requests
arriving by email, and no way to prove the payment history of the contract they are being asked
to approve a transfer of.

## What Andiamo is

Financial and contractual infrastructure for off-plan property. **Not a marketplace.** The
developer finds buyers through the channels they already use; Andiamo runs the relationship
after the sale — the contract, the instalments, the receipts and the handover.

| | |
|---|---|
| **Customer** | Real estate developers selling off-plan units |
| **User** | The developer's finance team, and the buyers holding each contract |
| **Pain** | Transfers need manual authorisation, carry counterparty risk, and payment history is unverifiable |
| **Value** | Every instalment leaves a receipt. A transfer settles in one transaction, or not at all |
| **Revenue** | B2B2C SaaS: monthly subscription per developer, plus a platform fee per settled transfer |

The platform fee is Andiamo's. It is **separate from** the developer's own contractual transfer
fee, which is written into each contract and enforced by the validator. Both are shown
separately at the moment of signing.

> No revenue, customers or partnerships are claimed here. The commercial model is a proposal.

---

## How it works

```mermaid
flowchart TD
    A[Developer issues a contractual position<br/>terms, schedule, transfer fee] --> B[Buyer A accepts and activates]
    B --> C[Buyer A pays instalments<br/>each one a verifiable receipt]
    C --> D[Buyer A finds an incoming buyer<br/>outside Andiamo]
    D --> E[Buyer A opens a private transfer request<br/>at an agreed price]
    E --> F[Buyer B reviews the contract<br/>price, remaining instalments, outstanding debt]
    F --> G[Developer authorises the transfer]
    G --> H{All three sign<br/>the same transaction?}
    H -->|no| X[Nothing moves]
    H -->|yes| I[Atomic delivery versus payment]
    I --> J[Buyer A receives the net price]
    I --> K[Developer receives its contractual fee]
    I --> L[Buyer B receives the position<br/>and the remaining instalments]
```

### The numbers, worked through

Illustrative figures, matching the example in the app.

| | |
|---|---|
| Contract value | USD 131.100 |
| Down payment | USD 39.000 |
| Instalments paid | 12 of 30, at USD 3.070 |
| **Capital contributed** | **USD 75.840** |
| Outstanding balance | USD 55.260 |
| Agreed transfer price | USD 72.000 |
| Developer's contractual fee (1%) | USD 720 |
| **Buyer A receives, net** | **USD 71.280** |
| **Buyer B commits** | **USD 72.000 now + USD 52.190 over 17 instalments** |

Buyer A recovers capital years before delivery. Buyer B enters a contract already 40% paid. The
developer keeps control of who holds it, and is paid for the administration.

---

## Product

<table>
<tr>
<td width="50%"><img src="docs/assets/wallet-connect.jpg" alt="Wallet connection"><br><sub><b>Connect.</b> CIP-30, Preprod. Signing happens in the wallet — no seed phrase, no stored keys.</sub></td>
<td width="50%"><img src="docs/assets/developer-dashboard.jpg" alt="Developer view"><br><sub><b>Developer.</b> The contracts it issued, read straight from the protocol.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/buyer-position.jpg" alt="Buyer position"><br><sub><b>Holder.</b> Capital paid, outstanding balance, instalments left, delivery date.</sub></td>
<td><img src="docs/assets/installment-review.jpg" alt="Instalment review"><br><sub><b>Pay.</b> The schedule fixes the amount. Nothing moves before the signature.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/signing-modal.jpg" alt="Signing dialog"><br><sub><b>Authorise.</b> The operation, the contract, the network, and the key hash being asked for.</sub></td>
<td><img src="docs/assets/payment-receipt.jpg" alt="Receipt"><br><sub><b>Receipt.</b> The hash the service returned, with an explorer link in live mode.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/transfer-request.jpg" alt="Transfer request"><br><sub><b>Transfer.</b> Three signatures, and the reason each one is still locked.</sub></td>
<td><img src="docs/assets/developer-approval.jpg" alt="Developer approval"><br><sub><b>Approve.</b> The holder cannot approve their own transfer — the validator requires the developer's key.</sub></td>
</tr>
</table>

**Try it.** [The example](https://andiamo-pozo.vercel.app/app?mode=demo) runs the whole thing
against sample data with three switchable identities — no wallet needed. [The
app](https://andiamo-pozo.vercel.app/app) opens on Cardano Preprod and asks for yours.

---

## Why Cardano

Every item below is a commercial problem first.

| Problem | What the chain does | Where |
|---|---|---|
| "Prove you paid those twelve instalments" | Payment history is a chain of UTxO states nobody can rewrite | `position.ak`, counter advances by exactly one |
| "The buyer paid and the seller never signed" | Payment and position move in **one** transaction, or neither moves | `TransferPosition`, three required signers |
| "Someone transferred a contract behind our back" | The developer's key is required by the script, not by a server | `transfer_needs_the_developer_signature` |
| "Can the holder just rewrite the debt?" | Terms, schedule and balance are checked against the predecessor | `terms_preserved` |
| "Who actually holds this contract?" | One UTxO, one identifying token, one holder key hash | `PositionDatum.holder` |

**eUTxO is the reason this is short.** A position is a UTxO; moving it is spending it. The
validator compares the state going in against the state coming out, and the ledger guarantees it
happens once. On an account model the same guarantees need re-entrancy guards and a settlement
escrow.

**Aiken** gives the validator property tests that run in milliseconds — twenty-one of them, most
adversarial. **CIP-30** keeps keys in the user's wallet: the app assembles, the wallet signs,
nobody else holds anything.

> The digital position is not a deed. It records and settles a contractual position backed by
> legal documentation. It does not replace registration or any instrument that does.

---

## Architecture

```mermaid
flowchart LR
    subgraph client[Browser]
        W[Lace / Eternl<br/>CIP-30]
        F[React 19 + Vite<br/>frontend/]
    end
    subgraph contract[Shared contract]
        S[ProtocolSDK<br/>sdk/types.ts · sdk/protocol.ts]
    end
    subgraph offchain[Off-chain · TypeScript]
        B[MeshJS builders<br/>off-chain/src/position.ts]
        P[Blockfrost port · Demeter<br/>Preprod provider]
    end
    subgraph onchain[On-chain · Aiken Plutus V3]
        V[position.ak<br/>PayInstallment · TransferPosition]
        G[giftcard.ak<br/>one-shot identifying token]
        L[contracts-library<br/>Settings · pause_protocol]
    end
    C[(Cardano Preprod)]

    W -->|address, witnesses| F
    F -->|typed calls| S
    S --> B
    B -->|query UTxOs, submit| P
    P --> C
    B -.->|applies parameters from<br/>blueprint/plutus.json| V
    V --- G
    G --- L
    C -->|confirmed state| P
```

| Layer | What it owns |
|---|---|
| `frontend/` | The landing, the app, CIP-30, and the whole signing experience |
| `sdk/` | The typed contract between frontend and service. Every permission (`allowedActions`, `canSign`) crosses here |
| `off-chain/` | Transaction construction against the blueprint. Browser-safe — the same code runs in a page or in a service |
| `on-chain/` | The validators. The only place a rule is enforced |
| `blueprint/` | `plutus.json`, written by `aiken build`, read by everything else |

**Transactions are built off-chain, authorised in the wallet, submitted through the provider and
verified on chain.** No service ever holds a key.

---

## The contracts

`on-chain/validators/position.ak` — Plutus V3, compiled with Aiken v1.1.24.

One UTxO per position, carrying a unique identifying token at the script address. The datum is
the financial state; the validator decides what may change and who must sign.

**`PayInstallment`** — the holder signs, the developer is paid the instalment in full, and
exactly one successor appears at the same address with the same token, its counter advanced by
one and its debt reduced by exactly that amount.

**`TransferPosition { new_holder, price }`** — the seller, the developer and the incoming holder
all sign the same transaction. The seller is paid `price − fee`, the developer
`floor(price × bps / 10000)`, and only the holder field changes. The new holder may not be a
party already.

### Guarantees, and where each one is proved

| Guarantee | Enforced by | Evidence |
|---|---|---|
| Only the holder can pay an instalment | `position.ak` · `extra_signatories` | `pay_installment_needs_the_holder_signature` |
| The developer is paid the instalment in full | `position.ak` · `paid_to` | `pay_installment_rejects_a_short_payment` |
| The same instalment cannot be paid twice | counter must advance by one | `pay_installment_cannot_leave_the_counter_behind` |
| Debt and schedule cannot be rewritten | `terms_preserved` | `pay_installment_cannot_rewrite_the_debt` |
| A transfer needs the developer's signature | three required signers | `transfer_needs_the_developer_signature` |
| Nobody can approve their own transfer | `new_holder != holder`, `!= developer` | `transfer_rejects_the_holder_as_new_holder` |
| Payment and position are atomic | one transaction, all three signatures | `transfer_rejects_delivery_without_payment` |
| The fee reaches the developer, to the unit | integer division, both sides | `transfer_rejects_a_short_fee` |
| Debt travels with the position | `next.outstanding == state.outstanding` | `transfer_cannot_clear_the_debt` |

Run them: `just test`, or `cd on-chain && aiken check`.

---

## Atomic settlement

```mermaid
sequenceDiagram
    participant A as Buyer A<br/>(seller)
    participant D as Developer
    participant B as Buyer B<br/>(incoming)
    participant P as Andiamo
    participant C as Cardano Preprod

    A->>P: open transfer request, agreed price
    P-->>B: private link with the terms
    B->>P: accept the terms
    P-->>D: transfer awaiting authorisation
    D->>P: authorise
    Note over P: administrative approval,<br/>not the settlement
    P->>P: build one transaction:<br/>spend position, pay seller,<br/>pay fee, set new holder
    P-->>A: sign (holder key)
    A->>P: witness
    P-->>D: sign (developer key)
    D->>P: witness
    P-->>B: sign (incoming holder key)
    B->>P: witness
    P->>C: submit
    C->>C: validator checks signatures,<br/>split and preserved terms
    alt a signature or condition is missing
        C-->>P: rejected — nothing moves
    else all satisfied
        C-->>P: confirmed in one block
        Note over A,B: A is paid · D takes its fee ·<br/>B holds the position and its<br/>remaining instalments
    end
```

The developer's authorisation and the settlement are deliberately separate steps. The app says
so, and the validator does not accept the first as a substitute for the second.

---

## On-chain evidence

**The first position is live on Preprod.** Minted, locked at the script and carrying its datum
— open the transaction and read it yourself. The operations that follow it are still marked
`pending`, and stay that way until each one has a hash anyone can check.

| Item | Value |
|---|---|
| Network | Cardano **Preprod** (network magic 1) |
| Validator | `position.position.spend` |
| Compiler | Aiken v1.1.24, Plutus V3 |
| Script hash (unapplied) | `bd9d84e0606251bff71cd11ab546e270d258f2afbbe8fde99dfc53d8` |
| Blueprint | [`blueprint/plutus.json`](blueprint/plutus.json) — 2.193 bytes of compiled code |
| Script address | [`addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej`](https://preprod.cardanoscan.io/address/addr_test1wpddu8ywxpseza8wpf08a84pvf5dupqn03skdmnqceh6t0ggn8tej) |
| Policy ID | `9e4f5a16a9b5f0e773dba7ccb2705edeb8bda5c6bab5adcd1fd3734b` |
| Position token | `ROJAS1798-4B`, quantity 1, held at the script |

| Operation | Transaction | Status |
|---|---|---|
| Position token mint | [`2c286a5b…125ceada`](https://preprod.cardanoscan.io/transaction/2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada) | ✅ confirmed |
| Contract creation (lock + datum) | [`2c286a5b…125ceada`](https://preprod.cardanoscan.io/transaction/2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada) | ✅ confirmed |
| Instalment payment | — | pending |
| Developer authorisation | — | pending |
| Atomic transfer settlement | — | pending |

### The transaction that created the first contract

[`2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada`](https://preprod.cardanoscan.io/transaction/2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada)

| | |
|---|---|
| Block | 5.524.130 · epoch 331 · 13 Dec 2026, 11:23:06 UTC |
| Fee | 0,207143 tADA |
| Signed by | the developer account, in Lace |
| Output | 2 tADA + `ROJAS1798-4B` ×1 at the position script, with an inline datum |

The datum on chain, read back from the UTxO:

Open [the app on Preprod](https://andiamo-pozo.vercel.app/app) with one of those two accounts
and it is this contract you are looking at, read live from the UTxO above.

| Field | Value |
|---|---|
| `position_id` | `ROJAS1798-4B` |
| `developer` | `ef7176c6ccc0d368…` |
| `holder` | `5d135e5c965f7415…` |
| `total_price` / `paid` | 131.000000 / 75.000000 tADA |
| `outstanding` | 56.000000 tADA |
| `installments` | 12 of 30, at 3.000000 tADA |
| `transfer_fee_bps` | 100 (1%) |

That contract is now a UTxO. The only way to move it is to satisfy the validator.

What **is** verified against Preprod today:

| Check | Result |
|---|---|
| Provider reaches Preprod | `GET /genesis` → `network_magic: 1` |
| Chain is readable | `GET /blocks/latest` → block 5.523.884, epoch 331 |
| Test wallets funded | three accounts: 5.999 / 10.000 / 4.000 tADA |
| Protocol parameters fetch | `coinsPerUtxoSize: 4310` |

Receipts in the example are labelled illustrative in the interface, and the explorer link appears
**only** for a real 64-character hash in live mode
([`lib/explorer.ts`](frontend/src/lib/explorer.ts)).

---

## Hackathon requirements

| Requirement | Implementation | Evidence | Status |
|---|---|---|---|
| Scaffolded with `cardano-init` | First commit is the generated scaffold | `a892e0a`, 2026-12-10 | ✅ |
| Effective use of ContractsLibrary | `redeem` reads the Settings UTxO and refuses while `pause_protocol` is true | `on-chain/lib/protocol_settings.ak`, `@contracts-library/meshjs` 0.2.0 | ✅ |
| `just build` passes | Aggregated across the three components | Blueprint written, frontend bundled | ✅ |
| `just test` passes | Aiken + off-chain + frontend | 28 + 20 + 64 | ✅ |
| Validator tests of our own | 21 on `position.ak`, 17 adversarial | `on-chain/validators/position.ak` | ✅ |
| Devnet E2E test | Ships with the scaffold | Skips — `yaci-devkit` not installed locally | ⚠️ skipped |
| Validators deployed to Preprod | Position minted and locked at the script | [`2c286a5b…`](https://preprod.cardanoscan.io/transaction/2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada) | ✅ |
| Script addresses and policy IDs in README | Both published | *On-chain evidence* | ✅ |
| Frontend against Preprod, one documented command | `just frontend` | *Run it* | ✅ |
| `.env.example`, no secrets, provider key configurable | `DEMETER_API_KEY`, `BLOCKFROST_URL` | [`.env.example`](.env.example) | ✅ |
| README with members and description | This file | — | ✅ |
| Public repo, hosted frontend | Vercel | [andiamo-pozo.vercel.app](https://andiamo-pozo.vercel.app) | ✅ |

---

## Run it

Five minutes. No Cardano knowledge needed for the first four.

**Prerequisites** — Node 20+, [`just`](https://just.systems), and
[`aiken`](https://aiken-lang.org) v1.1.24 (`npm i -g @aiken-lang/aiken`).

```bash
git clone https://github.com/bri-dev25/devx-hackathon-2026
cd devx-hackathon-2026
cp .env.example .env          # the Preprod provider key goes here; blank is fine to start
```

```bash
just build                    # compiles the validators, writes blueprint/plutus.json, bundles the app
just test                     # 116 tests across the three components
just frontend                 # http://localhost:5173
```

`just frontend` is the single documented command for the UI. It reads `CARDANO_NETWORK` from
`.env` as a public label and never reads the provider key: balances come from the connected
wallet.

**The example, no wallet:** `http://localhost:5173/app?mode=demo` — three switchable identities,
the whole flow end to end. Append `&reset=1` to start over.

**Real Preprod:** `http://localhost:5173/app`. Install [Lace](https://www.lace.io), switch it to
Preprod, and fund it from the
[testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet).

Per component: `just -f on-chain/Justfile --list`, and the same for `off-chain` and `frontend`.

---

## Layout

```
devx-hackathon-2026/
├── on-chain/              Aiken validators
│   ├── validators/
│   │   ├── position.ak    the contractual position — pay, transfer, 21 tests
│   │   └── giftcard.ak    scaffold example; its one-shot policy identifies positions
│   └── lib/               Settings bindings (ContractsLibrary)
├── off-chain/             MeshJS — transaction construction
│   └── src/position.ts    datum, redeemers, script address, builders
├── sdk/                   the typed contract between frontend and service
│   ├── types.ts
│   └── protocol.ts
├── frontend/              React 19 + Vite
│   └── src/
│       ├── landing/       the Andiamo landing  →  /
│       ├── luxury/        the operating app    →  /app
│       ├── protocol/      sample service, and the live stub
│       └── wallet/        CIP-30 adapter
├── blueprint/plutus.json  build artifact, read by off-chain and frontend
├── devnet/                Yaci DevKit, for the integration test
├── docs/                  architecture, decisions, integration contract
└── spec/                  protocol specification
```

---

## Tests

Measured on 2026-12-13 by running the commands below.

| Suite | Command | Result |
|---|---|---|
| Validators | `aiken check` | **28 checks, 0 errors, 0 warnings** |
| Off-chain | `npm test` in `off-chain/` | **20 passed**, 1 skipped (devnet) |
| Frontend | `npm test` in `frontend/` | **68 passed**, 4 of them against live Preprod |
| Types | `npm run typecheck` | clean, every package |
| Build | `just build` | ✅ |

Of the 28 validator checks, 21 belong to `position.ak`, and **17 are negative** — each one a rule
somebody would otherwise break:

- a transfer missing the developer's signature, the seller's, or the buyer's
- the holder naming themselves the new holder, or naming the developer
- delivery with no payment to the seller, and a fee one unit short
- an instalment paid to the wrong party, or one unit short
- a successor that leaves the counter where it was — the replay case
- a successor that clears the debt, resets the counter, or rewrites the schedule
- an instalment paid after the schedule is finished
- a position spent without leaving a successor

The frontend suite covers permissions (a buyer sees no issued positions; no session gives
`UNAUTHENTICATED`), navigation, the brand, and that a listing link is refused unless https.

### Known limits

- **One Preprod transaction so far** — the contract exists on chain; paying an instalment and
  settling a transfer are built and tested, but not yet submitted. A passing unit test is not a
  confirmed transaction, and this README does not present one as the other.
- **The devnet E2E test skips** without `yaci-devkit` installed.
- **Live mode reads the chain but does not write to it.** The app shows the real position, its
  datum and its UTxO reference; paying an instalment and settling a transfer are built and tested
  in `off-chain/src/position.ts` but are not yet wired through the app, and those calls say so
  instead of pretending.
- Insufficient-funds handling is surfaced from the provider, not yet exercised against a drained
  wallet on Preprod.

---

## Roadmap

**Implemented** — position validator with adversarial tests · off-chain builders for payment and
atomic transfer · typed SDK contract · landing and operating app · CIP-30 with challenge signing
and partial signing · sample service running all eight flows · ES / EN / PT.

**In progress** — writing from the app: the instalment and settlement transactions that
complete the evidence table.

**Planned** — developer onboarding and subscription billing · fiat on-ramp through the
developer's existing collection process · a regulated dollar stablecoin as the settlement asset ·
simplified sign-in that stays non-custodial · indexing for portfolios beyond a few hundred
contracts.

---

## Team

Two people, one contract between them.

**Brigitte Aponte** — product, design and frontend: the landing, the operating app, the CIP-30
integration and the whole signing experience. Also the on-chain validators, the off-chain
bindings and the Preprod integration.

**Luis Utrera** — architecture and the integration contract (`sdk/types.ts`, `sdk/protocol.ts`,
`docs/frontend-integration-contract.md`), plus the Preprod scaffold. Those interfaces are what
the system is still built on: every permission in the app crosses them.

The typed contract is why the two halves could be built in parallel and still meet. It is
documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and
[`docs/DECISIONS.md`](docs/DECISIONS.md).

The repository was scaffolded with `cardano-init`, and built with AI coding assistants
(Cursor, Claude Code), as the hackathon rules allow.

---

<p align="center">
  <a href="https://andiamo-pozo.vercel.app">andiamo-pozo.vercel.app</a>
</p>
