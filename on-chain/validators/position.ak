use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Address, Script, VerificationKey}
use cardano/assets.{AssetName, PolicyId, quantity_of}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}

// ---------------------------------------------------------------------------
// Contractual position: one UTxO per position, carrying a unique identifying
// token at this script address.
//
// The datum is the financial state of the contract. Two operations may move
// it, and each one has to leave exactly one successor at the same address
// holding the same token:
//
//   PayInstallment    the holder pays the next instalment to the developer
//   TransferPosition  the position changes hands against payment, atomically
//
// The rules below are the ones in `docs/ARCHITECTURE.md` under
// "Validadores e invariantes". The ledger stops a UTxO being spent twice; it
// does not check any of the business rules, so they are all checked here.
// ---------------------------------------------------------------------------

/// The financial state of one contractual position.
pub type PositionDatum {
  /// Stable identifier; also the asset name of the identifying token.
  position_id: AssetName,
  /// The issuer. Authorises every transfer and receives the instalments.
  developer: VerificationKeyHash,
  /// The current holder of the position.
  holder: VerificationKeyHash,
  /// The asset instalments and transfer prices are denominated in.
  pay_policy: PolicyId,
  pay_name: AssetName,
  /// Canonical hash of the agreed terms plus the contract document.
  agreement_hash: ByteArray,
  total_price: Int,
  /// Paid in so far, down payment included. Never includes a transfer price.
  paid: Int,
  outstanding: Int,
  installments_paid: Int,
  installments_total: Int,
  /// Contract v2.1 has fixed instalments (docs/DECISIONS.md D09).
  installment_amount: Int,
  /// The developer's contractual transfer fee, in basis points.
  transfer_fee_bps: Int,
}

pub type PositionRedeemer {
  PayInstallment
  TransferPosition { new_holder: VerificationKeyHash, price: Int }
}

/// How much of one asset a payment key hash receives in this transaction.
///
/// Summed across every output that pays them, because a builder is free to
/// split the payment, and compared with `>=` so change coming back to the
/// same party can never make a correct payment look short.
fn paid_to(
  outputs: List<Output>,
  owner: VerificationKeyHash,
  policy: PolicyId,
  name: AssetName,
) -> Int {
  list.foldr(
    outputs,
    0,
    fn(output, total) {
      when output.address.payment_credential is {
        VerificationKey(hash) ->
          if hash == owner {
            total + quantity_of(output.value, policy, name)
          } else {
            total
          }
        _ -> total
      }
    },
  )
}

/// The one successor of this position: same script address, same token.
///
/// Exactly one, so a transaction cannot split a position into two states or
/// quietly drop it. One position per transaction, as the MVP requires.
fn successor(
  outputs: List<Output>,
  script: ByteArray,
  id_policy: PolicyId,
  position_id: AssetName,
) -> Option<Output> {
  let carried =
    list.filter(
      outputs,
      fn(output) {
        output.address.payment_credential == Script(script) && quantity_of(
          output.value,
          id_policy,
          position_id,
        ) == 1
      },
    )
  when carried is {
    [only] -> Some(only)
    _ -> None
  }
}

/// Everything except the holder and the payment counters has to survive a
/// move untouched: the identity of the contract, its terms and its schedule.
fn terms_preserved(before: PositionDatum, after: PositionDatum) -> Bool {
  and {
    after.position_id == before.position_id,
    after.developer == before.developer,
    after.pay_policy == before.pay_policy,
    after.pay_name == before.pay_name,
    after.agreement_hash == before.agreement_hash,
    after.total_price == before.total_price,
    after.installments_total == before.installments_total,
    after.installment_amount == before.installment_amount,
    after.transfer_fee_bps == before.transfer_fee_bps,
  }
}

/// floor(price * bps / 10000), as the contract states it.
fn fee_of(price: Int, bps: Int) -> Int {
  price * bps / 10000
}

