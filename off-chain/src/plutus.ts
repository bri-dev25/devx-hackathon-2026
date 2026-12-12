import {
  type Data,
  deserializeAddress,
  mConStr0,
  mConStr1,
} from "@meshsdk/core";

export type PositionDatum = {
  version: bigint;
  /** Hex-encoded native asset name. */
  tokenName: string;
  developer: string;
  holder: string;
  /** 32-byte SHA-256 in hex. */
  agreementHash: string;
  /** Payment asset policy and name in hex. */
  paymentPolicy: string;
  paymentAssetName: string;
  totalPrice: bigint;
  downPayment: bigint;
  installmentAmount: bigint;
  installmentCount: bigint;
  paidInstallments: bigint;
  paidAmount: bigint;
  outstandingAmount: bigint;
  transferFeeBps: bigint;
};

function assertHex(value: string, field: string, bytes?: number): void {
  if (!/^(?:[0-9a-f]{2})*$/i.test(value)) {
    throw new Error(`${field} must be even-length hex`);
  }
  if (bytes !== undefined && value.length !== bytes * 2) {
    throw new Error(`${field} must be ${bytes} bytes`);
  }
}

function credentialData(keyHash: string, scriptHash: string): Data {
  if (keyHash) return mConStr0([keyHash]);
  if (scriptHash) return mConStr1([scriptHash]);
  throw new Error("Address has no payment credential");
}

/** Encode a Shelley address exactly as `cardano/address.Address`. */
export function addressData(address: string): Data {
  const decoded = deserializeAddress(address);
  const payment = credentialData(decoded.pubKeyHash, decoded.scriptHash);
  const stakeCredential = decoded.stakeCredentialHash
    ? credentialData(decoded.stakeCredentialHash, "")
    : decoded.stakeScriptCredentialHash
      ? credentialData("", decoded.stakeScriptCredentialHash)
      : null;
  const stake = stakeCredential
    ? mConStr0([mConStr0([stakeCredential])])
    : mConStr1([]);
  return mConStr0([payment, stake]);
}

export function assertValidPosition(datum: PositionDatum): void {
  assertHex(datum.tokenName, "tokenName");
  if (datum.tokenName.length === 0) throw new Error("tokenName cannot be empty");
  assertHex(datum.agreementHash, "agreementHash", 32);
  assertHex(datum.paymentPolicy, "paymentPolicy");
  assertHex(datum.paymentAssetName, "paymentAssetName");
  for (const [field, address] of [
    ["developer", datum.developer],
    ["holder", datum.holder],
  ] as const) {
    const decoded = deserializeAddress(address);
    if (!decoded.pubKeyHash) throw new Error(`${field} must be a payment-key address`);
    addressData(address);
  }
  if (datum.developer === datum.holder) {
    throw new Error("developer and holder must differ");
  }
  if (datum.version !== 1n) throw new Error("position version must be 1");
  if (datum.totalPrice <= 0n) throw new Error("totalPrice must be positive");
  if (datum.downPayment < 0n || datum.installmentAmount <= 0n) {
    throw new Error("payment amounts are invalid");
  }
  if (datum.installmentCount <= 0n) throw new Error("installmentCount must be positive");
  if (
    datum.paidInstallments < 0n ||
    datum.paidInstallments > datum.installmentCount
  ) {
    throw new Error("paidInstallments is out of range");
  }
  if (datum.transferFeeBps < 0n || datum.transferFeeBps > 10_000n) {
    throw new Error("transferFeeBps is out of range");
  }
  if (
    datum.totalPrice !==
    datum.downPayment + datum.installmentAmount * datum.installmentCount
  ) {
    throw new Error("totalPrice does not match the installment schedule");
  }
  if (
    datum.paidAmount !==
    datum.downPayment + datum.installmentAmount * datum.paidInstallments
  ) {
    throw new Error("paidAmount does not match paidInstallments");
  }
  if (datum.paidAmount + datum.outstandingAmount !== datum.totalPrice) {
    throw new Error("paidAmount and outstandingAmount do not match totalPrice");
  }
}

/** Encode the record in the exact field order declared by Aiken. */
export function positionDatumData(datum: PositionDatum): Data {
  assertValidPosition(datum);
  return mConStr0([
    datum.version,
    datum.tokenName,
    addressData(datum.developer),
    addressData(datum.holder),
    datum.agreementHash,
    datum.paymentPolicy,
    datum.paymentAssetName,
    datum.totalPrice,
    datum.downPayment,
    datum.installmentAmount,
    datum.installmentCount,
    datum.paidInstallments,
    datum.paidAmount,
    datum.outstandingAmount,
    datum.transferFeeBps,
  ]);
}

export const payInstallmentRedeemer = (): Data => mConStr0([]);

export const transferRedeemer = (
  newHolder: string,
  transferPrice: bigint,
): Data => mConStr1([addressData(newHolder), transferPrice]);
