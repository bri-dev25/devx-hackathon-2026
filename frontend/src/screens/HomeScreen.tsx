import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { Offer, PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { PropertyCard } from "../components/PropertyCard";
import { Empty, ErrorNote, Loading, Money } from "../components/ui";
import { useI18n } from "../i18n/LanguageProvider";
import { formatIsoDate } from "../lib/dates";
import { positionNeedsAction, transferNeedsAction } from "../lib/properties";

export function HomeScreen() {
  const { sdk, session } = useApp();
  const { t } = useI18n();
  const [positions, setPositions] = useState<PositionSummary[] | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([sdk.getPositions(), sdk.getOffers(), sdk.getTransferRequests()]).then(
      ([nextPositions, nextOffers, nextTransfers]) => {
        if (cancelled) return;
        setPositions(nextPositions);
        setOffers(nextOffers);
        setTransfers(nextTransfers);
      },
      (caught) => {
        if (!cancelled) setError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk, session?.userId]);

  const featured = positions?.find((item) => /rojas/i.test(item.propertyReference)) ?? positions?.[0];
  const offer = !featured ? offers?.[0] : undefined;
  const openTransfer = featured
    ? transfers.some((request) => request.positionId === featured.id && transferNeedsAction(request.status))
    : false;
  const needsAction = featured ? positionNeedsAction(featured, openTransfer) : false;

  return (
    <div className="home">
      <ErrorNote error={error} />
      {positions === null && !error ? <Loading /> : null}
      {positions && !featured && !offer ? (
        <Empty title={t("home.emptyTitle")} body={t("home.emptyBody")} />
      ) : null}
      {positions && !featured && !offer ? (
        <Link className="button primary" to="/offers/new">
          {t("home.newOffer")}
        </Link>
      ) : null}
      {featured ? (
        <div className="home-layout">
          <div>
            <p className="kicker">{t("home.kicker")}</p>
            <PropertyCard
              reference={featured.propertyReference}
              amount={featured.paidAmount}
              amountCaption={t("home.paidCaption")}
              asset={featured.asset}
              primary
              href={`/positions/${featured.id}`}
              cta={t("cta.position")}
              pills={[
                { label: t("pill.construction") },
                { label: t("pill.installments", { paid: featured.paidInstallments, total: featured.totalInstallments }) },
                { label: needsAction ? t("pill.action") : t("pill.upToDate"), tone: needsAction ? "warn" : "good" },
              ]}
              progress={{
                paid: featured.paidAmount,
                total: featured.totalPrice,
                tone: needsAction ? "warn" : "good",
              }}
            />
          </div>
          <aside className="summary-card">
            <h2>{t("home.summary")}</h2>
            <div className="summary-line">
              <span>{t("home.next")}</span>
              <strong>
                {featured.nextInstallment ? (
                  <>
                    <Money amount={featured.nextInstallment.amount} asset={featured.asset} />
                    <small>{formatIsoDate(featured.nextInstallment.dueDate)}</small>
                  </>
                ) : (
                  "—"
                )}
              </strong>
            </div>
            <div className="summary-line">
              <span>{t("home.outstanding")}</span>
              <strong>
                <Money amount={featured.outstandingAmount} asset={featured.asset} />
              </strong>
            </div>
            <p className="muted">{t("home.note")}</p>
          </aside>
        </div>
      ) : null}
      {offer ? (
        <div className="home-layout single">
          <div>
            <p className="kicker">{t("home.kickerOffer")}</p>
            <PropertyCard
              reference={offer.propertyReference}
              amount={offer.totalPrice}
              amountCaption={t("home.priceCaption")}
              asset={offer.asset}
              primary
              href={`/offers/${offer.id}`}
              cta={t("cta.offer")}
              pills={[
                { label: t("pill.construction") },
                { label: t("pill.count", { count: offer.installments.length }) },
                { label: t("pill.open") },
              ]}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
