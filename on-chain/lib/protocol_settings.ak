use cardano/address.{Address}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{Transaction}
use contracts_library/settings/utils.{get_settings_datum}

// This module only *reads* the Settings UTxO. The Settings validator itself is
// not compiled here and is not in blueprint/plutus.json: it ships precompiled in
// the `@contracts-library/meshjs` npm package, which the off-chain component
// uses to deploy and update it (from the project root):
//
//   just -f off-chain/Justfile settings-init   # launch it (pause_protocol = false)
//   just -f off-chain/Justfile pause           # set pause_protocol = true
//   just -f off-chain/Justfile unpause         # set pause_protocol = false
//
// Each position validator is bound to that deployment's settings NFT through
// its parameters.

pub type PositionParams {
  pause_protocol: Bool,
  treasury: Address,
}

/// The typed ContractsLibrary Settings validator requires `Constr(0, [_])`,
/// so all protocol parameters live behind this single `params` field.
pub type PositionSettings {
  params: PositionParams,
}

/// Read the settings from the transaction's reference input that holds the
/// settings NFT. Fails if that reference input is missing or malformed.
/// `settings_policy` and `settings_token_name` must come from validator
/// parameters, never from a datum or redeemer.
pub fn read_position(
  tx: Transaction,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) -> PositionSettings {
  let datum = get_settings_datum(tx, settings_policy, settings_token_name)
  expect settings: PositionSettings = datum.current
  settings
}
