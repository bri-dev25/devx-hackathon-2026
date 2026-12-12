# Design system — Cedo mi pozo

The single reference for how the interface looks. Tokens live in
[`src/styles.css`](src/styles.css) under `:root`; this file explains what they
are for. Change a value there, never in an individual rule.

`src/i18n/i18n.test.ts` asserts that every colour below is declared as a token,
that Poppins is the only interface face, that the corner radii stay on the
documented scale, and that no gradient creeps back in. If you change the
palette, change that test in the same commit.

---

## Palette

| Token | Value | Used for |
|---|---|---|
| `--bg` / `--ice` | `#EDF1FC` | Page background |
| `--light-blue` | `#DCEEFF` | Header, hero, chips, the next-due block |
| `--surface` | `#FFFFFF` | Cards — the only white on the page |
| `--paper` | `#F8FAFC` | Table headers, the URL field |
| `--primary` / `--accent` | `#2775CA` | The one primary action, links, active tab |
| `--primary-hover` | `#1D5FA8` | Primary hover, link text on light blue |
| `--ink` | `#1C132C` | Body and headings |
| `--muted` | `#64748B` | Labels, captions, secondary text |
| `--neutral` | `#434763` | Body copy that is secondary but still read |
| `--line` | `#E2E8F0` | Borders inside a card |
| `--line-strong` | `#CBD5E1` | Section separators and card outlines |
| `--good` | `#0E9F6E` | Up to date, verified, the developer's fee |
| `--warn` | `#B45309` | Action needed, transfer under way, demo mode |
| `--bad` | `#B91C1C` | Errors, reject |

**One accent per screen.** A card does not get its own colour. Status colour
appears on a pill, a progress bar or a badge — never as a card background.

## Type

Poppins for the entire interface. Source Code Pro **only** for identifiers that
a person may need to compare character by character: addresses, token ids,
agreement fingerprints. Never for money, dates or prose.

| Role | Size / line | Weight | Tracking |
|---|---|---|---|
| Hero and page title (`h1`) | 30 / 38 | 700 | -0.5px |
| Landing section (`h2`) | 28 / 36 | 700 | -0.5px |
| Card title | 22 / 30 | 600 | -0.25px |
| Section (`h2`) | 18 / 24 | 600 | -0.15px |
| Title (`h3`) | 16 / 24 | 600 | — |
| Body | 16 / 24 or 15 / 22 | 400 | — |
| Small body | 13 / 18 | 400 | — |
| Label | 13 or 12 | 500 | — |

At `680px` the hero alone steps up to 40 / 48. Every figure uses
`font-variant-numeric: tabular-nums`, so columns line up and a number does not
jump as it updates.

## Spacing

A single scale, `--s1` to `--s7` — `4 / 8 / 12 / 16 / 24 / 32 / 40px` — plus
`--page-margin` at `20px`. Use the tokens, not literal pixels. Generous by
default: a card breathes at `--s5` inside, sections separate at `--s5`.

## Shape and elevation

- `--radius` `12px` for cards and chips-with-corners, `--radius-sm` `8px` for
  buttons and inputs, `--radius-xs` `4px`, `--radius-lg` `16px` for the hero,
  `--radius-pill` for pills and badges.
- Borders carry the structure. `--shadow` is a 4%-opacity hairline;
  `--shadow-lift` is reserved for something that genuinely floats.
  **No gradients anywhere.**

## Layout

Mobile first. One column by default; the portfolio grid, the benefits and the
inline hero buttons appear at `680px`, and the frame relaxes at `900px`.
Content is capped at `56rem`.

Verified at **390px** and **1280px** in Chrome by rendering the app inside an
iframe of that exact width — the window-resize tool reports success without
changing the viewport, so it cannot be used for this. No horizontal scroll at
either width.

`overflow-x: hidden` is set on `<html>` **only**. The same rule on `<body>`
turns body into a scroll container and silently kills `position: sticky`, which
the bottom action bar depends on.

## Rules the screens follow

