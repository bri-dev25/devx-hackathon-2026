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

  it("shows Rojas with its instalment figures after the buyer signs in", async () => {
    await boot("/connect?mode=demo");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cuenta");

    fireEvent.click(screen.getByTestId("actor-mock_buyer_a"));
    await screen.findByText("Sesión activa", {}, { timeout: 15000 });

    // The guided run tells a visitor what to do before they have to guess.
    expect(await screen.findByTestId("demo-tour", {}, { timeout: 15000 })).toBeTruthy();
    expect(screen.getByTestId("tour-go")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Cedo mi pozo" }));

    expect(await screen.findByRole("heading", { name: "Rojas 1798" }, { timeout: 15000 })).toBeTruthy();
    expect(screen.getByText("12 de 30 cuotas")).toBeTruthy();

    // Capital paid in, rounded for display from the exact SDK amount.
    expect(screen.getAllByText("75.840").length).toBeGreaterThan(0);

    const listing = screen.getAllByTestId("remax-link")[0];
    expect(listing.getAttribute("href")).toContain("remax.com.ar");
    expect(listing.getAttribute("target")).toBe("_blank");
  }, 20000);
});