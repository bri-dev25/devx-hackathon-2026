import verifySignature from "@cardano-foundation/cardano-verify-datasignature";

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
      return verifyCoseSignature(
        input.signature,
        input.key,
        input.message,
        input.address,
      );
    } catch {
      return false;
    }
  }
}
