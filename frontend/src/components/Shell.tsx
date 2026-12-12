import { Fragment } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/LanguageProvider";
import type { Locale } from "../i18n/messages";
import { DemoStrip } from "./DemoDock";
import { DemoTour } from "./DemoTour";
import { Icon } from "./icons";

const LINKS = [
  { to: "/positions", label: "nav.units" },
  { to: "/transfers", label: "nav.transfers" },
  { to: "/offers", label: "nav.offers" },
  { to: "/connect", label: "nav.account" },
] as const;

const LOCALES: Locale[] = ["es", "en", "pt"];

export function Shell() {
  const { mode, session, demo } = useApp();
  const { t, locale, setLocale } = useI18n();

  // The section tabs are for someone who has signed in. A visitor on the
  // landing gets the brand and the language switch, nothing else to parse.
  const showTabs = Boolean(session);

  return (
    <div className="app">
      <div className="chrome">
        <div className="chrome-inner">
          <header className="topbar">
            <NavLink to="/" className="brand">
              <span className="brand-mark">
                <Icon name="building" size={20} />
              </span>
              <span>{t("brand")}</span>
            </NavLink>
            <div className="lang" role="group" aria-label="ES | EN | PT">
              {LOCALES.map((code, index) => (
                <Fragment key={code}>
                  {index > 0 ? (
                    <span className="lang-sep" aria-hidden="true">
                      |
                    </span>
                  ) : null}
                  <button
                    type="button"
                    aria-pressed={locale === code}
                    data-testid={`lang-${code}`}
                    onClick={() => setLocale(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                </Fragment>
              ))}
            </div>
          </header>
          {showTabs ? (
            <nav className="tabs" aria-label={t("nav.label")}>
              {LINKS.map((link) => (
                <NavLink key={link.to} to={link.to}>
                  {t(link.label)}
                </NavLink>
              ))}
            </nav>
          ) : null}
        </div>
        {mode === "demo" ? <DemoStrip /> : null}
      </div>
      <main className="workspace">
        <div className="frame">
          {session ? <DemoTour /> : null}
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