1. **One primary action per screen**, and on the two task screens it lives in
   `ActionBar` — pinned to the bottom of the viewport, within thumb reach.
   Everything else is an outline button or a quiet text link.
2. **Money is capped at two decimals** for display (`formatAmountDisplay`). The
   exact `Amount` from the SDK is what gets signed and submitted, and it is in
   the `title` attribute when display rounding hid digits. A figure the user is
   about to authorise renders with `exact`.
3. **Cards are positions, not listings.** A card shows capital paid in,
   instalments, progress and the next due date. Asking price, schedule,
   agreement hash and map belong in the detail, and the drier parts of the
   detail belong in a `Fold`.
4. **Nobody is named who has not been authenticated.** In demo mode the three
   actors are people — María González, Luciano Méndez and the fictional
   developer Vista Norte. In live mode a counterparty is a shortened address in
   Source Code Pro, never an invented name. `PersonName` decides; a raw
   `mock_buyer_a` must never reach the screen.
5. **Reference buildings are labelled as references.** A green tick means a
   listing was checked against its public source — never that a position is
   settled on chain, and never a legal warranty.
6. **No crypto jargon.** Not "wallet signature", "blockchain", "NFT", "UTxO".
   Say what happens: "firmá el ingreso", "comprobante", "certificado digital".
   Enforced for the primary copy by `i18n.test.ts`.
7. **Approval, authorisation and confirmation are three different things.** The
   developer's approval is administrative; the three signatures are
   cryptographic; the confirmation is on chain. `src/lib/journey.ts` keeps them
   as separate steps and the screens never merge them.
8. **Simulated data is unmistakable.** Demo mode shows a persistent amber strip
   naming the current person, and the footer states the amounts are test tUSD.
9. **Only terms the contract models.** Contract v2.1 has fixed instalments — no
   CAC indexation, no variable top-ups (`docs/DECISIONS.md` D09). A reference
   listing must not imply otherwise; `propertyLook.test.ts` guards this.
10. **No private link without its purpose.** `CopyLink` takes the explanation
    and the next step, and confirms the copy visibly.
11. **The landing explains before it shows.** Problem, then mechanism, then the
    settlement drawing, then what this is not. A photograph of a building is
    never the first thing on the page — leading with one makes the product read
    as a listings portal, which is the one thing it is not.

## Photographs

Contemporary architecture, daylight, balconies and greenery. Consistent
proportion: the card photograph is a `208px` band (`240px` from `900px` up),
`object-fit: cover`.

Two files are in rotation, both bright:

| File | Used by |
|---|---|
| `public/images/belgrano-gardens.jpg` | Rojas 1798, Rivera 2900, fallback |
| `public/images/recoleta-balconies.jpg` | Besares 2300, Fragata Sarmiento 62 |

`public/images/palermo-residence.jpg` is **out of rotation**: it is a dusk shot
— dark facade, blue-hour sky, portrait crop — which is the opposite of the
direction above. `propertyLook.test.ts` asserts no profile references it.

**Two photographs are needed** so the four reference buildings stop sharing
images. Drop them in `public/images/` and point the matching profile in
`src/lib/properties.ts` at them:

- `rojas-villa-crespo.jpg`
- `caballito-sarmiento.jpg`

Each: landscape, at least `1600×1067`, daylight, a modern residential facade
with balconies, no sepia or heavy filter, no readable brand or person.

## Components

Shared primitives are in [`src/components/ui.tsx`](src/components/ui.tsx):
`Page`, `Card`, `Fold`, `Badge`, `Money`, `PersonName`, `Rows`/`Row`,
`Progress`, `Banner`, `Notice`, `ErrorNote`, `Empty`, `Loading`, `CopyLink`,
`VerifiedMark`, `Faq`, `ActionBar`. The landing's two drawings live in
[`src/components/diagrams.tsx`](src/components/diagrams.tsx). Icons are inline SVG in
[`src/components/icons.tsx`](src/components/icons.tsx) — one stroke weight, one
24-unit grid, `currentColor`, no icon font to load. `PropertyCard` composes
these into the position card. Build a screen from these rather than adding
one-off markup.
