import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { en, es, fill, pt, readStoredLocale } from "./messages";

const BANNED = /\b(wallet|blockchain|nft|utxo|cripto|crypto)\b/i;

describe("locale storage", () => {
  it("defaults to Rioplatense Spanish", () => {
    expect(readStoredLocale(null)).toBe("es");
    expect(readStoredLocale({ getItem: () => "nope" })).toBe("es");
    expect(readStoredLocale({ getItem: () => "pt" })).toBe("pt");
    expect(readStoredLocale({ getItem: () => "en" })).toBe("en");
  });
});

describe("primary copy", () => {
  it("uses the agreed sign-in and receipt phrases", () => {
    expect(es.home.signIn).toBe("Ingresar con firma digital");
    expect(en.home.signIn).toBe("Sign in with digital signature");
    expect(pt.home.signIn).toBe("Entrar com assinatura digital");
    expect(es.detail.receiptTitle).toBe("Comprobante inmutable");
    expect(en.detail.receiptTitle).toBe("Verified receipt");
    expect(pt.detail.receiptTitle).toBe("Comprovante imutável");
  });

  it("keeps headlines and primary actions free of crypto jargon", () => {
    for (const messages of [es, en, pt]) {
      expect(messages.home.headline).not.toMatch(BANNED);
      expect(messages.home.signIn).not.toMatch(BANNED);
      expect(messages.detail.pay).not.toMatch(BANNED);
      expect(messages.transfer.close).not.toMatch(BANNED);
      expect(messages.home.faqs).toHaveLength(3);
      expect(messages.home.steps).toHaveLength(3);
    }
  });

  it("fills placeholders", () => {
    expect(fill(es.specs.installments, { paid: 10, total: 40 })).toBe("10 de 40 cuotas");
    expect(fill(en.detail.pay, { n: 11, amount: "2,000 tUSD" })).toBe("Pay installment #11 (2,000 tUSD)");
  });
});

describe("design tokens", () => {
  it("keeps the Circle palette and a mobile-first grid", () => {
    const css = readFileSync(path.join(process.cwd(), "src/styles.css"), "utf8");
    expect(css).toContain("#EDF1FC");
    expect(css).toContain("#2775CA");
    expect(css).toContain("#1D5FA8");
    expect(css).toContain("#0E9F6E");
    expect(css).toContain("#E6FBF1");
    expect(css).toContain("#D6E0F5");
    expect(css).toContain("Poppins");
    expect(css).toContain("Source Code Pro");
    expect(css).toContain("100ms ease-out");
    expect(css).toContain("border-radius: 16px");
    expect(css).toContain("border-radius: 9999px");
    expect(css).not.toContain("280px");
    expect(css).toContain("grid-template-columns: 1fr;");
    expect(css).toContain("grid-template-columns: 1fr 1fr;");
  });
});
