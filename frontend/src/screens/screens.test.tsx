import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getSharedDemoStore } from "../demo/store";
import { LOCALE_STORAGE_KEY } from "../i18n/messages";
import { Root } from "../main";

async function boot(path = "/?mode=demo") {
  window.history.pushState({}, "", path);
  render(<Root />);
  return screen.findByRole("heading", { level: 1 }, { timeout: 8000 });
}

describe("Circle screens", () => {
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

  it("switches ES, EN and PT and keeps the choice", async () => {
    await boot();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Comprá en pozo");
    expect(screen.getByTestId("login").textContent).toBe("Ingresar con firma digital");
    expect(document.querySelector("img")?.getAttribute("src")).toMatch(/^\//);

    fireEvent.click(screen.getByRole("radio", { name: "EN" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Buy off-plan");
    expect(screen.getByTestId("login").textContent).toBe("Sign in with digital signature");
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");

    fireEvent.click(screen.getByRole("radio", { name: "PT" }));
    expect(screen.getByTestId("login").textContent).toBe("Entrar com assinatura digital");

    cleanup();
    render(<Root />);
    expect((await screen.findByTestId("login")).textContent).toBe("Entrar com assinatura digital");
  });

  it("walks a demo payment quote and a transfer quote", async () => {
    await boot();
    fireEvent.click(screen.getByTestId("login"));
    fireEvent.click(screen.getByRole("button", { name: "Comprador A" }));
    await screen.findByRole("heading", { name: "Tu cuenta" }, { timeout: 15000 });

    fireEvent.click(screen.getByRole("link", { name: "Mis departamentos" }));
    expect((await screen.findByRole("heading", { name: "Palermo Residence · 4B" }, { timeout: 8000 })).textContent).toContain(
      "Palermo Residence",
    );
    expect(screen.getByText("10 de 40 cuotas")).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Ver cuotas y detalle" }));
    const pay = await screen.findByTestId("pay-installment", {}, { timeout: 8000 });
    expect(pay.textContent).toContain("Pagar cuota #11");
    fireEvent.click(pay);
    expect((await screen.findByText(/deuda pasa/)).textContent).toContain("tUSD");

    fireEvent.click(screen.getByTestId("request-transfer"));
    const buyer = await screen.findByLabelText("Identidad del nuevo comprador");
    fireEvent.change(buyer, { target: { value: "mock_buyer_b" } });
    fireEvent.click(screen.getByRole("button", { name: "Cotizar" }));
    expect((await screen.findAllByText("35.000", {}, { timeout: 8000 })).length).toBeGreaterThan(0);
    expect(screen.getByTestId("create-transfer")).toBeTruthy();
  }, 30000);
});
