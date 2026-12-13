import verifySignature from "@cardano-foundation/cardano-verify-datasignature";
import { Address, CoseSign1, CredentialType, getPublicKeyFromCoseKey } from "@meshsdk/core-cst";
import { blake2b } from "@noble/hashes/blake2.js";

import type { Cip30Verification, Cip30Verifier } from "./challenges.js";

// The package ships a callable CommonJS UMD bundle with an ESM-style default
// declaration. NodeNext represents that boundary as a module namespace.
const verifyCoseSignature = verifySignature as unknown as (
  signature: string,
  key: string,
  message?: string,
  address?: string,
) => boolean;

export class CardanoFoundationCip30Verifier implements Cip30Verifier {
  verify(input: Cip30Verification): boolean {
    try {
      const address = Address.fromBech32(input.address);
      const credential = address.getProps().paymentPart;
      const signed = CoseSign1.fromCbor(input.signature);
      const publicKey = getPublicKeyFromCoseKey(input.key);
      const keyHash = Buffer.from(blake2b(publicKey, { dkLen: 28 })).toString("hex");
      if (publicKey.length !== 32 || credential?.type !== CredentialType.KeyHash || credential.hash !== keyHash ||
          signed.getAddress().toString("hex") !== address.toBytes() ||
          signed.getPayload()?.toString("hex") !== Buffer.from(input.message, "utf8").toString("hex")) {
        return false;
      }
      return verifyCoseSignature(
        input.signature,
        input.key,
        input.message,
      );
    } catch {
      return false;
    }
  }
}
