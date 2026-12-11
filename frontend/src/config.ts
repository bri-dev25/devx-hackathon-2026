export type PublicConfig = {
  networkLabel: string;
  /** Blocks login when the configured network is mainnet or unrecognized. */
  blocked: string | null;
  previewNote: string | null;
};

/** Public network name only. The provider API key is not read in the browser. */
export function readPublicConfig(): PublicConfig {
  const raw = (import.meta.env.CARDANO_NETWORK ?? "preprod").trim();
  if (raw === "mainnet") {
    return {
      networkLabel: "mainnet",
      blocked: "Esta aplicación no usa la red principal. Dejá CARDANO_NETWORK=preprod.",
      previewNote: null,
    };
  }
  if (raw === "preview") {
    return {
      networkLabel: "preview",
      blocked: null,
      previewNote: "La configuración local dice preview. El producto apunta a Preprod; un identificador de red 0 no alcanza para distinguirlo.",
    };
  }
  if (raw !== "preprod") {
    return {
      networkLabel: "preprod",
      blocked: `CARDANO_NETWORK debe ser preprod (ahora es "${raw}").`,
      previewNote: null,
    };
  }
  return { networkLabel: "preprod", blocked: null, previewNote: null };
}
