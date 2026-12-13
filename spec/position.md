# Contractual position protocol

## Scope

The protocol represents one contractual position in an off-plan property.  It
does not represent real-estate title and does not prove that the property or the
legal agreement is valid.  One authenticated state UTxO records the current
holder and the remaining fixed installments.  The position is activated once,
can advance by one full installment, and can be transferred atomically with its
private sale payment.

The MVP processes one position per transaction.  This is an explicit security
rule: it prevents one continuation or payment output from satisfying several
position inputs.

## Actors

| Actor | On-chain authority |
| --- | --- |
| Developer | Payment key fixed at activation; signs activation and transfer and receives installments. |
| Holder | Payment key in the current datum; signs installments and transfers. |
| New holder | Payment key supplied by the transfer transaction; signs the transfer. |

Roles are relative to each position.  There is no global issuer allowlist.

## Assets

### Position token

Exactly one native token authenticates a position UTxO.  Its one-shot minting
policy is parameterised by a seed `OutputReference`, token name, expected initial
datum and the position script hash.  Minting requires:

- consumption of the seed;
- exactly `+1` of the configured token and no other name under the policy;
- developer and initial-holder signatures;
- exactly one output at the position script carrying the token and the exact
  initial datum;
- a valid initial economic state; and
- payment of the exact down payment to the developer in the configured asset.

The token is never held in a participant's wallet.  Installment and transfer
transactions must preserve it in exactly one successor at the same full script
address.  The MVP has no burn/close transition.

### Payment asset

The datum fixes a policy ID and asset name.  All economic amounts are integers
in that asset's minimum unit.  ADA locked for minimum-UTxO is not part of the
contract price and is preserved exactly with the position state.

## ContractsLibrary Settings

Every position validator instance is parameterised by the NFT identifying a
ContractsLibrary Settings UTxO.  The Settings datum's current value contains:

- `pause_protocol`;
- the transfer treasury address.

The reference input is authenticated by the Settings NFT, not by address.  When
paused, installment and transfer transitions fail.  The position's agreed
`transfer_fee_bps` remains immutable; Settings supplies the authenticated
treasury destination. This keeps the contractual fee stable while operational
changes remain subject to ContractsLibrary's delayed Settings update.

## Position datum

Immutable fields:

- version (`1`);
- token name;
- developer full address;
- agreement SHA-256;
- payment policy ID and asset name;
- total price and down payment;
- fixed installment amount and total installment count;
- transfer fee in basis points.

Mutable fields:

- holder full address;
- paid amount;
- outstanding amount;
- paid installment count.

Required arithmetic invariants:

- all economic quantities are non-negative;
- `total_price = down_payment + installment_amount * installment_count`;
- `paid_amount + outstanding_amount = total_price`;
- `paid_amount = down_payment + installment_amount * paid_installments`;
- `0 <= paid_installments <= installment_count`;
- `0 <= transfer_fee_bps <= 10000`.

## Redeemers

### `PayInstallment`

- only the current holder signs;
- the protocol is not paused;
- exactly one position input and exactly one authenticated continuation exist;
- full address and value of the state UTxO are preserved;
- every immutable datum field and the holder are preserved;
- paid installments increase by exactly one;
- paid amount increases and outstanding amount decreases by exactly the fixed
  installment;
- the developer receives at least that installment in the payment asset; and
- payment after the final installment is rejected.

### `Transfer { new_holder, transfer_price }`

- current holder, new holder and developer all sign;
- the protocol is not paused;
- new holder differs from current holder and developer;
- transfer price is positive;
- exactly one position input and authenticated continuation exist;
- full address, value, token and every datum field except holder are preserved;
- `fee = floor(transfer_price * transfer_fee_bps / 10000)`;
- the old holder receives at least `transfer_price - fee` in the payment asset;
- the Settings treasury receives at least `fee`; and
- the transfer price does not change paid amount, outstanding amount or the
  installment counter.

All signers sign the same transaction body.  Backend administrative approval is
not a substitute for the developer's on-chain authorization.

## Security invariants

1. One seed can activate at most one position token.
2. A genuine position is identified by its token, not merely by script address
   or datum.
3. The token remains in exactly one output at the input's full script address.
4. Only one position script input may be consumed per transaction.
5. State value is preserved exactly; unrelated assets cannot be removed.
6. Only the fields allowed by the selected transition may change.
7. Settings is read from an authenticated reference input.
8. Amounts cannot become negative and fee calculation rounds down exactly once.
9. Outputs are located by address/token predicates, never trusted by index.
10. Off-chain code may add coordination and UX checks but cannot replace any of
    these on-chain rules.

## Off-chain coordination

Offers, documents, transfer requests and multisignature sessions remain private
off-chain data.  The backend selects inputs, constructs one immutable body,
verifies partial witnesses and submits it.  The UTxO reference is the position
revision.  If another transaction consumes it, the old session is stale and its
witnesses are never reused.

The buyer supplies the activation seed from a verified spendable output
separate from collateral. The backend records the seed, expected position
output, and signing session together. Activation is projected after the
indexer reports block inclusion and the matching output with its inline datum.

Devnet builds use a 90-second signing deadline measured from the latest
indexed block. Preprod builds use a 20-minute signing deadline.
