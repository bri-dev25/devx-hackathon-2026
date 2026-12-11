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

  it("switches language and shows Rojas after the buyer signs in", async () => {
    await boot();
    fireEvent.click(screen.getByTestId("lang-en"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Account");
    expect(localStorage.getItem("cedo.locale")).toBe("en");

    fireEvent.click(screen.getByTestId("lang-es"));
    fireEvent.click(screen.getByTestId("actor-mock_buyer_a"));
    await screen.findByText("Sesión activa", {}, { timeout: 15000 });
    fireEvent.click(screen.getByRole("link", { name: "Cedo mi pozo" }));
    expect(await screen.findByRole("heading", { name: "Rojas 1798" }, { timeout: 15000 })).toBeTruthy();
    expect(screen.getByText("12 de 30 cuotas")).toBeTruthy();
    expect(screen.getByText("Julio 2028")).toBeTruthy();
    const listing = screen.getAllByTestId("remax-link")[0];
    expect(listing.getAttribute("href")).toContain("remax.com.ar");
    expect(listing.getAttribute("target")).toBe("_blank");
  }, 20000);
});