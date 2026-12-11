import { Link } from "react-router-dom";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/LanguageProvider";
import { propertyProfile } from "../lib/properties";
import { Money, Progress } from "./ui";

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
  const { t } = useI18n();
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
            <Money amount={amount} asset={asset} />
            <small>{amountCaption}</small>
          </p>
        </div>
        <p className="specs">{t(profile.specsKey, profile.specsVars)}</p>
        {progress ? <Progress paid={progress.paid} total={progress.total} tone={progress.tone} /> : null}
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
          <span>{t("developer.verified")}</span>
        </div>
        <Link className={primary ? "button primary block" : "button block"} to={href}>
          {cta}
        </Link>
      </div>
    </article>
  );
}
