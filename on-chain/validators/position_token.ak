use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{ScriptHash, VerificationKeyHash}
use cardano/address.{
  Address, VerificationKey, from_script, from_verification_key,
}
use cardano/assets.{AssetName, PolicyId, add, from_asset, from_lovelace}
use cardano/transaction.{
  InlineDatum, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use helpers.{
  mock_input, mock_output_reference, test_policy_id, test_settings_policy,
  test_settings_token_name, with_position_settings,
}
use position.{PositionDatum, valid_position}
use protocol_settings

/// One-shot policy for the NFT authenticating a contractual-position UTxO.
/// The complete initial datum is a policy parameter so activation cannot mint
/// an identity token and attach it to a different economic agreement.
validator position_token(
  seed: OutputReference,
  position_script: ScriptHash,
  initial: PositionDatum,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) {
  mint(_redeemer: Data, own_policy: PolicyId, tx: Transaction) {
    expect Some(_) = list.find(
      tx.inputs,
      fn(input) { input.output_reference == seed },
    )
    expect [Pair(token_name, amount)] = tx.mint
      |> assets.tokens(own_policy)
      |> dict.to_pairs()
    expect token_name == initial.token_name
    expect amount == 1

    expect 0 == initial.paid_installments
    expect valid_position(initial)
    expect list.has(tx.extra_signatories, payment_key(initial.developer))
    expect list.has(tx.extra_signatories, payment_key(initial.holder))

    expect [state_output] = list.filter(
      tx.outputs,
      fn(output) {
        output.address == from_script(position_script) && assets.quantity_of(
          output.value,
          own_policy,
          initial.token_name,
        ) == 1
      },
    )
    expect InlineDatum(output_data) = state_output.datum
    expect output_datum: PositionDatum = output_data
    expect output_datum == initial

    let settings = protocol_settings.read_position(
      tx,
      settings_policy,
      settings_token_name,
    )
    and {
      !settings.params.pause_protocol,
      paid_to(
        tx.outputs,
        initial.developer,
        initial.payment_policy,
        initial.payment_asset_name,
      ) == initial.down_payment,
    }
  }

  else(_) {
    fail
  }
}

fn payment_key(address: Address) -> VerificationKeyHash {
  expect VerificationKey(key) = address.payment_credential
  key
}

fn paid_to(
  outputs: List<Output>,
  recipient: Address,
  policy_id: PolicyId,
  asset_name: AssetName,
) -> Int {
  list.foldl(
    outputs,
    0,
    fn(output, total) {
      if output.address == recipient {
        total + assets.quantity_of(output.value, policy_id, asset_name)
      } else {
        total
      }
    },
  )
}

// Test fixtures intentionally use recognisable hashes and integer amounts.
const position_script =
  #"66666666666666666666666666666666666666666666666666666666"

fn developer() -> Address {
  from_verification_key(
    #"11111111111111111111111111111111111111111111111111111111",
  )
}

fn holder() -> Address {
  from_verification_key(
    #"22222222222222222222222222222222222222222222222222222222",
  )
}

fn treasury() -> Address {
  from_verification_key(
    #"55555555555555555555555555555555555555555555555555555555",
  )
}

fn initial_position() -> PositionDatum {
  PositionDatum {
    version: 1,
    token_name: "position-1",
    developer: developer(),
    holder: holder(),
    agreement_hash: #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    payment_policy: #"33333333333333333333333333333333333333333333333333333333",
    payment_asset_name: "tUSD",
    total_price: 100_000,
    down_payment: 20_000,
    installment_amount: 2_000,
    installment_count: 40,
    paid_installments: 0,
    paid_amount: 20_000,
    outstanding_amount: 80_000,
    transfer_fee_bps: 100,
  }
}

fn position_output(initial: PositionDatum) -> Output {
  Output {
    address: from_script(position_script),
    value: from_lovelace(2_000_000)
      |> add(test_policy_id, initial.token_name, 1),
    datum: InlineDatum(initial),
    reference_script: None,
  }
}

fn payment_output(initial: PositionDatum, amount: Int) -> Output {
  Output {
    address: initial.developer,
    value: from_asset(
      initial.payment_policy,
      initial.payment_asset_name,
      amount,
    ),
    datum: NoDatum,
    reference_script: None,
  }
}

fn activation_tx(
  initial: PositionDatum,
  seed: OutputReference,
  minted: Int,
  down_payment: Int,
  signers: List<VerificationKeyHash>,
  paused: Bool,
) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [mock_input(seed)],
    mint: from_asset(test_policy_id, initial.token_name, minted),
    outputs: [position_output(initial), payment_output(initial, down_payment)],
    extra_signatories: signers,
  }
    |> with_position_settings(paused, treasury())
}

fn run_activation(
  expected: PositionDatum,
  seed: OutputReference,
  tx: Transaction,
) -> Bool {
  position_token.mint(
    seed,
    position_script,
    expected,
    test_settings_policy,
    test_settings_token_name,
    "",
    test_policy_id,
    tx,
  )
}

test activation_succeeds() {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      seed,
      1,
      initial.down_payment,
      [payment_key(initial.developer), payment_key(initial.holder)],
      False,
    ),
  )
}

test activation_without_seed_fails() fail {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      mock_output_reference(1),
      1,
      initial.down_payment,
      [payment_key(initial.developer), payment_key(initial.holder)],
      False,
    ),
  )
}

test activation_wrong_mint_amount_fails() fail {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      seed,
      2,
      initial.down_payment,
      [payment_key(initial.developer), payment_key(initial.holder)],
      False,
    ),
  )
}

test activation_without_holder_fails() fail {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      seed,
      1,
      initial.down_payment,
      [payment_key(initial.developer)],
      False,
    ),
  )
}

test activation_wrong_datum_fails() fail {
  let expected = initial_position()
  let actual = PositionDatum {
    ..expected,
    agreement_hash: #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  }
  let seed = mock_output_reference(0)
  run_activation(
    expected,
    seed,
    activation_tx(
      actual,
      seed,
      1,
      actual.down_payment,
      [payment_key(expected.developer), payment_key(expected.holder)],
      False,
    ),
  )
}

test activation_underpays_down_payment_fails() fail {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      seed,
      1,
      initial.down_payment - 1,
      [payment_key(initial.developer), payment_key(initial.holder)],
      False,
    ),
  )
}

test activation_while_paused_fails() fail {
  let initial = initial_position()
  let seed = mock_output_reference(0)
  run_activation(
    initial,
    seed,
    activation_tx(
      initial,
      seed,
      1,
      initial.down_payment,
      [payment_key(initial.developer), payment_key(initial.holder)],
      True,
    ),
  )
}
