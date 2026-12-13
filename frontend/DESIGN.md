# Design system — Cedo mi Pozo

The single reference for how the operating app looks. Tokens live in
[`src/styles.css`](src/styles.css) under `:root`; this file explains what they
are for. Change a value there, never in an individual rule.

`src/i18n/i18n.test.ts` asserts that every colour below is declared as a token,
that Plus Jakarta Sans is the only interface face, that the corner radii stay on
the documented scale, that no gradient creeps back in, and that no photography
reaches the app. If you change the palette, change that test in the same commit.

---

## Palette

| Token | Value | Used for |
|---|---|---|
| `--bg` | `#F5F7FB` | Page background |
| `--ice` / `--light-blue` | `#EAF0FF` | Active menu item, icon tiles, the next-due block |
| `--surface` | `#FFFFFF` | Cards and the side menu — the only white on the page |
| `--paper` | `#F8FAFC` | Table headers, the URL field |
| `--primary` / `--accent` | `#245BDC` | The one primary action, links, active item, progress |
| `--primary-hover` | `#1B48B2` | Primary hover |
| `--deep` | `#152D58` | The institutional navy: one money block per screen |
| `--ink` | `#17243B` | Body and headings |
| `--muted` | `#62718A` | Labels, captions, secondary text |
| `--neutral` | `#53647B` | Body copy that is secondary but still read |
| `--line` | `#E3E9F1` | Card borders and section hairlines |
| `--line-strong` | `#CDD7E6` | Inputs and stronger separators |
| `--good` | `#167852` | Up to date, confirmed, the developer's fee |
| `--warn` | `#8A5A10` | Action needed, transfer under way, demo mode |
| `--bad` | `#B4231F` | Errors, reject |

**One accent per screen.** A card does not get its own colour. Status colour
appears on a pill, a progress bar or a badge — never as a card background. The
deep navy appears exactly once per screen, on the block that carries money.

## Type

Plus Jakarta Sans for the entire interface. Source Code Pro **only** for
identifiers a person may need to compare character by character: addresses,
token ids, agreement fingerprints. Never for money, dates or prose.

| Role | Size / line | Weight | Tracking |
|---|---|---|---|
| Page title (`h1`) | 30 / 38 | 700 | -0.5px |
| Hero figure | clamp(30, 7vw, 44) | 800 | -0.03em |
| Landing section (`h2`) | 28 / 36 | 700 | -0.5px |
| Card title | 20–22 | 700–800 | -0.02em |
| Section (`h2`) | 19 / 24 | 600 | -0.15px |
| Metric tile | 22–24 | 800 | -0.02em |
| Title (`h3`) | 15–16 | 700 | — |
| Body | 15 / 22 | 400 | — |
| Small body / label | 12–13 | 500–700 | — |

Every figure uses `font-variant-numeric: tabular-nums`, so columns line up and a
number does not jump as it updates.

## Spacing

A single scale, `--s1` to `--s7` — `4 / 8 / 12 / 16 / 24 / 32 / 40px` — plus
`--page-margin` at `20px` and `--sidebar` at `240px`. Use the tokens, not
literal pixels. A card breathes at `--s5` inside; sections separate at `--s5`.

## Shape and elevation

- `--radius-lg` `20px` for cards and the money block, `--radius` `12px` for
  buttons, chips and inputs, `--radius-sm` `8px`, `--radius-xs` `4px`,
  `--radius-pill` for pills and badges.
- **Borders carry the structure, not shadows.** `--shadow` is a 4%-opacity
  hairline; `--shadow-lift` and `--shadow-deep` are reserved for the two
  surfaces that genuinely float. **No gradients anywhere.**

## Layout

Two shells, chosen by whether there is a session:

- **Public** (`.app` / `.chrome` / `.frame`) — the landing and the sign-in
  screen. Brand, language switch, content capped at `56rem`.
- **Workspace** (`.layout`) — everything behind sign-in. A side menu from
  `960px` up; below that the same menu becomes a horizontal scrolling rail
  under the brand, which is what keeps it usable on a phone. Content caps at
  `1180px`.

Mobile first throughout. Metric tiles go three-up at `560px`, the contract grid
two-up at `860px`, the side menu appears at `960px`.

