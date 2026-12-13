import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Offer, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { useI18n } from "../i18n/LanguageProvider";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  PersonName,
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
import { propertyView } from "../lib/property";
import { OriginalListing } from "../components/workspace";

export function OfferDetailScreen() {
  const { offerId = "" } = useParams();
  const { sdk, ensureAccount, session: auth } = useApp();
  const { reload } = useWorkspace();
  const { t } = useI18n();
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
      <Page title={t("offer.fallbackTitle")}>
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!offer) return <Loading />;
  const status = offerStatus(offer.status);
  const property = propertyView(offer.propertyReference, offer.propertyUrl);

  return (
    <Page title={property.name} lede={t("offer.lede")}>
      <div className="status-line">
        <Badge label={t(status.key)} tone={status.tone} />
        <span className="muted">{t("offer.created", { when: formatTimestamp(offer.createdAt) })}</span>
        <OriginalListing url={property.originalUrl} />
      </div>
      {/* The invitation belongs to whoever issued it, and only while it is
          still open: the designated buyer has no one to forward it to, and an
          activated offer cannot be taken up again. */}
      {offer.developerAddress === auth?.address && offer.status === "OPEN" ? (
        <Card title={t("offer.link")}>
          <CopyLink url={offer.shareUrl} body={t("share.offerBody")} next={t("share.offerNext")} />
        </Card>
      ) : null}
      <Card
        title={t("offer.contract")}
        action={
          <button type="button" className="button" onClick={() => void run(async () => {
            window.open(await sdk.getDocumentUrl(offer.document.id), "_blank", "noopener");
          })}>
            {t("detail.viewDoc")}
          </button>
        }
      >
        <Rows>
          <Row label={t("offer.price")}>
            <Money amount={offer.totalPrice} asset={offer.asset} />
          </Row>
          <Row label={t("offer.down")}>
            <Money amount={offer.downPayment} asset={offer.asset} />
          </Row>
          <Row label={t("offer.fee")}>{formatFeeBps(offer.transferFeeBps)}</Row>
          <Row label={t("detail.developer")}>
            <PersonName address={offer.developerAddress} />
          </Row>
          <Row label={t("offer.buyer")}>
            <PersonName address={offer.buyerAddress} />
          </Row>
          <Row label={t("detail.hash")}>
            <Fingerprint value={offer.agreementHash} />
          </Row>
          <Row label={t("detail.document")}>
            {offer.document.name}
            <small>{offer.document.sha256}</small>
          </Row>
        </Rows>
        <p className="muted">{t("offer.hashNote")}</p>
      </Card>
      <Card title={t("offer.installments")}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("detail.due")}</th>
                <th>{t("detail.amount")}</th>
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
            {pending ? t("detail.preparing") : t("offer.accept")}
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
                await reload();
              })
            }
          >
            {t("offer.cancel")}
          </button>
        ) : null}
        {offer.positionId ? (
          <Link className="button" to={`/positions/${offer.positionId}`}>
            {t("offer.viewPosition")}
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
              void reload();
            }
          }}
        />
      ) : null}
    </Page>
  );
}
