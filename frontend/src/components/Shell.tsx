import { Fragment } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { useWorkspace, type Capabilities } from "../app/WorkspaceContext";
import { useI18n } from "../i18n/LanguageProvider";
import type { Locale, MessageKey } from "../i18n/messages";
import { initials } from "../lib/property";
import { partyName } from "../lib/people";
import { DemoStrip } from "./DemoDock";
import { Icon, type IconName } from "./icons";

const LOCALES: Locale[] = ["es", "en", "pt"];

type Section = {
  to: string;
  label: MessageKey;
  icon: IconName;
  /** Count of things waiting on this account in that section. */
  pending?: number;
};

export function Shell() {
  const { session } = useApp();
  return session ? <Workspace /> : <Public />;
}

/** Signed out: the brand, the language switch and whatever the route renders. */
function Public() {
  const { t } = useI18n();
  return (
    <div className="app">
      <div className="chrome">
        <div className="chrome-inner">
          <header className="topbar">
            <NavLink to="/app" className="brand">
              <span className="brand-mark">
                <Icon name="building" size={20} />
              </span>
              <span>{t("brand")}</span>
            </NavLink>
            <LanguageSwitch />
          </header>
        </div>
      </div>
      <main className="workspace">
        <div className="frame">
          <div className="canvas">
            <Outlet />
          </div>
          <footer className="legal">{t("legal")}</footer>
        </div>
      </main>
    </div>
  );
}

/** Signed in: the side menu on desktop, a scrolling rail on a phone. */
function Workspace() {
  const { mode, session, demo } = useApp();
  const { capabilities } = useWorkspace();
  const { t } = useI18n();
  const location = useLocation();

  const sections = buildSections(capabilities);
  const active = sections.find((section) =>
    section.to === "/" ? location.pathname === "/" : location.pathname.startsWith(section.to),
  );
  const who = session ? partyName(session.address) : null;

  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink to="/app" className="brand">
          <span className="brand-mark">
            <Icon name="building" size={20} />
          </span>
          <span>{t("brand")}</span>
        </NavLink>
        <p className="navlabel">{t("nav.workspace")}</p>
        <nav className="menu" aria-label={t("nav.label")}>
          {sections.map((section) => (
            <NavLink
              key={section.to}
              to={section.to}
              end={section.to === "/"}
              className={({ isActive }) => (isActive ? "is-active" : undefined)}
            >
              <Icon name={section.icon} size={19} />
              <span>{t(section.label)}</span>
              {section.pending ? (
                <span className="badge" data-tone="warn">
                  {section.pending}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>
        <div className="sidefoot">
          <span className="env-chip" data-env={mode}>
            {mode === "demo" ? t("env.demo") : t("env.preprod")}
          </span>
          <p>{mode === "demo" ? t("env.demoBody") : t("env.preprodBody")}</p>
        </div>
      </aside>

      <div className="main">
        <div className="main-inner">
          <header className="appbar">
            <div className="appbar-left">
              <span className="crumb">
                {t("nav.workspace")} / {t(active?.label ?? "nav.detail")}
              </span>
            </div>
            <div className="appbar-right">
              <span className="env-chip" data-env={mode} title={mode === "demo" ? t("env.demoBody") : t("env.preprodBody")}>
                {mode === "demo" ? t("env.demo") : t("env.preprod")}
              </span>
              <LanguageSwitch />
              {who ? (
                <span className="avatar" title={who.full} aria-hidden="true">
                  {initials(who.text)}
                </span>
              ) : null}
            </div>
          </header>

          {demo ? <DemoStrip /> : null}

          <div className="canvas">
            <Outlet />
          </div>

          <footer className="legal">
            {t("legal")}
            {demo ? t("legal.demo") : null}
          </footer>
        </div>
      </div>
    </div>
  );
}

function LanguageSwitch() {
  const { locale, setLocale } = useI18n();
  return (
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
  );
}

/**
 * The menu, named for what this account actually does.
 *
 * A holder sees "my contracts" and "payments"; a developer on the same screens
 * sees "contracts" and "collections". Both come from the contracts the account
 * is part of — there is no global role to read, and nothing is hidden that the
 * SDK would allow.
 */
export function buildSections(capabilities: Capabilities): Section[] {
  const { holdsPositions, issuesOffers, receivesOffers, collects } = capabilities;
  const sections: Section[] = [{ to: "/", label: "nav.home", icon: "home" }];

  if (holdsPositions || collects) {
    sections.push({
      to: "/positions",
      label: holdsPositions ? "nav.myContracts" : "nav.contracts",
      icon: "building",
    });
    sections.push({
      to: "/payments",
      label: holdsPositions ? "nav.payments" : "nav.collections",
      icon: "pay",
      pending: holdsPositions ? capabilities.duePayments : 0,
    });
  }

  sections.push({
    to: "/transfers",
    label: "nav.transfers",
    icon: "swap",
    pending: capabilities.pendingTransfers,
  });

  sections.push({
    to: "/offers",
    label: receivesOffers && !issuesOffers ? "nav.invitations" : "nav.offers",
    icon: "document",
    pending: capabilities.pendingInvitations,
  });

  sections.push({ to: "/account", label: "nav.account", icon: "user" });
  return sections;
}

