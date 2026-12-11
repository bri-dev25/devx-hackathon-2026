import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

// The repo root .env is the cardano-init connection seam. Vite only exposes
// CARDANO_* and DEMETER_* to the browser, so MNEMONIC stays out of the bundle.
// Mesh's browser wallet imports Node's crypto; the polyfill makes that build.
export default defineConfig({
  envDir: "..",
  envPrefix: ["VITE_", "CARDANO_", "DEMETER_"],
  plugins: [react(), nodePolyfills({ include: ["crypto", "stream", "buffer", "events"] })],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  // Mesh's browser build is one large chunk. Don't fail the scaffold on that.
  build: { chunkSizeWarningLimit: 4000 },
});
