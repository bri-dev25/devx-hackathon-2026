import { Link } from "react-router-dom";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/LanguageProvider";
import { formatAmount, formatRatio } from "../lib/money";
import { copy, propertyProfile } from "../lib/properties";
import { Progress } from "./ui";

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
}: {
  reference: string;
  amount: Amount;
  amountCaption: string;
  asset: Pick<Asset, "symbol" | "decimals">;
  pills: { label: string; tone?: "good" | "warn" }[];
  href: string;
  cta: string;
  primary?: boolean;
  progress?: { paid: Amount; total: Amount; tone: "good" | "warn" };
}) {
  const { t, locale } = useI18n();
  const profile = propertyProfile(reference);
  return (
    <article className="property-card">
      <div className="property-photo">
        <img src={profile.photo} alt={profile.name} data-testid="building-photo" />
        <div className="photo-pills">
          {pills.map((pill) => (
            <span key={pill.label} data-tone={pill.tone ?? "neutral"}>
              {pill.label}
            </span>
          ))}
        </div>
      </div>
      <div className="property-body">
        <div className="title-row">
          <h2>{profile.name}</h2>
          <p className="paid-amount">
            <span className="money-value">{formatAmount(amount, asset.decimals)}</span>{" "}
            <span className="money-symbol">USD</span>
            <small>{amountCaption}</small>
          </p>
        </div>
        <p className="specs">{copy(locale, profile.specs)}</p>
        {progress ? (
          <div className="plan-progress">
            <Progress paid={progress.paid} total={progress.total} tone={progress.tone} />
            <span>{formatRatio(progress.paid, progress.total, locale)}</span>
          </div>
        ) : null}
        <dl className="plan">
          <div>
            <dt>{t("plan.listed")}</dt>
            <dd>{copy(locale, profile.listed)}</dd>
          </div>
          <div>
            <dt>{t("plan.down")}</dt>
            <dd>{copy(locale, profile.down)}</dd>
          </div>
          <div>
            <dt>{t("plan.value")}</dt>
            <dd>{copy(locale, profile.cuota)}</dd>
          </div>
          {profile.refuerzo ? (
            <div>
              <dt>{t("plan.refuerzo")}</dt>
              <dd>{copy(locale, profile.refuerzo)}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t("plan.delivery")}</dt>
            <dd>{copy(locale, profile.delivery)}</dd>
          </div>
        </dl>
        <hr className="hairline" />
        <div className="developer-row">
          <span className="check" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <path
                d="M3.5 8.2 6.4 11 12.5 4.8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>{copy(locale, profile.source)}</span>
        </div>
        <a className="listing-link" href={profile.listingUrl} target="_blank" rel="noreferrer" data-testid="remax-link">
          {t("plan.listing")}
        </a>
        <Link className={primary ? "button primary block" : "button block"} to={href}>
          {cta}
        </Link>
      </div>
    </article>
  );
}
