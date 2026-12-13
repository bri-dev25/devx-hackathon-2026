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
    expect(formatMessage(MESSAGES.en["plan.listing"], {})).toBe("View the developer's own listing ↗");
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
  const css = () => readFileSync(path.join(process.cwd(), "src/styles.css"), "utf8");

  // The palette documented in frontend/DESIGN.md. Every one of these must be a
  // token on :root, so a screen never hard-codes a colour of its own.
  it("declares the documented palette as tokens", () => {
    const root = css().slice(css().indexOf(":root {"), css().indexOf("}", css().indexOf(":root {")));
    for (const hex of [
      "#F5F7FB", // page background
      "#EAF0FF", // pale blue
      "#FFFFFF", // surface
      "#245BDC", // primary
      "#152D58", // institutional navy
      "#17243B", // ink
      "#62718A", // muted
      "#E3E9F1", // border
      "#167852", // success
      "#B4231F", // error
    ]) {
      expect(root).toContain(hex);
    }
  });

  it("uses Source Code Pro for identifiers only", () => {
    expect(css()).toContain("Source Code Pro");
    expect(css()).not.toMatch(/Georgia|Fraunces|Newsreader|Palatino|Iowan/);
  });

  it("uses flat surfaces: gradients belong to the page backdrop only", () => {
    // The backdrop layers a veil and a sky wash under the skyline image.
    // Everything a person reads on — cards, buttons, pills — stays flat.
    const backdrop = /\.app,\s*\n\s*\.layout \{[\s\S]*?\n\}/g;
    const surfaces = css().replace(backdrop, "");
    expect(surfaces).not.toMatch(/linear-gradient|radial-gradient/);
  });

  it("pins the skyline to the bottom right and keeps the text veil over it", () => {
    const sheet = css();
    expect(sheet).toContain('url("/bg-edificios.jpg") right bottom / cover no-repeat fixed');
    expect(sheet).toContain("rgba(248, 250, 252, 0.92)");
  });

  it("stays mobile-first", () => {
    expect(css()).toContain("grid-template-columns: 1fr;");
    expect(css()).toContain("grid-template-columns: 1fr 1fr;");
    expect(css()).not.toContain("280px");
  });

  it("keeps corner radii on the documented scale", () => {
    // 4 / 8 / 12 / 20 / pill, as the reference screens use them.
    const root = css().slice(css().indexOf(":root {"), css().indexOf("}", css().indexOf(":root {")));
    expect(root).toContain("--radius-xs: 4px");
    expect(root).toContain("--radius-sm: 8px");
    expect(root).toContain("--radius: 12px");
    expect(root).toContain("--radius-lg: 20px");
  });

  it("carries no photographs or decorative imagery into the app", () => {
    // The only property data the integration contract provides is the
    // developer's own reference text, so no app screen may render a stock
    // building shot. The one remaining image is the public landing's preview.
    const screens = readFileSync(path.join(process.cwd(), "src/components/ContractCard.tsx"), "utf8");
    expect(screens).not.toMatch(/<img|background-image|\/images\//);
  });
});

describe("the operating app's sheet", () => {
  const css = () => readFileSync(path.join(process.cwd(), "src/luxury/luxury.css"), "utf8");
  const html = () => readFileSync(path.join(process.cwd(), "index.html"), "utf8");

  it("declares the palette as tokens on the app root", () => {
    const sheet = css();
    const root = sheet.slice(sheet.indexOf(".lux {"), sheet.indexOf("}", sheet.indexOf(".lux {")));
    for (const hex of [
      "#0F172A", // ink
      "#78716C", // stone
      "#A8A29E", // stone, lighter
      "#FFFFFF", // ivory
      "#1D4ED8", // cobalt
      "#0F766E", // verified teal
    ]) {
      expect(root).toContain(hex);
    }
  });

  it("uses Poppins for the interface and Source Code Pro for identifiers", () => {
    expect(css()).toContain('"Poppins"');
    expect(css()).toContain('"Source Code Pro"');
    expect(html()).toContain("family=Poppins");
    expect(html()).toContain("family=Source+Code+Pro");
  });

  it("pins the skyline bottom right behind the veil", () => {
    expect(css()).toContain('--bgimg: url("/bg-edificios.jpg")');
    expect(css()).toContain("var(--bgimg) right bottom / cover no-repeat fixed");
    expect(css()).toContain("linear-gradient(105deg, rgba(248, 250, 252, 0.92)");
  });

  it("stays out of the older sheet's way", () => {
    // Every rule is scoped, so the workspace screens keep their own look.
    const selectors = css()
      .split("\n")
      .filter((line) => line.includes("{") && !line.trim().startsWith("@") && !line.trim().startsWith("/*"))
      .map((line) => line.slice(0, line.indexOf("{")).trim())
      .filter(Boolean);
    for (const selector of selectors) {
      expect(selector.startsWith(".lux")).toBe(true);
    }
  });

  it("has no progress element or bar", () => {
    expect(css()).not.toMatch(/\bprogress\b/);
  });
});

describe("product name", () => {
  it("is Andiamo everywhere a person reads it", () => {
    for (const messages of [MESSAGES.es, MESSAGES.en, MESSAGES.pt]) {
      expect(messages["brand"]).toBe("Andiamo");
    }
    const html = readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    expect(html).toContain("<title>Andiamo</title>");
    expect(html).toContain("Comprá en pozo sin quedar atrapado");
    expect(html).not.toMatch(/Cedo mi/i);
  });

  it("leaves the technical identifiers alone", () => {
    // Renaming these would sign people out and reset the sample data, and
    // they are never shown. The brand lives in the copy, not in the keys.
    const actors = readFileSync(path.join(process.cwd(), "src/demo/actors.ts"), "utf8");
    expect(actors).toContain("cedo-mi-pozo.demo.v1");
    expect(actors).toContain("cedo.auth.addressHex");
  });
});
