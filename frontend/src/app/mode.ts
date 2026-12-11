import { MODE_STORAGE_KEY } from "../demo/actors";

export type AppMode = "demo" | "live";

/** Live Preprod is the default. Demo is explicit via `?mode=demo` and stays for the tab. */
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
