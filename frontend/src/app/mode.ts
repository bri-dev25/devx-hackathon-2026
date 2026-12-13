import { MODE_STORAGE_KEY } from "../demo/actors";

export type AppMode = "demo" | "live";

/**
 * Which environment the tab runs in.
 *
 * Cardano Preprod is the default: the app opens asking to connect a wallet, so
 * the first address and role on screen are the visitor's own and never a
 * stand-in. Sample data stays one control away, and `?mode=demo` selects it
 * directly and sticks for the tab.
 */
export function resolveMode(): AppMode {
  const query = new URLSearchParams(window.location.search).get("mode");
  if (query === "demo" || query === "live") {
    sessionStorage.setItem(MODE_STORAGE_KEY, query);
    return query;
  }
  const stored = sessionStorage.getItem(MODE_STORAGE_KEY);
  if (stored === "demo" || stored === "live") return stored;
  const fromEnv = import.meta.env.VITE_APP_MODE;
  if (fromEnv === "demo" || fromEnv === "live") return fromEnv;
  return "live";
}

export function openMode(mode: AppMode, path = "/"): void {
  sessionStorage.setItem(MODE_STORAGE_KEY, mode);
  const url = new URL(path, window.location.origin);
  url.searchParams.set("mode", mode);
  window.location.assign(url.pathname + url.search);
}

/**
 * Where the application lives.
 *
 * `/` is the landing. Changing environment has to land on the product, not
 * send someone back to the marketing page they just came from.
 */
export const APP_ROUTE = "/app";
