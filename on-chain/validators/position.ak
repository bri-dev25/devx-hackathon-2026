use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/primitive/bytearray
use cardano/address.{
  Address, Credential, Inline, Pointer, Script, VerificationKey, from_script,
  from_verification_key,
}
use cardano/assets.{AssetName, Assets, PolicyId, add, from_asset, from_lovelace}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use helpers.{
  mock_output_reference, test_policy_id, test_settings_policy,
  test_settings_token_name, with_position_settings,
}
use protocol_settings

/// The authenticated state carried by one contractual-position UTxO.
pub type PositionDatum {
  version: Int,
  token_name: AssetName,
  developer: Address,
  holder: Address,
  agreement_hash: ByteArray,
  payment_policy: PolicyId,
  payment_asset_name: AssetName,
  total_price: Int,
  down_payment: Int,
  installment_amount: Int,
  installment_count: Int,
  paid_installments: Int,
  paid_amount: Int,
  outstanding_amount: Int,
  transfer_fee_bps: Int,
}

pub type PositionAction {
  PayInstallment
  Transfer { new_holder: Address, transfer_price: Int }
}

fn credential_well_formed(credential: Credential) -> Bool {
  when credential is {
    VerificationKey(hash) -> bytearray.length(hash) == 28
    Script(hash) -> bytearray.length(hash) == 28
  }
}

fn address_well_formed(address: Address) -> Bool {
  when address.payment_credential is {
    VerificationKey(hash) ->
      bytearray.length(hash) == 28 && when address.stake_credential is {
        Some(Inline(credential)) -> credential_well_formed(credential)
        Some(Pointer { .. }) -> False
        None -> True
      }
    Script(_) -> False
  }
}

fn payment_key(address: Address) -> VerificationKeyHash {
  expect VerificationKey(key) = address.payment_credential
  key
}

/// Economic invariants shared by activation and every state transition.
pub fn valid_position(datum: PositionDatum) -> Bool {
  and {
    datum.version == 1,
    bytearray.length(datum.agreement_hash) == 32,
    bytearray.length(datum.token_name) > 0,
    address_well_formed(datum.developer),
    address_well_formed(datum.holder),
    datum.developer != datum.holder,
    datum.total_price > 0,
    datum.down_payment >= 0,
    datum.installment_amount > 0,
    datum.installment_count > 0,
    datum.paid_installments >= 0,
    datum.paid_installments <= datum.installment_count,
    datum.paid_amount >= 0,
    datum.outstanding_amount >= 0,
    datum.transfer_fee_bps >= 0,
    datum.transfer_fee_bps <= 10_000,
    datum.total_price == datum.down_payment + datum.installment_amount * datum.installment_count,
    datum.paid_amount == datum.down_payment + datum.installment_amount * datum.paid_installments,
    datum.paid_amount + datum.outstanding_amount == datum.total_price,
  }
}

