import { describe, expect, it } from "vitest";

import { loadBackendConfig } from "./config.js";
import { ProtocolErrorImpl } from "./errors.js";

describe("loadBackendConfig", () => {
  it("builds a local Yaci Preprod-compatible configuration", () => {
    const config = loadBackendConfig({
      CARDANO_NETWORK: "preprod",
      INDEXER_URL: "http://localhost:8080/api/v1/",
      YACI_ADMIN_URL: "http://localhost:10000",
      PROTOCOL_DATA_DIR: "/tmp/cedo-test",
    });

    expect(config).toMatchObject({
      network: "preprod",
      port: 8787,
      dataDir: "/tmp/cedo-test",
      provider: {
        kind: "yaci",
        url: "http://localhost:8080/api/v1/",
      },
    });
  });

  it("rejects every network except Preprod", () => {
    expect(() =>
      loadBackendConfig({ CARDANO_NETWORK: "mainnet", DEMETER_API_KEY: "key" }),
    ).toThrow(/preprod/i);
  });

  it("requires a provider configuration", () => {
    expect(() => loadBackendConfig({ CARDANO_NETWORK: "preprod" })).toThrow(
      /DEMETER_API_KEY|INDEXER_URL/,
    );
  });
});

describe("ProtocolErrorImpl", () => {
  it("carries the shared structured error fields", () => {
    const error = new ProtocolErrorImpl("STALE_STATE", "Revision changed", false, {
      revision: "The position has advanced",
    });
    expect(error).toMatchObject({
      name: "ProtocolError",
      code: "STALE_STATE",
      message: "Revision changed",
      retryable: false,
      fieldErrors: { revision: "The position has advanced" },
    });
  });
});
