import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Offer, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  AddressValue,
  Badge,
  Card,
  CopyLink,
  ErrorNote,
  Fingerprint,
  Loading,
  Money,
  Page,
  Row,
  Rows,
} from "../components/ui";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { formatAmount, formatFeeBps } from "../lib/money";
import { offerStatus } from "../lib/status";

export function OfferDetailScreen() {
  const { offerId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
  const { pending, error, run } = useBusy();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [session, setSession] = useState<TransactionSession | null>(null);

  const load = useCallback(async () => {
    const next = await sdk.getOffer(offerId);
    setOffer(next);
    if (next.transactionSessionId) setSession(await sdk.getTransactionSession(next.transactionSessionId));
  }, [offerId, sdk]);

  useEffect(() => {
    let cancelled = false;
    setSession(null);
    load().catch((caught) => {
      if (!cancelled) setLoadError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (loadError) {
    return (
      <Page title="Oferta">
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!offer) return <Loading />;
  const status = offerStatus(offer.status);

  return (
    <Page title={offer.propertyReference} lede="Revisá el documento y los términos antes de firmar. La oferta no se edita.">
      <div className="status-line">
        <Badge label={status.label} tone={status.tone} />
        <span className="muted">Creada {formatTimestamp(offer.createdAt)}</span>
      </div>
      <Card title="Enlace privado">
        <CopyLink url={offer.shareUrl} />
        <p className="muted">Compartilo con el comprador designado. El enlace no le da acceso a otra persona.</p>
      </Card>
      <Card
        title="Contrato"
        action={
          <button type="button" className="button" onClick={() => void run(async () => {
            window.open(await sdk.getDocumentUrl(offer.document.id), "_blank", "noopener");
          })}>
            Ver documento
          </button>
        }
      >
        <Rows>
          <Row label="Precio">
            <Money amount={offer.totalPrice} asset={offer.asset} />
          </Row>
          <Row label="Anticipo">
            <Money amount={offer.downPayment} asset={offer.asset} />
          </Row>
          <Row label="Comisión de cesión">{formatFeeBps(offer.transferFeeBps)}</Row>
          <Row label="Desarrolladora">
            <AddressValue value={offer.developerAddress} />
          </Row>
          <Row label="Comprador">
            <AddressValue value={offer.buyerAddress} />
          </Row>
          <Row label="Huella del acuerdo">
            <Fingerprint value={offer.agreementHash} />
          </Row>
          <Row label="Documento">
            {offer.document.name}
            <small>{offer.document.sha256}</small>
          </Row>
        </Rows>
        <p className="muted">La huella verifica los bytes del acuerdo. No acredita exigibilidad legal ni la propiedad del inmueble.</p>
      </Card>
      <Card title="Cuotas">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Vencimiento</th>
                <th>Importe</th>
              </tr>
            </thead>
            <tbody>
              {offer.installments.map((installment, index) => (
                <tr key={`${installment.dueDate}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{formatIsoDate(installment.dueDate)}</td>
                  <td>{formatAmount(installment.amount, offer.asset.decimals)} {offer.asset.symbol}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <ErrorNote error={error} />
      <div className="button-row">
        {offer.allowedActions.includes("START_ACTIVATION") ? (
          <button
            type="button"
            className="button primary"
            data-testid="start-activation"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                const walletContext = await ensureAccount();
                const next = await sdk.prepareActivation(offer.id, { walletContext });
                setSession(next);
                setOffer(await sdk.getOffer(offer.id));
              })
            }
          >
            {pending ? "Preparando…" : "Aceptar y preparar activación"}
          </button>
        ) : null}
        {offer.allowedActions.includes("CANCEL_OFFER") ? (
          <button
            type="button"
            className="button danger"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                setOffer(await sdk.cancelOffer(offer.id));
              })
            }
          >
            Cancelar oferta
          </button>
        ) : null}
        {offer.positionId ? (
          <Link className="button" to={`/positions/${offer.positionId}`}>
            Ver posición
          </Link>
        ) : null}
      </div>
      {session ? (
        <SigningPanel
          session={session}
          onSession={(next) => {
            setSession(next);
            if (next.status === "CONFIRMED" || next.status === "EXPIRED" || next.status === "FAILED" || next.status === "STALE") {
              void load().catch((caught) => setLoadError(caught));
            }
          }}
        />
      ) : null}
    </Page>
  );
}