fn same_contract(left: PositionDatum, right: PositionDatum) -> Bool {
  and {
    left.version == right.version,
    left.token_name == right.token_name,
    left.developer == right.developer,
    left.agreement_hash == right.agreement_hash,
    left.payment_policy == right.payment_policy,
    left.payment_asset_name == right.payment_asset_name,
    left.total_price == right.total_price,
    left.down_payment == right.down_payment,
    left.installment_amount == right.installment_amount,
    left.installment_count == right.installment_count,
    left.transfer_fee_bps == right.transfer_fee_bps,
  }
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

fn payment_transition(
  current: PositionDatum,
  next: PositionDatum,
  tx: Transaction,
) -> Bool {
  and {
    list.has(tx.extra_signatories, payment_key(current.holder)),
    current.paid_installments < current.installment_count,
    same_contract(current, next),
    next.holder == current.holder,
    next.paid_installments == current.paid_installments + 1,
    next.paid_amount == current.paid_amount + current.installment_amount,
    next.outstanding_amount == current.outstanding_amount - current.installment_amount,
    valid_position(next),
    paid_to(
      tx.outputs,
      current.developer,
      current.payment_policy,
      current.payment_asset_name,
    ) >= current.installment_amount,
  }
}

fn transfer_transition(
  current: PositionDatum,
  next: PositionDatum,
  new_holder: Address,
  transfer_price: Int,
  treasury: Address,
  tx: Transaction,
) -> Bool {
  let fee = transfer_price * current.transfer_fee_bps / 10_000
  let seller_proceeds = transfer_price - fee
  and {
    transfer_price > 0,
    address_well_formed(new_holder),
    new_holder != current.holder,
    new_holder != current.developer,
    list.has(tx.extra_signatories, payment_key(current.holder)),
    list.has(tx.extra_signatories, payment_key(new_holder)),
    list.has(tx.extra_signatories, payment_key(current.developer)),
    same_contract(current, next),
    next.holder == new_holder,
    next.paid_installments == current.paid_installments,
    next.paid_amount == current.paid_amount,
    next.outstanding_amount == current.outstanding_amount,
    valid_position(next),
    paid_to(
      tx.outputs,
      current.holder,
      current.payment_policy,
      current.payment_asset_name,
    ) >= seller_proceeds,
    paid_to(
      tx.outputs,
      treasury,
      current.payment_policy,
      current.payment_asset_name,
    ) >= fee,
  }
}

validator position(settings_policy: PolicyId, settings_token_name: AssetName) {
  spend(
    datum: Option<PositionDatum>,
    action: PositionAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(current) = datum
    expect Some(own_input) = find_input(tx.inputs, own_ref)

    // A genuine state cell carries exactly one non-ADA asset: its identity NFT.
    expect [token_policy] = own_input.output.value
      |> assets.without_lovelace()
      |> assets.policies()
    expect [Pair(token_name, token_quantity)] = own_input.output.value
      |> assets.tokens(token_policy)
      |> dict.to_pairs()
    expect token_quantity == 1
    expect token_name == current.token_name

    // MVP: one state input per transaction, so one output cannot satisfy two.
    expect
      1 == list.count(
        tx.inputs,
        fn(input) {
          input.output.address.payment_credential == own_input.output.address.payment_credential
        },
      )

    expect [continuation] = list.filter(
      tx.outputs,
      fn(output) {
        output.address == own_input.output.address && assets.quantity_of(
          output.value,
          token_policy,
          token_name,
        ) == 1
      },
    )
    expect continuation.value == own_input.output.value
    expect InlineDatum(next_data) = continuation.datum
    expect next: PositionDatum = next_data
    expect [] = tx.mint |> assets.tokens(token_policy) |> dict.to_pairs()

    let settings = protocol_settings.read_position(
      tx,
      settings_policy,
      settings_token_name,
    )
    expect !settings.params.pause_protocol

    when action is {
      PayInstallment -> payment_transition(current, next, tx)
      Transfer { new_holder, transfer_price } ->
        transfer_transition(
          current,
          next,
          new_holder,
          transfer_price,
          settings.params.treasury,
          tx,
        )
    }
  }

  else(_) {
    fail
  }
}

fn initial_position() -> PositionDatum {
  let developer = from_verification_key(
    #"11111111111111111111111111111111111111111111111111111111",
  )
  let holder = from_verification_key(
    #"22222222222222222222222222222222222222222222222222222222",
  )
  PositionDatum {
    version: 1,
    token_name: "position-1",
    developer,
    holder,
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

test valid_initial_position() {
  valid_position(initial_position())
}

test invalid_negative_outstanding() {
  !valid_position(
    PositionDatum { ..initial_position(), outstanding_amount: -1 },
  )
}

test invalid_price_equation() {
  !valid_position(PositionDatum { ..initial_position(), total_price: 99_999 })
}

test invalid_paid_equation() {
  !valid_position(PositionDatum { ..initial_position(), paid_amount: 20_001 })
}

test invalid_fee_above_basis_points() {
  !valid_position(
    PositionDatum { ..initial_position(), transfer_fee_bps: 10_001 },
  )
}

test invalid_agreement_hash_length() {
  !valid_position(PositionDatum { ..initial_position(), agreement_hash: #"aa" })
}

test invalid_script_holder() {
  !valid_position(
    PositionDatum { ..initial_position(), holder: state_address() },
  )
}

fn buyer() -> Address {
  from_verification_key(
    #"44444444444444444444444444444444444444444444444444444444",
  )
}

fn treasury() -> Address {
  from_verification_key(
    #"55555555555555555555555555555555555555555555555555555555",
  )
}

fn state_address() -> Address {
  from_script(#"66666666666666666666666666666666666666666666666666666666")
}

fn state_value() -> Assets {
  from_lovelace(2_000_000)
    |> add(test_policy_id, initial_position().token_name, 1)
}

fn state_input(datum: PositionDatum, index: Int) -> Input {
  Input {
    output_reference: mock_output_reference(index),
    output: Output {
      address: state_address(),
      value: state_value(),
      datum: InlineDatum(datum),
      reference_script: None,
    },
  }
}

fn state_output(datum: PositionDatum) -> Output {
  Output {
    address: state_address(),
    value: state_value(),
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

fn payment_output(recipient: Address, amount: Int) -> Output {
  Output {
    address: recipient,
    value: from_asset(
      initial_position().payment_policy,
      initial_position().payment_asset_name,
      amount,
    ),
    datum: NoDatum,
    reference_script: None,
  }
}

fn transition_tx(
  current: PositionDatum,
  next: PositionDatum,
  payments: List<Output>,
  signers: List<VerificationKeyHash>,
  paused: Bool,
) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [state_input(current, 0)],
    outputs: [state_output(next), ..payments],
    extra_signatories: signers,
  }
    |> with_position_settings(paused, treasury())
}

fn paid_position() -> PositionDatum {
  PositionDatum {
    ..initial_position(),
    paid_installments: 1,
    paid_amount: 22_000,
    outstanding_amount: 78_000,
  }
}

fn run_position(
  current: PositionDatum,
  action: PositionAction,
  tx: Transaction,
) -> Bool {
  position.spend(
    test_settings_policy,
    test_settings_token_name,
    Some(current),
    action,
    mock_output_reference(0),
    tx,
  )
}

test pay_installment_succeeds() {
  let current = initial_position()
  let tx = transition_tx(
    current,
    paid_position(),
    [payment_output(current.developer, current.installment_amount)],
    [payment_key(current.holder)],
    False,
  )
  run_position(current, PayInstallment, tx)
}

test pay_installment_without_holder_fails() fail {
  let current = initial_position()
  run_position(
    current,
    PayInstallment,
    transition_tx(
      current,
      paid_position(),
      [payment_output(current.developer, current.installment_amount)],
      [],
      False,
    ),
  )
}

test pay_installment_while_paused_fails() fail {
  let current = initial_position()
  run_position(
    current,
    PayInstallment,
    transition_tx(
      current,
      paid_position(),
      [payment_output(current.developer, current.installment_amount)],
      [payment_key(current.holder)],
      True,
    ),
  )
}

test pay_installment_underpayment_fails() fail {
  let current = initial_position()
  run_position(
    current,
    PayInstallment,
    transition_tx(
      current,
      paid_position(),
      [payment_output(current.developer, current.installment_amount - 1)],
      [payment_key(current.holder)],
      False,
    ),
  )
}

test pay_installment_wrong_state_delta_fails() fail {
  let current = initial_position()
  let invalid_next = PositionDatum {
    ..paid_position(),
    outstanding_amount: 77_999,
  }
  run_position(
    current,
    PayInstallment,
    transition_tx(
      current,
      invalid_next,
      [payment_output(current.developer, current.installment_amount)],
      [payment_key(current.holder)],
      False,
    ),
  )
}

test pay_installment_two_state_inputs_fails() fail {
  let current = initial_position()
  let base = transition_tx(
    current,
    paid_position(),
    [payment_output(current.developer, current.installment_amount)],
    [payment_key(current.holder)],
    False,
  )
  let tx = Transaction {
    ..base,
    inputs: [state_input(current, 0), state_input(current, 1)],
  }
  run_position(current, PayInstallment, tx)
}

test transfer_succeeds() {
  let current = initial_position()
  let price = 35_000
  let fee = 350
  let next = PositionDatum { ..current, holder: buyer() }
  let tx = transition_tx(
    current,
    next,
    [
      payment_output(current.holder, price - fee),
      payment_output(treasury(), fee),
    ],
    [
      payment_key(current.holder),
      payment_key(buyer()),
      payment_key(current.developer),
    ],
    False,
  )
  run_position(
    current,
    Transfer { new_holder: buyer(), transfer_price: price },
    tx,
  )
}

test transfer_without_developer_fails() fail {
  let current = initial_position()
  let price = 35_000
  let next = PositionDatum { ..current, holder: buyer() }
  run_position(
    current,
    Transfer { new_holder: buyer(), transfer_price: price },
    transition_tx(
      current,
      next,
      [payment_output(current.holder, 34_650), payment_output(treasury(), 350)],
      [payment_key(current.holder), payment_key(buyer())],
      False,
    ),
  )
}

test transfer_wrong_fee_fails() fail {
  let current = initial_position()
  let price = 35_000
  let next = PositionDatum { ..current, holder: buyer() }
  run_position(
    current,
    Transfer { new_holder: buyer(), transfer_price: price },
    transition_tx(
      current,
      next,
      [payment_output(current.holder, 34_650), payment_output(treasury(), 349)],
      [
        payment_key(current.holder),
        payment_key(buyer()),
        payment_key(current.developer),
      ],
      False,
    ),
  )
}

test transfer_changes_debt_fails() fail {
  let current = initial_position()
  let price = 35_000
  let next = PositionDatum {
    ..current,
    holder: buyer(),
    outstanding_amount: current.outstanding_amount - 1,
  }
  run_position(
    current,
    Transfer { new_holder: buyer(), transfer_price: price },
    transition_tx(
      current,
      next,
      [payment_output(current.holder, 34_650), payment_output(treasury(), 350)],
      [
        payment_key(current.holder),
        payment_key(buyer()),
        payment_key(current.developer),
      ],
      False,
    ),
  )
}
