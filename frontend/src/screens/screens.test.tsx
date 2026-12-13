import { readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getSharedDemoStore } from "../demo/store";
import { Root } from "../main";

async function boot(path = "/?mode=demo") {
  window.history.pushState({}, "", path);
  render(<Root />);
  return screen.findByRole("heading", { level: 1 }, { timeout: 8000 });
}

describe("demo screens", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    const store = getSharedDemoStore();
    await store.ready;
    await store.reset();
  });

  afterEach(() => {
    cleanup();
  });

  it("opens asking for the visitor's own wallet, with no stand-in address", async () => {
    // Cardano Preprod is the default, so nothing is signed in and no address
    // is shown until Lace supplies one.
    await boot("/app");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Conectá tu wallet");
    expect(screen.queryByTestId("repo-link")).toBeNull();
    expect(screen.getByText("Cardano Preprod")).toBeTruthy();
    expect(document.querySelector(".lux .wpill")).toBeNull();
    expect(document.body.textContent).not.toMatch(/1111111111|mock_/);
  }, 20000);



  it("sends every environment switch into the app, never to the landing", () => {
    // "/" is the landing now. While these targeted it, "continue with the
    // example" dropped the visitor back on the marketing page.
    const context = readFileSync(path.join(process.cwd(), "src/app/AppContext.tsx"), "utf8");
    const mode = readFileSync(path.join(process.cwd(), "src/app/mode.ts"), "utf8");
    expect(mode).toContain('export const APP_ROUTE = "/app"');
    expect(context).toContain('enterDemo: () => openMode("demo", APP_ROUTE)');
    expect(context).toContain('exitDemo: () => openMode("live", APP_ROUTE)');
    expect(context).not.toContain(String.raw`openMode("demo", "/")`);
  });

  it("serves the Andiamo landing at the root", async () => {
    await boot("/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Comprá en pozo sin quedar");
    // Every way in points at the product, and the building ships with it.
    const enters = Array.from(document.querySelectorAll<HTMLAnchorElement>('.andiamo a[href="/app"]'));
    expect(enters.length).toBeGreaterThanOrEqual(3);
    expect(document.querySelector(".andiamo")).toBeTruthy();
    // No manual background picker survived the port.
    expect(document.querySelector("#bgpick")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Cargar fondo local/);
  }, 20000);

  it("translates the whole landing with its switcher", async () => {
    await boot("/");
    const en = Array.from(document.querySelectorAll<HTMLButtonElement>(".andiamo .a-lang button")).find(
      (b) => b.textContent === "EN",
    );
    fireEvent.click(en!);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Buy off-plan without getting");
    expect(screen.getAllByText("Enter the app").length).toBeGreaterThan(0);
    expect(localStorage.getItem("cedo.locale")).toBe("en");
  }, 20000);

  it("serves the operating app at /app as well as at the root", async () => {
    await boot("/app?mode=demo");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Tu posición contractual");
  }, 20000);

  it("calls the product Andiamo", async () => {
    await boot("/app?mode=demo");
    // The brand is the Andiamo lockup, so it is an image with the name on it.
    expect(screen.getAllByAltText("Andiamo").length).toBeGreaterThan(0);
    expect(document.querySelector('img[src="/andiamo-logo.png"]')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Cedo mi/i);
  }, 20000);

  it("opens the operating app, not a marketing page", async () => {
    await boot("/app?mode=demo");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Tu posición contractual");
    expect(screen.queryByTestId("repo-link")).toBeNull();
    // The instrument, its seal and the legal wording the product must use.
    expect(screen.getByText("Instrumento de Posición Contractual")).toBeTruthy();
    expect(screen.getByText("Verificado on-chain")).toBeTruthy();
    expect(
      screen.getByText("Posición contractual digital respaldada por documentación legal."),
    ).toBeTruthy();
    expect(
      screen.getByText("Gestioná cuotas y cesiones de tu unidad con liquidación atómica en Cardano."),
    ).toBeTruthy();
    // Both operations are offered, and the network is named once.
    expect(screen.getByRole("button", { name: "Pagar cuota" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cesión DvP" })).toBeTruthy();
    expect(screen.getByText("Cardano Preprod")).toBeTruthy();
  }, 20000);

  it("names the role from the connected address, not from a picker", async () => {
    await boot("/app?mode=demo");
    // The position its account issued says so: the pill reads the role off
    // the address, nothing is chosen.
    expect(await screen.findByText("Desarrolladora", {}, { timeout: 15000 })).toBeTruthy();
    // A contract written in dollars reads in dollars. The ledger's test
    // marker on the token is not part of the currency.
    expect(screen.getAllByText(/USD/).length).toBeGreaterThan(0);
    expect(document.querySelector(".lux")?.textContent).not.toMatch(/tUSD|tADA/);
  }, 20000);

  it("fixes the instalment amount from the schedule", async () => {
    await boot("/app?mode=demo");
    const amount = document.querySelector<HTMLInputElement>(".lux .fld input.num");
    expect(amount).toBeTruthy();
    // The protocol pays the next instalment of the contract. The field shows
    // that figure and does not invite a different one.
    expect(amount?.readOnly).toBe(true);
    expect(amount?.value).toMatch(/^USD /);
  }, 20000);

  it("carries a private link through sign-in", async () => {
    // Live mode has no session until a wallet signs in, so a gated invitation
    // must come back after authentication instead of dropping to "/".
    await boot("/transfers/abc-123?mode=live");
    expect(window.location.pathname).toBe("/connect");
    expect(decodeURIComponent(window.location.search)).toContain("next=/transfers/abc-123");
  }, 20000);

  it("keeps the commercial page available for a later stage", async () => {
    await boot("/landing?mode=live");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("inmoviliza tu plata");
    expect(screen.getByRole("heading", { name: "El problema" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "La cesión, en un solo movimiento" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Qué no es" })).toBeTruthy();
    expect(screen.getByText("El nuevo comprador paga")).toBeTruthy();
    expect(screen.getByTestId("repo-link")).toBeTruthy();

    fireEvent.click(screen.getByTestId("lang-en"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("locks up your money");
    expect(screen.getByRole("heading", { name: "What it is not" })).toBeTruthy();
    expect(localStorage.getItem("cedo.locale")).toBe("en");
  }, 20000);

  it("opens the holder's dashboard with the figures the SDK reported", async () => {
    // The earlier workspace keeps issuing and activation; "/" is the app.
    await boot("/inicio?mode=demo");

    // The identity switcher is the only way roles change: there is no global
    // role selector, and the menu is derived from the contracts themselves.
    const picker = await screen.findByTestId<HTMLSelectElement>("actor-select", {}, { timeout: 15000 });
    fireEvent.change(picker, { target: { value: "mock_buyer_a" } });

    expect(
      await screen.findByRole("heading", { name: "Hola, María González." }, { timeout: 15000 }),
    ).toBeTruthy();

    // Capital paid in across the account's contracts, rounded for display from
    // the exact SDK amounts. Rojas alone is 75.840.
    expect(screen.getByText(/Tu capital aportado/)).toBeTruthy();
    expect(await screen.findByText("Mis contratos", { selector: "h2" }, { timeout: 15000 })).toBeTruthy();
    expect(screen.getAllByText(/de 30 cuotas pagadas/).length).toBeGreaterThan(0);

    // The sections a holder needs, named for what they do.
    expect(screen.getByRole("link", { name: /Pagos/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Cesiones/ })).toBeTruthy();

    // No stock photography anywhere in the operating app, and no invented
    // listing link: the reference the developer wrote is all there is.
    expect(document.querySelectorAll(".canvas img").length).toBe(0);
    expect(screen.queryByTestId("origin-link")).toBeNull();
  }, 30000);

  it("marks the environment on every screen", async () => {
    await boot("/inicio?mode=demo");
    const chips = await screen.findAllByText("Datos de prueba", {}, { timeout: 15000 });
    expect(chips.length).toBeGreaterThan(0);
  }, 20000);
});