`overflow-x: hidden` is set on `<html>` **only**. The same rule on `<body>`
turns body into a scroll container and silently kills `position: sticky`, which
the bottom action bar depends on.

## Navigation

The menu is **derived from the contracts the account takes part in**, never from
a role selector — roles are per contract (`docs/DECISIONS.md` D04). A holder
sees *Mis contratos* and *Pagos*; a developer on the same screens sees
*Contratos* and *Cobranzas*; an account on both sides sees both groups inside
those screens. `buildSections` in `src/components/Shell.tsx` is the only place
this is decided, and the counts next to a section come from `allowedActions`.

## Rules the screens follow

1. **One primary action per screen**, and on a task screen it lives in
   `ActionBar` — pinned to the bottom of the viewport, within thumb reach.
   Everything else is an outline button or a quiet text link.
2. **Money is capped at two decimals** for display (`formatAmountDisplay`). The
   exact `Amount` from the SDK is what gets signed and submitted, and it is in
   the `title` attribute when display rounding hid digits. A figure the user is
   about to authorise renders with `exact`, and names its asset.
3. **No photography, no listings data.** The integration contract carries one
   piece of property information — `propertyReference`, free text the developer
   wrote. `src/lib/property.ts` derives everything on screen from it. The app
   invents no building, no neighbourhood, no agency and no link. The one image
   left in the repository belongs to the public landing's preview card.
4. **"Ver propiedad original" is informational.** It appears only when the
   developer supplied a URL, opens in a new tab, and is visually distinct from a
   private invitation to accept an offer or take over a contract.
5. **Nobody is named who has not been authenticated.** In demo mode the three
   actors are people — María González, Luciano Méndez and the fictional
   developer Vista Norte. In live mode a counterparty is a shortened address in
   Source Code Pro, never an invented name. `PersonName` decides; a raw
   `mock_buyer_a` must never reach the screen.
6. **No crypto jargon.** Not "wallet signature", "blockchain", "NFT", "UTxO".
   Say what happens: "firmá el ingreso", "comprobante", "certificado digital".
   Enforced for the primary copy by `i18n.test.ts`.
7. **Approval, authorisation and confirmation are three different things.** The
   developer's approval is administrative; the three signatures are
   cryptographic; the confirmation is on chain. `src/lib/journey.ts` keeps them
   as separate steps and the screens never merge them.
8. **Simulated data is unmistakable.** The environment chip appears in the top
   bar and in the side menu on every screen, demo mode carries an amber
   identity strip, and the footer states the amounts are test tUSD. A receipt
   links to the public Preprod explorer **only** in live mode and **only** for a
   64-character hash the SDK returned (`src/lib/explorer.ts`); a demo receipt
   says so instead of linking nowhere.
9. **Only terms the contract models.** Contract v2.1 has fixed instalments — no
   CAC indexation, no variable top-ups (`docs/DECISIONS.md` D09).

## Data loading

`src/app/WorkspaceContext.tsx` loads positions, offers and transfer requests
**once per account** and shares them. Before this, the navigation, the dashboard
and every list screen called the same three methods independently, so changing
section re-fetched everything and left a spinner on screen each time — the main
cause of the sluggishness reported in testing. A completed operation calls
`reload()`, which refreshes every screen that shows it.

Freshness is keyed on `session.userId` and derived, not flagged: for one render
a flag set inside an effect still shows the previous account's data under the
new account's name, which is what made profile switching look inconsistent.

## Contract gaps found while building this — now closed

Both were agreed into the contract on 13/12: `OfferTerms.propertyUrl` carries
the developer's listing address as its own field, and `getIssuedPositions()`
answers what an account issued. The workspace no longer walks the offers to
rebuild a developer's portfolio. What follows is why they existed.

### Previously

Neither is worked around by inventing an endpoint; both are listed so they can
be agreed before the SDK lands.

1. **No field for the developer's own listing URL.** `OfferTerms` carries only
   `propertyReference` (free text). The offer form appends an https URL to that
   reference and `propertyView` reads it back out. An optional `propertyUrl` on
   `OfferTerms` would replace this; until then the encoding is interim and
   marked as such in both files.
