/** Opaque demo signatures. They are not CBOR and must never be sent to a real wallet. */
export function mockUnsigned(sessionId: string, txBodyHash: string): string {
  return `mock-unsigned.${sessionId}.${txBodyHash}`;
}

export function mockWitness(paymentKeyHash: string, txBodyHash: string): string {
  return `mock-witness.${paymentKeyHash}.${txBodyHash}`;
}

export function mockDataSignature(addressHex: string, payloadHex: string): { signature: string; key: string } {
  return {
    signature: `mock-sig.${addressHex}.${payloadHex}`,
    key: `mock-key.${addressHex}`,
  };
}
