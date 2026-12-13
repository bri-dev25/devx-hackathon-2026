export type ProtocolState = {
  version: 1;
  challenges: Record<string, unknown>;
  authSessions: Record<string, unknown>;
  documents: Record<string, unknown>;
  offers: Record<string, unknown>;
  positions: Record<string, unknown>;
  transfers: Record<string, unknown>;
  transactionSessions: Record<string, unknown>;
};

export function emptyProtocolState(): ProtocolState {
  return {
    version: 1,
    challenges: {},
    authSessions: {},
    documents: {},
    offers: {},
    positions: {},
    transfers: {},
    transactionSessions: {},
  };
}
