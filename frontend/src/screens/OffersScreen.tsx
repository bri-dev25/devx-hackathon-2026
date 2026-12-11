import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { Offer } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { formatTimestamp } from "../lib/dates";
import { offerStatus } from "../lib/status";
import { AddressValue, Badge, Card, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";

export function OffersScreen() {
  const { sdk, session } = useApp();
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
      title="Ofertas"
      lede="Contratos privados que emitiste o que te designaron. Crear una oferta no mueve fondos ni emite la posición."
      actions={
        <Link className="button primary" to="/offers/new">
          Nueva oferta
        </Link>
      }
    >
      <ErrorNote error={error} />
      {offers === null && !error ? <Loading /> : null}
      {offers && offers.length === 0 ? (
        <Empty title="Todavía no hay ofertas" body="Cuando emitas un contrato, o te designen como comprador, va a aparecer acá." />
      ) : null}
      <div className="stack">
        {offers?.map((offer) => {
          const status = offerStatus(offer.status);
          return (
            <Card key={offer.id}>
              <div className="split">
                <div>
                  <h2>{offer.propertyReference}</h2>
                  <p className="muted">{formatTimestamp(offer.createdAt)}</p>
                </div>
                <Badge label={status.label} tone={status.tone} />
              </div>
              <p>
                <Money amount={offer.totalPrice} asset={offer.asset} />
                <span className="muted"> · anticipo </span>
                <Money amount={offer.downPayment} asset={offer.asset} />
              </p>
              <p className="muted">
                {offer.developerAddress === session?.address ? "La emitiste" : "Te designaron como comprador"} ·{" "}
                <AddressValue value={offer.developerAddress === session?.address ? offer.buyerAddress : offer.developerAddress} />
              </p>
              <Link className="button" to={`/offers/${offer.id}`}>
                Abrir
              </Link>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
