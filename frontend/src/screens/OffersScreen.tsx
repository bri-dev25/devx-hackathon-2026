import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { Offer } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { actorByAddress } from "../demo/actors";
import { DeveloperRow } from "../components/PropertyCard";
import { Badge, Empty, ErrorNote, Loading, formatMoney } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { propertyLook, shortAddress } from "../presentation/propertyLook";

export function OffersScreen() {
  const { sdk, session } = useApp();
  const { t, fill, locale } = useI18n();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    sdk.getOffers().then(
      (next) => {
        if (!cancelled) setOffers(next);
      },
      (caught) => {
        if (!cancelled) setError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk, session?.userId]);

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>{t.offers.title}</h1>
          <p className="lede">{t.offers.lede}</p>
        </div>
        <Link className="button primary" to="/offers/new">
          {t.offers.create}
        </Link>
      </header>
      <ErrorNote error={error} />
      {offers === null && !error ? <Loading /> : null}
      {offers && offers.length === 0 ? <Empty title={t.offers.emptyTitle} body={t.offers.emptyBody} /> : null}
      <div className="property-grid">
        {offers?.map((offer) => {
          const look = propertyLook(offer.propertyReference);
          const developer = actorByAddress(offer.developerAddress);
          const counterparty = offer.developerAddress === session?.address ? offer.buyerAddress : offer.developerAddress;
          return (
            <article key={offer.id} className="property-card">
              <div className="photo-wrap">
                <img src={look.image} alt="" />
                <div className="photo-pills">
                  <span className="chip info">{offer.status === "ACTIVE" ? t.pills.building : t.pills.offPlan}</span>
                  <Badge label={t.status.offer[offer.status]} tone={offer.status === "ACTIVE" ? "good" : offer.status === "CANCELLED" ? "neutral" : offer.status === "ACTIVATING" ? "warn" : "info"} />
                </div>
              </div>
              <div className="property-body">
                <h2>{offer.propertyReference}</h2>
                <p className="paid-figure">
                  <span>{t.offer.price}</span>
                  <strong className="display-num">{formatMoney(offer.totalPrice, offer.asset, locale)}</strong>
                </p>
                <p className="specs-line">{fill(t.offers.down, { amount: formatMoney(offer.downPayment, offer.asset, locale) })}</p>
                <p className="muted">
                  {offer.developerAddress === session?.address ? t.offers.issued : t.offers.designated}
                  {" · "}
                  {actorByAddress(counterparty)?.id ? t.actors[actorByAddress(counterparty)!.id].name : shortAddress(counterparty)}
                </p>
                <DeveloperRow name={developer ? t.actors[developer.id].name : shortAddress(offer.developerAddress)} />
                <Link className="button block" to={`/offers/${offer.id}`}>
                  {t.offers.open}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
