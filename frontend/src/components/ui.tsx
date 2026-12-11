import { useEffect, useState, type ReactNode } from "react";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/I18nProvider";
import { ADA_DISPLAY, formatAmountForLocale, ratioPercent } from "../lib/money";
import { normalizeError } from "../lib/errors";
import type { Tone } from "../lib/status";

export function Page({
  eyebrow,
  title,
  lede,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="page">
      <header className="page-head">
        <div>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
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
    <section className="section">
      {title ? (
        <header className="section-head">
          <h2>{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Badge({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className="badge" data-tone={tone}>
      {label}
    </span>
  );
}

export function formatMoney(amount: Amount, asset: Pick<Asset, "symbol" | "decimals">, locale: "es" | "en" | "pt"): string {
  return `${formatAmountForLocale(amount, asset.decimals, locale)} ${asset.symbol}`;
}

export function Money({ amount, asset }: { amount: Amount; asset: Pick<Asset, "symbol" | "decimals"> }) {
  const { locale } = useI18n();
  return (
    <span className="money">
      <span className="money-value">{formatAmountForLocale(amount, asset.decimals, locale)}</span>{" "}
      <span className="money-symbol">{asset.symbol}</span>
    </span>
  );
}

export function Ada({ lovelace }: { lovelace: Amount }) {
  return <Money amount={lovelace} asset={ADA_DISPLAY} />;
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
      {label ?? t.common.loading}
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
  const copy = info.code ? t.errors[info.code] : t.errors.UNKNOWN;
  return (
    <div className="banner bad" role="alert">
      <strong>{copy.title}</strong>
      <p>{copy.message}</p>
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

export function Progress({ paid, total, tone = "good" }: { paid: Amount; total: Amount; tone?: "good" | "warn" }) {
  const value = Math.max(0, Math.min(100, ratioPercent(paid, total)));
  return (
    <div
      className={`progress ${tone}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-label="Capital abonado"
    >
      <span style={{ width: `${value}%` }} />
    </div>
  );
}

export function CopyLink({ url }: { url: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const href = absoluteUrl(url);
  return (
    <div className="copy">
      <code>{href}</code>
      <button
        type="button"
        className="button"
        onClick={() => {
          void navigator.clipboard.writeText(href).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          });
        }}
      >
        {copied ? t.common.copied : t.common.copy}
      </button>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="section-head">
          <h2>{title}</h2>
          <button type="button" className="button ghost" onClick={onClose}>
            {t.common.close}
          </button>
        </div>
        {children}
      </div>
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
