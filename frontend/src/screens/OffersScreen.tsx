import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Offer } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { Icon } from "../components/icons";
import { Badge, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";
import { Line, Lines, OriginalListing, SectionHead } from "../components/workspace";
import { useI18n } from "../i18n/LanguageProvider";
import { formatTimestamp } from "../lib/dates";
import { partyName } from "../lib/people";
import { propertyView } from "../lib/property";
import { offerStatus } from "../lib/status";

/**
 * Ofertas (issued) and Invitaciones (received), as two lists on one screen.
 *
 * Both exist because an offer is a private agreement between two addresses,
 * and the same account may be on either side of one. Nothing is listed here
 * that was not addressed to or issued by this account — there is no catalogue
 * of offers to browse.
 */
export function OffersScreen() {
  const { session } = useApp();
  const { offers, loading, error } = useWorkspace();
  const { t } = useI18n();

  const me = session?.address ?? "";
  const issued = useMemo(() => offers.filter((offer) => offer.developerAddress === me), [me, offers]);
  const received = useMemo(() => offers.filter((offer) => offer.buyerAddress === me), [me, offers]);

  if (loading) return <Loading label={t("loading.offers")} />;

  return (
    <Page
      title={issued.length > 0 || received.length === 0 ? t("offers.title") : t("offers.titleBuyer")}
      lede={t("offers.lede")}
      actions={
        <Link className="button primary" to="/offers/new" data-testid="new-offer">
          <Icon name="document" size={17} />
          {t("offers.new")}
        </Link>
      }
    >
      <ErrorNote error={error} />

      {offers.length === 0 ? <Empty title={t("offers.emptyTitle")} body={t("offers.emptyBody")} /> : null}

      {received.length > 0 ? (
        <section className="stack">
          <SectionHead title={t("offers.received")} />
          <div className="card">
            <Lines>
              {received.map((offer) => (
                <OfferLine key={offer.id} offer={offer} counterparty="developer" />
              ))}
            </Lines>
            <p className="legal-note">{t("offers.receivedNote")}</p>
          </div>
        </section>
      ) : null}

      {issued.length > 0 ? (
        <section className="stack">
          <SectionHead title={t("offers.issued")} />
          <div className="card">
            <Lines>
              {issued.map((offer) => (
                <OfferLine key={offer.id} offer={offer} counterparty="buyer" />
              ))}
            </Lines>
            <p className="legal-note">{t("offers.issuedNote")}</p>
          </div>
        </section>
      ) : null}
    </Page>
  );
}

function OfferLine({ offer, counterparty }: { offer: Offer; counterparty: "buyer" | "developer" }) {
  const { t, locale } = useI18n();
  const status = offerStatus(offer.status);
  const property = propertyView(offer.propertyReference, offer.propertyUrl);
  const other = counterparty === "buyer" ? offer.buyerAddress : offer.developerAddress;

  return (
    <Line
      icon="document"
      title={property.name}
      body={
        <>
          {t(counterparty === "buyer" ? "offers.designatedTo" : "offers.issuedBy", {
            who: partyName(other).text,
          })}{" "}
          · {formatTimestamp(offer.createdAt, locale)}
          {property.originalUrl ? (
            <>
              {" · "}
              <OriginalListing url={property.originalUrl} />
            </>
          ) : null}
        </>
      }
    >
      <span className="line-amount">
        <Money amount={offer.totalPrice} asset={offer.asset} />
      </span>
      <Badge label={t(status.key)} tone={status.tone} />
      <Link className="button" to={`/offers/${offer.id}`}>
        {t("offers.open")}
      </Link>
    </Line>
  );
}
