import type { ReactNode } from "react";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST } from "../demo/actors";
import { useI18n } from "../i18n/LanguageProvider";
import { Icon, type IconName } from "./icons";

/** A figure with its caption and one line of context. Three to a row. */
export function Tile({
  icon,
  tone,
  label,
  value,
  foot,
}: {
  icon: IconName;
  tone?: "good" | "warn";
  label: string;
  value: ReactNode;
  foot?: string;
}) {
  return (
    <section className="tile">
      <span className="iconbox" data-tone={tone}>
        <Icon name={icon} size={20} />
      </span>
      <p className="tile-label">{label}</p>
      <p className="tile-value">{value}</p>
      {foot ? <p className="tile-foot">{foot}</p> : null}
    </section>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <div className="tiles">{children}</div>;
}

/** The one money block per screen, on the deep institutional surface. */
export function SummaryHero({
  label,
  amount,
  foot,
  side,
}: {
  label: string;
  amount: ReactNode;
  foot?: string;
  side?: ReactNode;
}) {
  return (
    <section className="summary-hero">
      <div>
        <p className="hero-label">{label}</p>
        <p className="hero-amount">{amount}</p>
        {foot ? <p className="hero-foot">{foot}</p> : null}
      </div>
      {side ? <div className="hero-side">{side}</div> : null}
    </section>
  );
}

export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function Lines({ children }: { children: ReactNode }) {
  return <div className="lines">{children}</div>;
}

/** One actionable item: icon, what it is, what it is worth, what to do. */
export function Line({
  icon,
  tone,
  title,
  body,
  children,
}: {
  icon?: IconName;
  tone?: "good" | "warn";
  title: ReactNode;
  body?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="line">
      {icon ? (
        <span className="iconbox" data-tone={tone}>
          <Icon name={icon} size={19} />
        </span>
      ) : null}
      <div className="line-main">
        <h3>{title}</h3>
        {body ? <p>{body}</p> : null}
      </div>
      {children ? <div className="line-side">{children}</div> : null}
    </div>
  );
}

/**
 * The developer's own published page for the unit, when they supplied one.
 *
 * Deliberately a plain outbound link with its own label: a private invitation
 * to accept an offer or take over a contract is a different thing and never
 * shares this treatment.
 */
export function OriginalListing({ url }: { url: string | null }) {
  const { t } = useI18n();
  if (!url) return <span className="origin-missing">{t("property.noOrigin")}</span>;
  return (
    <a className="origin-link" href={url} target="_blank" rel="noreferrer noopener" data-testid="origin-link">
      <Icon name="external" size={15} />
      {t("property.origin")}
    </a>
  );
}

export type StepState = "done" | "current" | "waiting" | "stopped";

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="steps">{children}</ol>;
}

export function Step({
  index,
  state,
  title,
  body,
}: {
  index: number;
  state: StepState;
  title: string;
  body?: string;
}) {
  return (
    <li className="step" data-state={state}>
      <span className="step-mark" aria-hidden="true">
        {state === "done" ? <Icon name="check" size={15} /> : index}
      </span>
      <div className="step-text">
        <strong>{title}</strong>
        {body ? <p>{body}</p> : null}
      </div>
    </li>
  );
}

export function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="callout">
      <p>{children}</p>
    </div>
  );
}

/**
 * Autocomplete for the demo identities' addresses.
 *
 * In sample data an address is a literal id a visitor has no way to guess, so
 * the field offers the three demo people by name. A native <datalist> keeps it
 * a plain text field — the address still goes to the SDK exactly as typed, and
 * in the real environment nothing is suggested at all.
 */
export function DemoWallets() {
  const { mode } = useApp();
  if (mode !== "demo") return null;
  return (
    <datalist id="demo-wallets">
      {DEMO_ACTOR_LIST.map((actor) => (
        <option key={actor.id} value={actor.address}>
          {actor.label}
        </option>
      ))}
    </datalist>
  );
}
