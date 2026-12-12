import { useState, type ReactNode } from "react";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/LanguageProvider";
import type { MessageKey } from "../i18n/messages";
import { ADA_DISPLAY, formatAmount, formatAmountDisplay, isRounded, ratioPercent } from "../lib/money";
import { normalizeError } from "../lib/errors";
import { partyName } from "../lib/people";
import type { Tone } from "../lib/status";
import { Icon } from "./icons";

export function Page({
  title,
  eyebrow,
  back,
  lede,
  actions,
  children,
}: {
  title: string;
  eyebrow?: string;
  /** Rendered above the title, where a person looks for the way out. */
  back?: ReactNode;
  lede?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="page">
      {back}
      <header className="page-head">
        <div>
          {eyebrow ? <p className="page-eyebrow">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {lede ? <p className="lede">{lede}</p> : null}
        </div>
        {actions ? <div className="page-actions">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}

export function Card({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card">
      {title ? (
        <header className="card-head">
          <h2>{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/**
 * A section that is reference material: open it when you want it, so it does
 * not compete with the figures and the action above.
 */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>
        <span>{title}</span>
        <Icon name="chevron" size={18} />
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

export function Badge({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className="badge" data-tone={tone}>
      {label}
    </span>
  );
}

/**
 * Money shown to a person: grouped for the active locale and capped at two
 * decimals. `exact` opts out for figures that must match the SDK digit for
 * digit (a quote the user is about to sign). The title always carries the exact
 * value, so rounding never hides what is really owed.
 */
export function Money({
  amount,
  asset,
  exact = false,
}: {
  amount: Amount;
  asset: Pick<Asset, "symbol" | "decimals">;
  exact?: boolean;
}) {
  const { locale } = useI18n();
  const shown = exact
    ? formatAmount(amount, asset.decimals)
    : formatAmountDisplay(amount, asset.decimals, locale);
  const truncated = !exact && isRounded(amount, asset.decimals);
  return (
    <span className="money" title={truncated ? `${formatAmount(amount, asset.decimals)} ${asset.symbol}` : undefined}>
      <span className="money-value">{shown}</span>{" "}
      <span className="money-symbol">{asset.symbol}</span>
    </span>
  );
}

export function Ada({ lovelace }: { lovelace: Amount }) {
  return <Money amount={lovelace} asset={ADA_DISPLAY} />;
}

/**
 * The other side of an operation, named the way the mode allows: a person in
 * demo mode, a shortened payment address in live mode. Never a raw actor id —
 * "mock_buyer_a" on screen reads like a defect and tells a visitor nothing.
 */
export function PersonName({ address }: { address: string }) {
  const { t } = useI18n();
  const party = partyName(address);
  if (party.kind === "person") {
    return (
      <span className="person" title={t("person.demo")}>
        {party.text}
      </span>
    );
  }
  return (
    <code className="mono" title={party.full}>
      {party.text}
    </code>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <dl className="rows">{children}</dl>;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function AddressValue({ value }: { value: string }) {
  return <code className="mono">{value}</code>;
}

export function Fingerprint({ value }: { value: string }) {
  return (
    <code className="fingerprint" title={value}>
      {value}
    </code>
  );
}

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <p className="loading" role="status">
      {label ?? t("loading")}
    </p>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  const { t } = useI18n();
  if (!error) return null;
  const info = normalizeError(error);
  const title = info.code ? t(`error.${info.code}` as MessageKey) : t("error.genericTitle");
  return (
    <div className="banner bad" role="alert">
      <strong>{title}</strong>
      <p>{info.message}</p>
      {info.code ? <p className="code">{info.code}</p> : null}
      {info.fieldErrors ? (
        <ul>
          {Object.entries(info.fieldErrors).map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function Banner({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  return (
    <div className={`banner ${tone}`} role="status">
      <strong>{title}</strong>
      {children ? <div>{children}</div> : null}
    </div>
  );
}

/** An open notice with an icon, divided by hairlines rather than boxed in. */
export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="notice" role="note">
      <span className="notice-icon">
        <Icon name="shield" size={22} />
      </span>
      <div>
        <p className="notice-title">{title}</p>
        {children ? <p className="notice-body">{children}</p> : null}
      </div>
    </div>
  );
}

export function Progress({ paid, total, tone = "good" }: { paid: Amount; total: Amount; tone?: "good" | "warn" }) {
  const { t } = useI18n();
  const value = Math.max(0, Math.min(100, ratioPercent(paid, total)));
  return (
    <div
      className={`progress tone-${tone}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-label={t("progress.aria")}
    >
      <span style={{ width: `${value}%` }} />
    </div>
  );
}

/**
 * A private link, always with the reason it exists.
 *
 * The brief is explicit: never show a link without saying what it does. So the
 * component takes the explanation and the next step, and the copy button
 * confirms visibly — a silent clipboard write leaves the person wondering
 * whether anything happened.
 */
export function CopyLink({ url, body, next }: { url: string; body?: string; next?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const href = absoluteUrl(url);
  return (
    <div className="share">
      {body ? <p className="share-body">{body}</p> : null}
      <div className="copy">
        <code>{href}</code>
        <button
          type="button"
          className={copied ? "button good" : "button primary"}
          data-testid="copy-link"
          onClick={() => {
            // The clipboard API is refused outright in some browsers and in
            // any non-secure context. Saying nothing made the button look
            // broken, so a refusal says to copy the text by hand instead.
            setFailed(false);
            void (navigator.clipboard?.writeText(href) ?? Promise.reject(new Error("no clipboard"))).then(
              () => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              },
              () => setFailed(true),
            );
          }}
        >
          <Icon name={copied ? "check" : "copy"} size={18} />
          {copied ? t("share.copied") : t("share.copy")}
        </button>
      </div>
      {copied ? (
        <p className="share-feedback" role="status">
          {t("share.copied")}
        </p>
      ) : null}
      {failed ? (
        <p className="form-error" role="status">
          {t("share.copyFailed")}
        </p>
      ) : null}
      {next ? <p className="share-next">{next}</p> : null}
      <p className="share-note">{t("share.restricted")}</p>
    </div>
  );
}

export function absoluteUrl(url: string): string {
  if (/^https?:\/\//.test(url)) return url;
  return new URL(url, window.location.origin).href;
}

export function shareTarget(url: string): string {
  if (url.startsWith("/")) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

/**
 * Green tick used next to a reference listing. It marks that the listing was
 * checked against its public source — never that a position is settled on
 * chain, and never a legal or notarial warranty.
 */
export function VerifiedMark({ label }: { label: string }) {
  return (
    <span className="verified" title={label}>
      <Icon name="check" size={14} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Collapsible question. Native <details> keeps it keyboard accessible for free. */
export function Faq({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="faq">
      <summary>
        <span>{question}</span>
        <Icon name="chevron" size={18} />
      </summary>
      <p>{answer}</p>
    </details>
  );
}

/**
 * The one action a screen exists for, pinned to the bottom of the viewport so
 * it is reachable with a thumb and never scrolls out of sight.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="action-bar">
      <div className="action-bar-inner">{children}</div>
    </div>
  );
}
