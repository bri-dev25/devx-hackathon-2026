import { Link } from "react-router-dom";

import type { Amount, Asset } from "../../../sdk/types";

import { useI18n } from "../i18n/LanguageProvider";
import { formatAmountDisplay, formatRatio } from "../lib/money";
import { propertyView } from "../lib/property";
import { Icon } from "./icons";
import { Badge } from "./ui";
import type { CardTag } from "../lib/tags";
import { OriginalListing } from "./workspace";




/**
 * One contractual position as its holder or the developer sees it in a list.
 *
 * No photograph and no listing data: the only property information the
 * integration contract carries is the reference the developer wrote, and the
 * figures all come from the SDK. What a reader needs here is the money —
 * capital in, balance out, how far through the plan — and the way into the
 * contract itself.
 */
export function ContractCard({
  reference,
  asset,
  paidAmount,
  outstandingAmount,
  totalPrice,
  paidInstallments,
  totalInstallments,
  tags,
  href,
  cta,
  primary = false,
  tone = "good",
  nextDue,
  developer,
}: {
  reference: string;
  asset: Pick<Asset, "symbol" | "decimals">;
  paidAmount: Amount;
  outstandingAmount: Amount;
  totalPrice: Amount;
  paidInstallments: number;
  totalInstallments: number;
  tags: CardTag[];
  href: string;
  cta: string;
  primary?: boolean;
  tone?: "good" | "warn";
  nextDue?: string | null;
  developer?: string | null;
}) {
  const { t, locale } = useI18n();
  const property = propertyView(reference);
  const percent = formatRatio(paidAmount, totalPrice, locale);

  return (
    <article className="card contract-card">
      <div className="contract-top">
        <span className="iconbox">
          <Icon name="building" size={20} />
        </span>
        <div className="contract-tags">
          {tags.map((tag) => (
            <Badge key={tag.label} label={tag.label} tone={tag.tone} />
          ))}
        </div>
      </div>

      <h2>{property.name}</h2>
      <p className="specs">
        {property.detail ?? t("property.noDetail")}
        {developer ? ` · ${developer}` : ""}
      </p>

      <dl className="contract-figures">
        <div>
          <dt>{t("card.paid")}</dt>
          <dd>
            {formatAmountDisplay(paidAmount, asset.decimals, locale)} <span>{asset.symbol}</span>
          </dd>
        </div>
        <div className="is-right">
          <dt>{t("card.outstanding")}</dt>
          <dd>
            {formatAmountDisplay(outstandingAmount, asset.decimals, locale)} <span>{asset.symbol}</span>
          </dd>
        </div>
      </dl>

      <div className={`progress tone-${tone}`} role="presentation">
        <span style={{ width: percentWidth(paidAmount, totalPrice) }} />
      </div>
      <div className="contract-meta">
        <span>{t("card.installmentsPaid", { paid: paidInstallments, total: totalInstallments })}</span>
        <span>{t("card.ofContract", { percent })}</span>
      </div>

      {nextDue ? (
        <p className="contract-next">
          <Icon name="clock" size={16} />
          {t("card.nextDue")}: <strong>{nextDue}</strong>
        </p>
      ) : null}

      <div className="contract-foot">
        <Link className={primary ? "button primary" : "button"} to={href}>
          {cta}
        </Link>
        <OriginalListing url={property.originalUrl} />
      </div>
    </article>
  );
}

function percentWidth(part: Amount, total: Amount): string {
  if (!/^\d+$/.test(part) || !/^\d+$/.test(total) || total === "0") return "0%";
  const hundredths = (BigInt(part) * 10_000n) / BigInt(total);
  const value = Math.max(0, Math.min(100, Number(hundredths) / 100));
  return `${value}%`;
}
