import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Offer, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import { AddressValue, Badge, Card, CopyLink, ErrorNote, Fingerprint, Loading, Money, Row, Rows } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { formatAmountForLocale, formatFeeBps } from "../lib/money";

export function OfferDetailScreen() {
  const { offerId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
  const { t, fill, locale } = useI18n();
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
      <section className="page">
        <h1>{t.offers.title}</h1>
        <ErrorNote error={loadError} />
      </section>
    );
  }
  if (!offer) return <Loading />;
  const tone = offer.status === "ACTIVE" ? "good" : offer.status === "CANCELLED" ? "neutral" : offer.status === "ACTIVATING" ? "warn" : "info";

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>{offer.propertyReference}</h1>
          <p className="lede">{t.offer.lede}</p>
        </div>
      </header>
      <div className="status-line">
        <Badge label={t.status.offer[offer.status]} tone={tone} />
        <span className="muted">{fill(t.offer.created, { when: formatTimestamp(offer.createdAt, locale) })}</span>
      </div>
      <Card title={t.offer.link}>
        <CopyLink url={offer.shareUrl} />
        <p className="muted">{t.offer.linkHint}</p>
      </Card>
      <Card
        title={t.offer.contract}
        action={
          <button
            type="button"
            className="button"
            onClick={() =>
              void run(async () => {
                window.open(await sdk.getDocumentUrl(offer.document.id), "_blank", "noopener");
              })
            }
          >
            {t.detail.openDocument}
          </button>
        }
      >
        <Rows>
          <Row label={t.offer.price}>
            <Money amount={offer.totalPrice} asset={offer.asset} />
          </Row>
          <Row label={t.offer.down}>
            <Money amount={offer.downPayment} asset={offer.asset} />
          </Row>
          <Row label={t.offer.fee}>{formatFeeBps(offer.transferFeeBps)}</Row>
          <Row label={t.offer.developer}>
            <AddressValue value={offer.developerAddress} />
          </Row>
          <Row label={t.offer.buyer}>
            <AddressValue value={offer.buyerAddress} />
          </Row>
          <Row label={t.offer.agreement}>
            <Fingerprint value={offer.agreementHash} />
          </Row>
          <Row label={t.offer.document}>
            {offer.document.name}
            <small>{offer.document.sha256}</small>
          </Row>
        </Rows>
        <p className="muted">{t.offer.hashNote}</p>
      </Card>
      <Card title={t.offer.installments}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t.offer.due}</th>
                <th>{t.offer.amount}</th>
              </tr>
            </thead>
            <tbody>
              {offer.installments.map((installment, index) => (
                <tr key={`${installment.dueDate}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{formatIsoDate(installment.dueDate, locale)}</td>
                  <td>
                    {formatAmountForLocale(installment.amount, offer.asset.decimals, locale)} {offer.asset.symbol}
                  </td>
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
            {pending ? t.offer.preparing : t.offer.accept}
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
            {t.offer.cancel}
          </button>
        ) : null}
        {offer.positionId ? (
          <Link className="button" to={`/positions/${offer.positionId}`}>
            {t.offer.viewPosition}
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
    </section>
  );
}
