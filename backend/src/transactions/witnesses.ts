import { addWitnesses, signedKeyHashes } from "@meshsdk/transaction";
import { Transaction } from "@meshsdk/core-cst";

import type {
  TransactionWitnessEngine,
  WitnessMergeResult,
} from "./sessionService.js";

export class MeshTransactionWitnessEngine implements TransactionWitnessEngine {
  bodyHash(tx: string): string {
    return Transaction.fromCbor(
      tx as Parameters<typeof Transaction.fromCbor>[0],
    ).body().hash();
  }

  async merge(tx: string, witnesses: string): Promise<WitnessMergeResult> {
    const merged = await addWitnesses(tx, witnesses);
    return {
      tx: merged,
      bodyHash: this.bodyHash(merged),
      signedKeyHashes: await signedKeyHashes(merged),
    };
  }
}
