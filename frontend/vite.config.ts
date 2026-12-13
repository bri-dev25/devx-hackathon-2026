import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

// CARDANO_NETWORK is a public label. Provider API keys are not exposed:
// balance is read from the wallet adapter, not from Demeter.
export default defineConfig({
  envDir: "..",
  envPrefix: ["VITE_", "CARDANO_"],
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api/preprod/installments/prepare": "http://127.0.0.1:4318",
      "/api": "http://127.0.0.1:8787",
    },
    fs: { allow: [path.resolve(root, "..")] },
  },
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
