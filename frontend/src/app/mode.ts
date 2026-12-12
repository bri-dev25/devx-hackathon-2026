import { MODE_STORAGE_KEY } from "../demo/actors";

export type AppMode = "demo" | "live";

/**
 * Which environment the tab runs in.
 *
 * Sample data is the default, so the root route opens a working dashboard
 * instead of asking a first-time visitor to install a wallet before they have
 * seen anything. The environment is stated on every screen and the real
 * Preprod environment is one control away; `?mode=live` also selects it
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
  return "demo";
}

export function openMode(mode: AppMode, path = "/"): void {
  sessionStorage.setItem(MODE_STORAGE_KEY, mode);
  const url = new URL(path, window.location.origin);
  url.searchParams.set("mode", mode);
  window.location.assign(url.pathname + url.search);
}
