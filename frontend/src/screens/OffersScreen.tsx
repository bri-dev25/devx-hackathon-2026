import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { Offer } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/LanguageProvider";
import { formatTimestamp } from "../lib/dates";
import { propertyProfile } from "../lib/properties";
import { offerStatus } from "../lib/status";
import { AddressValue, Badge, Card, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";

export function OffersScreen() {
  const { sdk, session } = useApp();
  const { t } = useI18n();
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
    <Page
      title={t("offers.title")}
      lede={t("offers.lede")}
      actions={
        <Link className="button primary" to="/offers/new">
          {t("offers.new")}
        </Link>
      }
    >
      <ErrorNote error={error} />
      {offers === null && !error ? <Loading /> : null}
      {offers && offers.length === 0 ? (
        <Empty title={t("offers.emptyTitle")} body={t("offers.emptyBody")} />
      ) : null}
      <div className="stack">
        {offers?.map((offer) => {
          const status = offerStatus(offer.status);
          const profile = propertyProfile(offer.propertyReference);
          return (
            <Card key={offer.id}>
              <div className="property-photo offer-photo">
                <img src={profile.photo} alt={profile.name} />
              </div>
              <div className="split">
                <div>
                  <h2>{offer.propertyReference}</h2>
                  <p className="muted">{formatTimestamp(offer.createdAt)}</p>
                </div>
                <Badge label={t(status.key)} tone={status.tone} />
              </div>
              <p>
                <Money amount={offer.totalPrice} asset={offer.asset} />
                <span className="muted"> · {t("offers.down")} </span>
                <Money amount={offer.downPayment} asset={offer.asset} />
              </p>
              <p className="muted">
                {offer.developerAddress === session?.address ? t("offers.issued") : t("offers.designated")} ·{" "}
                <AddressValue value={offer.developerAddress === session?.address ? offer.buyerAddress : offer.developerAddress} />
              </p>
              <Link className="button" to={`/offers/${offer.id}`}>
                {t("offers.open")}
              </Link>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
