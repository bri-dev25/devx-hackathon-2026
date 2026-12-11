import { NavLink, Outlet } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { LOCALES } from "../i18n/messages";
import { useI18n } from "../i18n/I18nProvider";
import { DemoDock } from "./DemoDock";

export function Shell() {
  const { mode, session, demo } = useApp();
  const { t, locale, setLocale } = useI18n();
  const links = [
    { to: "/offers", label: t.nav.offers },
    { to: "/positions", label: t.nav.positions },
    { to: "/transfers", label: t.nav.transfers },
    { to: "/connect", label: t.nav.account },
  ];
  return (
    <div className="app">
      <header className="topbar">
        <div className="bar-inner">
          <NavLink to={session ? "/positions" : "/connect"} className="brand">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#2775CA" d="M3.5 20.5V9.2L12 3.5l8.5 5.7v11.3h-17z" />
              <path fill="#fff" d="M9 20.5v-6h6v6" />
              <path fill="#B5E1FF" d="M7 11h2.2v2.2H7zm3.9 0H13v2.2h-2.1zm3.9 0H17v2.2h-2.2z" />
            </svg>
            {t.brand}
          </NavLink>
          <div className="lang-switch" role="radiogroup" aria-label={t.langLabel}>
            {LOCALES.map((code) => (
              <button key={code} type="button" role="radio" aria-checked={locale === code} onClick={() => setLocale(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>
      {session ? (
        <div className="subbar">
          <div className="bar-inner">
            <nav className="side-nav" aria-label={t.nav.positions}>
              {links.map((link) => (
                <NavLink key={link.to} to={link.to}>
                  {link.label}
                </NavLink>
              ))}
            </nav>
            {mode === "demo" ? <DemoDock /> : null}
          </div>
        </div>
      ) : null}
      <main>
        <div className="canvas" key={session?.userId ?? "signed-out"}>
          {mode === "demo" ? (
            <p className="demo-banner" data-testid="demo-banner">
              {t.demo.banner}
            </p>
          ) : null}
          <Outlet />
          <footer className="legal">
            {t.legal}
            {demo ? t.legalDemo : null}
          </footer>
        </div>
      </main>
    </div>
  );
}
