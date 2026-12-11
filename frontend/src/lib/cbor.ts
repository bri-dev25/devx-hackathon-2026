import type { Amount } from "../../../sdk/types";

type Cbor =
  | { type: "uint"; value: bigint }
  | { type: "nint"; value: bigint }
  | { type: "bytes"; value: Uint8Array }
  | { type: "array"; value: Cbor[] }
  | { type: "map"; value: Array<[Cbor, Cbor]> }
  | { type: "tag"; tag: bigint; value: Cbor };

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.trim().toLowerCase().replace(/^0x/, "");
  if (normalized.length === 0 || normalized.length % 2 !== 0 || /[^0-9a-f]/.test(normalized)) {
    throw new Error("CBOR hexadecimal inválido");
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readArgument(data: Uint8Array, offset: number, info: number): { value: bigint; offset: number } {
  if (info < 24) return { value: BigInt(info), offset };
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (info === 24) return { value: BigInt(view.getUint8(offset)), offset: offset + 1 };
  if (info === 25) return { value: BigInt(view.getUint16(offset)), offset: offset + 2 };
  if (info === 26) return { value: BigInt(view.getUint32(offset)), offset: offset + 4 };
  if (info === 27) {
    const high = BigInt(view.getUint32(offset));
    const low = BigInt(view.getUint32(offset + 4));
    return { value: (high << 32n) | low, offset: offset + 8 };
  }
  throw new Error("Longitud CBOR no soportada");
}

function readValue(data: Uint8Array, offset: number): { value: Cbor; offset: number } {
  if (offset >= data.length) throw new Error("CBOR incompleto");
  const initial = data[offset];
  const major = initial >> 5;
  const info = initial & 0x1f;
  const start = offset + 1;
  if (info === 31) throw new Error("CBOR indefinido no soportado");

  if (major === 0 || major === 1) {
    const argument = readArgument(data, start, info);
    return {
      value: major === 0 ? { type: "uint", value: argument.value } : { type: "nint", value: argument.value },
      offset: argument.offset,
    };
  }
  if (major === 2) {
    const argument = readArgument(data, start, info);
    const length = Number(argument.value);
    const end = argument.offset + length;
    if (end > data.length) throw new Error("Bytes CBOR incompletos");
    return { value: { type: "bytes", value: data.slice(argument.offset, end) }, offset: end };
  }
  if (major === 4) {
    const argument = readArgument(data, start, info);
    const items: Cbor[] = [];
    let cursor = argument.offset;
    for (let index = 0; index < argument.value; index += 1) {
      const item = readValue(data, cursor);
      items.push(item.value);
      cursor = item.offset;
    }
    return { value: { type: "array", value: items }, offset: cursor };
  }
  if (major === 5) {
    const argument = readArgument(data, start, info);
    const pairs: Array<[Cbor, Cbor]> = [];
    let cursor = argument.offset;
    for (let index = 0; index < argument.value; index += 1) {
      const key = readValue(data, cursor);
      const value = readValue(data, key.offset);
      pairs.push([key.value, value.value]);
      cursor = value.offset;
    }
    return { value: { type: "map", value: pairs }, offset: cursor };
  }
  if (major === 6) {
    const argument = readArgument(data, start, info);
    const inner = readValue(data, argument.offset);
    return { value: { type: "tag", tag: argument.value, value: inner.value }, offset: inner.offset };
  }
  throw new Error("Tipo CBOR no soportado en el saldo");
}

function unwrap(value: Cbor): Cbor {
  let current = value;
  while (current.type === "tag") current = current.value;
  return current;
}

function asAmount(value: Cbor, label: string): Amount {
  const raw = unwrap(value);
  if (raw.type !== "uint") throw new Error(`${label} no es un entero positivo`);
  return raw.value.toString();
}

export type ParsedValue = {
  lovelace: Amount;
  assets: { assetId: string; amount: Amount }[];
};

/** CIP-30 getBalance: Cardano `value` as definite CBOR (coin or [coin, multiasset]). */
export function parseCardanoValue(hex: string): ParsedValue {
  const bytes = hexToBytes(hex);
  const result = readValue(bytes, 0);
  if (result.offset !== bytes.length) throw new Error("El saldo CBOR tiene bytes de más");
  const value = unwrap(result.value);

  if (value.type === "uint") {
    return { lovelace: value.value.toString(), assets: [] };
  }
  if (value.type !== "array" || value.value.length !== 2) {
    throw new Error("El saldo de la billetera no tiene el formato esperado");
  }
  const lovelace = asAmount(value.value[0], "ADA");
  const policies = unwrap(value.value[1]);
  if (policies.type !== "map") throw new Error("El mapa de activos es inválido");
  const assets: { assetId: string; amount: Amount }[] = [];
  for (const [policyKey, policyValue] of policies.value) {
    const policy = unwrap(policyKey);
    const names = unwrap(policyValue);
    if (policy.type !== "bytes" || names.type !== "map") throw new Error("Activo inválido en el saldo");
    for (const [nameKey, amountValue] of names.value) {
      const name = unwrap(nameKey);
      if (name.type !== "bytes") throw new Error("Nombre de activo inválido");
      assets.push({
        assetId: `${bytesToHex(policy.value)}${bytesToHex(name.value)}`,
        amount: asAmount(amountValue, "Cantidad"),
      });
    }
  }
  return { lovelace, assets };
}
