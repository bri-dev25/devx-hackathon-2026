import { Link } from "react-router-dom";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/I18nProvider";
import { formatIsoDate } from "../lib/dates";
import { formatRatio } from "../lib/money";
import { propertyLook } from "../presentation/propertyLook";
import { formatMoney, Progress } from "./ui";

function FeatureTitle({ reference }: { reference: string }) {
  const split = reference.split(" · ");
  if (split.length < 2) return reference;
  const unit = split.pop();
  return (
    <>
      {split.join(" · ")} <span className="unit">· {unit}</span>
    </>
  );
}

export function VerifiedMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#E6FBF1" />
      <path d="M4.5 8.2 6.7 10.4 11.5 5.6" fill="none" stroke="#0E9F6E" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SpecLine({ reference, delivery }: { reference: string; delivery?: string | null }) {
  const { t, fill, locale } = useI18n();
  const look = propertyLook(reference);
  const parts: string[] = [];
  if (look.neighborhood && look.city) parts.push(fill(t.specs.place, { neighborhood: look.neighborhood, city: look.city }));
  if (look.rooms) parts.push(fill(t.specs.rooms, { count: look.rooms }));
  if (look.floor) parts.push(fill(t.specs.floor, { floor: look.floor }));
  if (delivery) parts.push(fill(t.specs.delivery, { when: formatIsoDate(delivery, locale).replace(/\sde\s/g, " ") }));
  if (parts.length === 0) return null;
  return <p className="specs-line">{parts.join(" · ")}</p>;
}

export function DeveloperRow({ address, name }: { address?: string; name?: string }) {
  const { t } = useI18n();
  const who = name && name !== t.actors.mock_developer.name && name !== t.pills.verified ? name : null;
  return (
    <div className="dev-row">
      <VerifiedMark />
      <span>{t.pills.verified}</span>
      {who ? <span className="who">{who}</span> : null}
      {!who && address && address !== "mock_developer" ? <span className="who">{address}</span> : null}
    </div>
  );
}

export function PropertyCard({
  reference,
  asset,
  paidAmount,
  totalPrice,
  paidInstallments,
  totalInstallments,
  nextDue,
  developerName,
  leftPill,
  rightPill,
  rightTone = "good",
  href,
  actionLabel,
  featured = false,
}: {
  reference: string;
  asset: Pick<Asset, "symbol" | "decimals">;
  paidAmount: Amount;
  totalPrice: Amount;
  paidInstallments: number;
  totalInstallments: number;
  nextDue?: string | null;
  developerName?: string;
  leftPill: string;
  rightPill: string;
  rightTone?: "good" | "warn" | "info" | "neutral";
  href?: string;
  actionLabel?: string;
  featured?: boolean;
}) {
  const { t, locale } = useI18n();
  const look = propertyLook(reference);
  return (
    <article className="property-card">
      <div className="photo-wrap">
        <img src={look.image} alt="" />
        <div className="photo-pills">
          <span className="chip info">{leftPill}</span>
          <span className={`chip ${rightTone}`}>{rightPill}</span>
        </div>
      </div>
      <div className="property-body">
        {featured ? (
          <div className="feature-head">
            <h2>
              <FeatureTitle reference={reference} />
            </h2>
            <p className="paid-figure">
              <strong className="display-num">{formatMoney(paidAmount, asset, locale)}</strong>
            </p>
          </div>
        ) : (
          <h2>{reference}</h2>
        )}
        <SpecLine reference={reference} />
        {featured ? null : (
          <>
            <div>
              <div className="progress-line">
                <span>
                  {t.specs.installments
                    .replace("{paid}", String(paidInstallments))
                    .replace("{total}", String(totalInstallments))}
                </span>
                <span className="display-num">{formatRatio(paidAmount, totalPrice, locale)}</span>
              </div>
              <Progress paid={paidAmount} total={totalPrice} tone={rightTone === "warn" ? "warn" : "good"} />
            </div>
            <div className="metric-grid">
              <div>
                <span>{t.positions.contributed}</span>
                <strong>{formatMoney(paidAmount, asset, locale)}</strong>
              </div>
              <div>
                <span>{t.positions.nextDue}</span>
                <strong>{nextDue ? formatIsoDate(nextDue, locale) : t.positions.noneDue}</strong>
              </div>
            </div>
          </>
        )}
        <div className="dev-line">
          <DeveloperRow name={developerName} />
        </div>
        {href && actionLabel ? (
          <Link className="button primary block" to={href}>
            {actionLabel}
          </Link>
        ) : null}
      </div>
    </article>
  );
}
