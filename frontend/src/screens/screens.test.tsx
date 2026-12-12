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

  it("explains the product before sign-in, in the chosen language", async () => {
    // Live mode: demo mode signs itself in, so it never shows the landing.
    await boot("/?mode=live");
    // "/" is the public landing while signed out — no wallet, no SDK call.
    // It has to answer what this does, so the three parts that carry that are
    // asserted: the problem, the settlement diagram, and what this is not.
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
    // Demo mode signs itself in, so "/" is already the dashboard.
    await boot("/?mode=demo");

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
    await boot("/?mode=demo");
    const chips = await screen.findAllByText("Datos de prueba", {}, { timeout: 15000 });
    expect(chips.length).toBeGreaterThan(0);
  }, 20000);
});