2. **`getPositions` lists only the holder's positions** — the integration
   contract states this explicitly. A developer's portfolio of active contracts
   and collections therefore cannot be read from it. The workspace works around
   it *within the contract*: the account's own offers carry `positionId`, and
   `getPosition` is permitted for the issuer, so issued contracts are fetched
   one by one. That is correct but O(offers); a `getIssuedPositions` or a filter
   argument would be the real fix.

## Entry

`/` is the application, not a marketing page. Sample data is the default
environment and signs itself in, so the dashboard is on screen from the first
paint; the real Preprod environment asks for a wallet first. The commercial
page is kept at `/landing`, out of the main flow, for a later stage.

One control changes environment, in both directions (`EnvironmentSwitch`), on
the sign-in screen and under Mi cuenta. The environment is named in the top bar
and the side menu on every screen.

A gated route reached without a session redirects to `/connect?next=<path>`, so
a private invitation to an offer or a transfer survives the sign-in. `next` is
accepted only as a single in-app path.

## Page background

`public/bg-edificios.jpg` is pinned to the bottom right of both shells —
`right bottom / cover / no-repeat / fixed` — so the skyline stays put while
the content scrolls. Three layers, declared on `.app` and `.layout`:

1. A veil, `linear-gradient(105deg, rgba(248,250,252,.92), rgba(248,250,252,.02))`,
   over the image. It is opaque on the left, where headings and ledes sit
   directly on the page, and clears to the right so the towers read.
2. The image itself.
3. A sky wash behind it, so the page still looks finished while the image
   loads or if it is ever missing.

Below `860px` the image scales up until the towers reach the text column, so
the veil holds at `.96` across the first 42% before it clears. This is the one
place a gradient is allowed; `i18n.test.ts` asserts every other surface stays
flat.

---

# The operating app

`/` is the operating app: one floating card, two steps, two operations. Its
sheet is `src/luxury/luxury.css`, every rule scoped under `.lux` so the earlier
workspace screens — which still cover issuing and activating an offer, at
`/inicio` and below — keep their own look. `i18n.test.ts` asserts that scoping.

**Type.** Poppins for the interface, Source Code Pro only for addresses, key
hashes and transaction hashes.

**Palette.** Ink `#0F172A`, stone `#78716C` / `#A8A29E`, ivory `#FFFFFF`,
cobalt `#1D4ED8` for the primary action, verified teal `#0F766E` for a signature
that is in. No progress bars.

**Background.** `public/bg-edificios.jpg`, `right bottom / cover / no-repeat /
fixed`, over two radial washes and a 56px grid, under a fixed `.veil` that holds
the left side readable and clears to the right so the towers show.

## What the screen reads from the protocol

Nothing on screen is decided by the layout. Every state comes from the
integration contract:

| On screen | Source |
|---|---|
| The role in the wallet pill | the authenticated address against `holderAddress`, `developerAddress` and the request's `newBuyerAddress` |
| Instalment amount | `position.nextInstallment.amount` — shown, never asked for |
| "Firmar con Lace" enabled | `position.allowedActions` |
| The three signature rows | `session.requiredSignatures` (`SELLER` / `DEVELOPER` / `BUYER`) and their `signed` flag |
| Which row this account may act on | `transfer.allowedActions` and `session.canSign` |
| The receipt hash and its explorer link | `session.txHash`, linked only in live mode (`lib/explorer.ts`) |

The role picker in the top bar exists **only in sample mode**. On Preprod the
role is detected and there is nothing to choose.

## Where the design and the protocol disagree

Kept as the protocol has it, and listed here rather than worked around:

1. **The design signs in the order Holder → Developer → Buyer.** The protocol
   needs the buyer to *accept* before the developer approves, so the rows show
   the real reason each one is blocked instead of a fixed queue. The three rows
   themselves are right: they are the transaction's three required signatures.
2. **The design shows a Lace dialog for every step.** Accepting and approving
   are administrative, not signatures, so they run from the row without one.
   Only a real transaction opens the wallet dialog.
3. **The design lets the instalment amount be typed.** The schedule fixes it,
   so the field shows the contract's figure and is read-only.
4. **The design hard-codes `USD` and a 2% fee.** Amounts carry the asset the
   contract is denominated in, and the fee comes from `transferFeeBps`.
5. **The design's four units are local data.** Only `propertyReference` is on
   chain; neighbourhood, layout and delivery live in `src/luxury/units.ts` and
   are matched to a position by a keyword in that reference.