validator position(id_policy: PolicyId) {
  spend(
    datum: Option<PositionDatum>,
    redeemer: PositionRedeemer,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(state) = datum

    // The address being spent from, taken from the input itself rather than
    // trusted from the datum.
    expect Some(own_input) =
      list.find(tx.inputs, fn(input) { input.output_reference == own_ref })
    expect Script(script) = own_input.output.address.payment_credential

    // The position must actually be the one this datum describes.
    expect quantity_of(own_input.output.value, id_policy, state.position_id) == 1

    expect Some(next_output) =
      successor(tx.outputs, script, id_policy, state.position_id)
    expect InlineDatum(raw) = next_output.datum
    expect next: PositionDatum = raw

    and {
      terms_preserved(state, next),
      when redeemer is {
        PayInstallment -> {
          let amount = state.installment_amount
          and {
            // Only the holder may pay, and only while instalments remain.
            list.has(tx.extra_signatories, state.holder),
            state.installments_paid < state.installments_total,
            amount > 0,
            // The developer is paid the instalment in full, in the asset the
            // contract is denominated in.
            paid_to(tx.outputs, state.developer, state.pay_policy, state.pay_name) >= amount,
            // The counters advance by exactly one instalment. This is what
            // stops the same instalment being paid twice: a second payment
            // has to start from the successor state.
            next.installments_paid == state.installments_paid + 1,
            next.paid == state.paid + amount,
            next.outstanding == state.outstanding - amount,
            next.outstanding >= 0,
            // Paying never changes who holds the position.
            next.holder == state.holder,
          }
        }

        TransferPosition { new_holder, price } -> {
          let fee = fee_of(price, state.transfer_fee_bps)
          and {
            price > 0,
            // A new holder who is already a party would let someone approve
            // their own transfer.
            new_holder != state.holder,
            new_holder != state.developer,
            // Delivery versus payment: all three authorise the same
            // transaction, so the money and the position move together or
            // neither moves. The developer's signature is required here —
            // an administrative approval off-chain is not a substitute.
            list.has(tx.extra_signatories, state.holder),
            list.has(tx.extra_signatories, state.developer),
            list.has(tx.extra_signatories, new_holder),
            // The seller is paid the price net of the fee, the developer the
            // fee, both in the contract's asset.
            paid_to(tx.outputs, state.holder, state.pay_policy, state.pay_name) >= price - fee,
            paid_to(tx.outputs, state.developer, state.pay_policy, state.pay_name) >= fee,
            // Only the holder changes. The debt and the schedule travel with
            // the position, which is what the new holder takes over.
            next.holder == new_holder,
            next.paid == state.paid,
            next.outstanding == state.outstanding,
            next.installments_paid == state.installments_paid,
          }
        }
      },
    }
  }

  else(_) {
    fail
  }
}

// --------------------------------- TESTS --------------------------------------
// ------------------------------------------------------------------------------
// The positive cases prove the two operations go through. The negative ones
// are the point: every rule above is a rule somebody would otherwise break.

const test_id_policy: PolicyId =
  #"a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0"

const test_script: ByteArray =
  #"b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0"

const test_pay_policy: PolicyId =
  #"c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0c0"

const test_pay_name: AssetName = "tUSD"

const dev_pkh: VerificationKeyHash =
  #"11111111111111111111111111111111111111111111111111111111"

const holder_pkh: VerificationKeyHash =
  #"22222222222222222222222222222222222222222222222222222222"

const buyer_pkh: VerificationKeyHash =
  #"33333333333333333333333333333333333333333333333333333333"

const position_ref =
  OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }

fn base_state() -> PositionDatum {
  PositionDatum {
    position_id: "rojas-1798-4b",
    developer: dev_pkh,
    holder: holder_pkh,
    pay_policy: test_pay_policy,
    pay_name: test_pay_name,
    agreement_hash: #"deadbeef",
    total_price: 131000,
    paid: 75840,
    outstanding: 55160,
    installments_paid: 12,
    installments_total: 30,
    installment_amount: 3070,
    transfer_fee_bps: 100,
  }
}

fn position_output(state: PositionDatum) -> Output {
  Output {
    address: address.from_script(test_script),
    value: assets.from_lovelace(2000000)
      |> assets.add(test_id_policy, "rojas-1798-4b", 1),
    datum: InlineDatum(state),
    reference_script: None,
  }
}

fn position_input(state: PositionDatum) -> Input {
  Input { output_reference: position_ref, output: position_output(state) }
}

fn pay_to(owner: VerificationKeyHash, amount: Int) -> Output {
  Output {
    address: address.from_verification_key(owner),
    value: assets.from_lovelace(2000000)
      |> assets.add(test_pay_policy, test_pay_name, amount),
    datum: NoDatum,
    reference_script: None,
  }
}

fn run(
  state: PositionDatum,
  redeemer: PositionRedeemer,
  outputs: List<Output>,
  signers: List<VerificationKeyHash>,
) -> Bool {
  let tx =
    Transaction {
      ..placeholder,
      inputs: [position_input(state)],
      outputs: outputs,
      extra_signatories: signers,
    }
  position.spend(test_id_policy, Some(state), redeemer, position_ref, tx)
}

/// The successor after a correct instalment payment.
fn after_payment(state: PositionDatum) -> PositionDatum {
  PositionDatum {
    ..state,
    paid: state.paid + state.installment_amount,
    outstanding: state.outstanding - state.installment_amount,
    installments_paid: state.installments_paid + 1,
  }
}

// ----------------------------- paying an instalment ---------------------------

test pay_installment_advances_the_contract() {
  let state = base_state()
  run(
    state,
    PayInstallment,
    [position_output(after_payment(state)), pay_to(dev_pkh, 3070)],
    [holder_pkh],
  )
}

test pay_installment_needs_the_holder_signature() fail {
  let state = base_state()
  run(
    state,
    PayInstallment,
    [position_output(after_payment(state)), pay_to(dev_pkh, 3070)],
    [dev_pkh],
  )
}

test pay_installment_rejects_a_short_payment() fail {
  let state = base_state()
  run(
    state,
    PayInstallment,
    [position_output(after_payment(state)), pay_to(dev_pkh, 3069)],
    [holder_pkh],
  )
}

