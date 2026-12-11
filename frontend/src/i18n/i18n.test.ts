import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { MESSAGES, formatMessage } from "./messages";

const BANNED = /\b(wallet|blockchain|nft|utxo|cripto|crypto)\b/i;

describe("primary copy", () => {
  it("formats the installment count in each language", () => {
    expect(formatMessage(MESSAGES.es["pill.installments"], { paid: 12, total: 30 })).toBe("12 de 30 cuotas");
    expect(formatMessage(MESSAGES.en["pill.installments"], { paid: 12, total: 30 })).toBe("12 of 30 installments");
    expect(formatMessage(MESSAGES.pt["pill.installments"], { paid: 12, total: 30 })).toBe("12 de 30 parcelas");
    expect(formatMessage(MESSAGES.en["plan.listing"], {})).toBe("View real RE/MAX listing ↗");
  });

  it("keeps the home and position headlines free of crypto jargon", () => {
    for (const messages of [MESSAGES.es, MESSAGES.en, MESSAGES.pt]) {
      expect(messages["home.kicker"]).not.toMatch(BANNED);
      expect(messages["positions.title"]).not.toMatch(BANNED);
      expect(messages["cta.position"]).not.toMatch(BANNED);
      expect(messages["detail.pay"]).not.toMatch(BANNED);
      expect(messages["plan.listing"]).not.toMatch(BANNED);
    }
  });
});

describe("design tokens", () => {
  it("keeps the palette, Poppins, and a mobile-first grid", () => {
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
    expect(css).not.toMatch(/Georgia|Fraunces|Newsreader|Palatino|Iowan/);
  });
});
