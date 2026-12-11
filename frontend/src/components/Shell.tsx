import { NavLink, Outlet } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/LanguageProvider";
import type { Locale } from "../i18n/messages";
import { DemoStrip } from "./DemoDock";

const LINKS = [
  { to: "/offers", label: "nav.offers" },
  { to: "/positions", label: "nav.units" },
  { to: "/transfers", label: "nav.transfers" },
] as const;

const LOCALES: Locale[] = ["es", "en", "pt"];

export function Shell() {
  const { mode, session, demo } = useApp();
  const { t, locale, setLocale } = useI18n();
  return (
    <div className="app">
      <div className="chrome">
        <div className="chrome-inner">
          <header className="topbar">
          <NavLink to={session ? "/" : "/connect"} className="brand">
            <LogoMark />
            <span>{t("brand")}</span>
          </NavLink>
          <div className="lang" role="group" aria-label="ES | EN | PT">
            {LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={locale === code}
                data-testid={`lang-${code}`}
                onClick={() => setLocale(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          </header>
          <nav className="tabs" aria-label={t("nav.label")}>
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to}>
                {t(link.label)}
              </NavLink>
            ))}
            <NavLink to="/connect">{t("nav.account")}</NavLink>
          </nav>
        </div>
        {mode === "demo" ? <DemoStrip /> : null}
      </div>
      <main className="workspace">
        <div className="frame">
          <div className="canvas" key={session?.userId ?? "signed-out"}>
            <Outlet />
          </div>
          <footer className="legal">
            {t("legal")}
            {demo ? t("legal.demo") : null}
          </footer>
        </div>
      </main>
    </div>
  );
}

function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#2775CA" />
      <path d="M6 17.5V9.2L12 6.2l6 3V17.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.2 17.5v-4.2h5.6v4.2" fill="none" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}
