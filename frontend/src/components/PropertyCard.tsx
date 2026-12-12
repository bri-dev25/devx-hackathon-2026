import { Link } from "react-router-dom";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/LanguageProvider";
import { formatAmountDisplay, formatRatio } from "../lib/money";
import { copy, propertyProfile } from "../lib/properties";
import { PersonName, Progress, VerifiedMark } from "./ui";

export type CardPill = { label: string; tone?: "good" | "warn" | "neutral" };

/**
 * One contractual position, as its holder sees it in a list.
 *
 * Reading order follows the reference design: photograph, building, how far
 * through the instalments, then the two figures a holder actually acts on —
 * capital paid in and the next due date. Listing terms, the schedule, the
 * agreement fingerprint and the map live in the detail so they do not compete
 * with those figures.
 *
 * Only the first card on a screen gets the filled button: one primary action
 * per screen, the rest step down to outline.
 */
export function PropertyCard({
  reference,
  amount,
  amountCaption,
  asset,
  pills,
  href,
  cta,
  primary = false,
  progress,
  installments,
  nextDue,
  nextDueCaption,
  developerAddress,
}: {
  reference: string;
  amount: Amount;
  amountCaption: string;
  asset: Pick<Asset, "symbol" | "decimals">;
  pills: CardPill[];
  href: string;
  cta: string;
  primary?: boolean;
  progress?: { paid: Amount; total: Amount; tone: "good" | "warn" };
  installments?: { paid: number; total: number };
  nextDue?: string | null;
  nextDueCaption?: string;
  developerAddress?: string;
}) {
  const { t, locale } = useI18n();
  const profile = propertyProfile(reference);
  return (
    <article className="property-card">
      <div className="property-photo">
        <img
          src={profile.photo}
          alt={profile.name}
          data-testid="building-photo"
          loading="lazy"
          decoding="async"
        />
        <div className="photo-pills">
          {pills.map((pill) => (
            <span key={pill.label} data-tone={pill.tone ?? "neutral"}>
              {pill.label}
            </span>
          ))}
        </div>
      </div>

      <div className="property-body">
        <header className="property-head">
          <h2>{profile.name}</h2>
          <p className="specs">{copy(locale, profile.specs)}</p>
        </header>

        {progress && installments ? (
          <div className="plan-progress">
            <span className="plan-progress-count">
              {t("pill.installments", { paid: installments.paid, total: installments.total })}
            </span>
            <span className="plan-progress-pct">{formatRatio(progress.paid, progress.total, locale)}</span>
            <Progress paid={progress.paid} total={progress.total} tone={progress.tone} />
          </div>
        ) : null}

        <dl className="card-metrics">
          <div>
            <dt>{amountCaption}</dt>
            <dd>
              {formatAmountDisplay(amount, asset.decimals, locale)} <span>{asset.symbol}</span>
            </dd>
          </div>
          {nextDue ? (
            <div>
              <dt>{nextDueCaption ?? t("card.nextDue")}</dt>
              <dd>{nextDue}</dd>
            </div>
          ) : null}
        </dl>

        <div className="developer-row">
          {developerAddress ? (
            <div>
              <span className="row-caption">{t("card.developer")}</span>
              <PersonName address={developerAddress} />
            </div>
          ) : (
            <div />
          )}
          <div className="listing-ref">
            <a href={profile.listingUrl} target="_blank" rel="noreferrer" data-testid="remax-link">
              {copy(locale, profile.source)}
            </a>
            <VerifiedMark label={t("card.listingVerified")} />
          </div>
        </div>

        <Link className={primary ? "button primary block" : "button block"} to={href}>
          {cta}
        </Link>
      </div>
    </article>
  );
}