test pay_installment_rejects_payment_to_the_wrong_party() fail {
  let state = base_state()
  run(
    state,
    PayInstallment,
    [position_output(after_payment(state)), pay_to(buyer_pkh, 3070)],
    [holder_pkh],
  )
}

/// Paying without advancing the counter would let the same instalment be
/// settled again and again against the same state.
test pay_installment_cannot_leave_the_counter_behind() fail {
  let state = base_state()
  let frozen =
    PositionDatum {
      ..state,
      paid: state.paid + state.installment_amount,
      outstanding: state.outstanding - state.installment_amount,
    }
  run(
    state,
    PayInstallment,
    [position_output(frozen), pay_to(dev_pkh, 3070)],
    [holder_pkh],
  )
}

test pay_installment_cannot_rewrite_the_debt() fail {
  let state = base_state()
  let cooked = PositionDatum { ..after_payment(state), outstanding: 0 }
  run(
    state,
    PayInstallment,
    [position_output(cooked), pay_to(dev_pkh, 3070)],
    [holder_pkh],
  )
}

test pay_installment_cannot_rewrite_the_schedule() fail {
  let state = base_state()
  let cooked = PositionDatum { ..after_payment(state), installment_amount: 1 }
  run(
    state,
    PayInstallment,
    [position_output(cooked), pay_to(dev_pkh, 1)],
    [holder_pkh],
  )
}

test pay_installment_cannot_hand_the_position_over() fail {
  let state = base_state()
  let cooked = PositionDatum { ..after_payment(state), holder: buyer_pkh }
  run(
    state,
    PayInstallment,
    [position_output(cooked), pay_to(dev_pkh, 3070)],
    [holder_pkh],
  )
}

test pay_installment_stops_once_the_schedule_is_done() fail {
  let state = PositionDatum { ..base_state(), installments_paid: 30 }
  run(
    state,
    PayInstallment,
    [position_output(after_payment(state)), pay_to(dev_pkh, 3070)],
    [holder_pkh],
  )
}

/// Dropping the position instead of continuing it would let the holder walk
/// off with the token.
test pay_installment_needs_a_successor() fail {
  let state = base_state()
  run(state, PayInstallment, [pay_to(dev_pkh, 3070)], [holder_pkh])
}

// --------------------------------- the transfer -------------------------------

fn after_transfer(state: PositionDatum) -> PositionDatum {
  PositionDatum { ..state, holder: buyer_pkh }
}

/// 72000 at 1%: the developer takes 720, the seller receives 71280, and the
/// position moves — all in the one transaction, or not at all.
test transfer_moves_the_position_against_payment() {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [
      position_output(after_transfer(state)),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 720),
    ],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}

/// The rule the product is sold on: nobody approves their own transfer.
test transfer_needs_the_developer_signature() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [
      position_output(after_transfer(state)),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 720),
    ],
    [holder_pkh, buyer_pkh],
  )
}

test transfer_needs_the_seller_signature() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [
      position_output(after_transfer(state)),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 720),
    ],
    [dev_pkh, buyer_pkh],
  )
}

test transfer_needs_the_buyer_signature() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [
      position_output(after_transfer(state)),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 720),
    ],
    [holder_pkh, dev_pkh],
  )
}

/// Delivery without payment: the position moves but the seller gets nothing.
test transfer_rejects_delivery_without_payment() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [position_output(after_transfer(state)), pay_to(dev_pkh, 720)],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}

test transfer_rejects_a_short_fee() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [
      position_output(after_transfer(state)),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 719),
    ],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}

/// Keeping the position while taking the money.
test transfer_rejects_the_holder_as_new_holder() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: holder_pkh, price: 72000 },
    [position_output(state), pay_to(holder_pkh, 71280), pay_to(dev_pkh, 720)],
    [holder_pkh, dev_pkh],
  )
}

test transfer_rejects_the_developer_as_new_holder() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: dev_pkh, price: 72000 },
    [
      position_output(PositionDatum { ..state, holder: dev_pkh }),
      pay_to(holder_pkh, 71280),
      pay_to(dev_pkh, 720),
    ],
    [holder_pkh, dev_pkh],
  )
}

/// The debt travels with the position. Clearing it on the way through would
/// hand the new holder a contract they never agreed to.
test transfer_cannot_clear_the_debt() fail {
  let state = base_state()
  let cooked = PositionDatum { ..after_transfer(state), outstanding: 0 }
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [position_output(cooked), pay_to(holder_pkh, 71280), pay_to(dev_pkh, 720)],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}

test transfer_cannot_reset_the_counter() fail {
  let state = base_state()
  let cooked = PositionDatum { ..after_transfer(state), installments_paid: 0 }
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 72000 },
    [position_output(cooked), pay_to(holder_pkh, 71280), pay_to(dev_pkh, 720)],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}

test transfer_rejects_a_zero_price() fail {
  let state = base_state()
  run(
    state,
    TransferPosition { new_holder: buyer_pkh, price: 0 },
    [position_output(after_transfer(state))],
    [holder_pkh, dev_pkh, buyer_pkh],
  )
}
