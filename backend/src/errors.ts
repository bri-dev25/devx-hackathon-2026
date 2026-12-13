import type {
  ErrorCode,
  ProtocolError,
} from "devx-hackathon-2026-sdk/types";

export class ProtocolErrorImpl extends Error implements ProtocolError {
  readonly name = "ProtocolError";

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly retryable: boolean,
    readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}
