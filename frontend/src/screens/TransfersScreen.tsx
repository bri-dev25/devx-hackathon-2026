import { Link } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { Icon } from "../components/icons";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
import { Badge, Empty, ErrorNote, Loading, Money, Page, PersonName } from "../components/ui";
import { Callout, SectionHead } from "../components/workspace";
import { propertyView } from "../lib/property";
import { transferStatus } from "../lib/status";

/**
 * Cesiones: every transfer this account takes part in.
 *
 * For a developer it is a work queue, so each request is a row carrying the
 * contract, the fee, the two parties and the figures each of them ends up
 * with. Approving is an administrative authorisation and is labelled as such —
 * the transfer only settles once all three signatures are in and the
 * transaction is confirmed, which the detail screen tracks.
 */
export function TransfersScreen() {
  const { sdk } = useApp();
  const { transfers, loading, error: loadError, reload, capabilities } = useWorkspace();
  const { t } = useI18n();
  const { pending, error, run } = useBusy();

  const canApproveAny = transfers.some((request) => request.allowedActions.includes("APPROVE"));

  if (loading) return <Loading label={t("loading.transfers")} />;

  return (
    <Page title={t("transfers.title")} lede={t("transfers.lede")}>
      {canApproveAny ? (
        <Callout>
          <strong>{t("transfers.gateTitle")}</strong> {t("transfers.gateBody")}
        </Callout>
      ) : null}

      <ErrorNote error={loadError} />
      <ErrorNote error={error} />

      {transfers.length === 0 ? <Empty title={t("transfers.emptyTitle")} body={t("transfers.emptyBody")} /> : null}

      <section className="request-list">
        {transfers.map((request) => {
          const status = transferStatus(request.status);
          const property = propertyView(request.propertyReference);
          const remaining = request.quote.remainingInstallments.length;
          return (
            <article className="request card" key={request.id}>
              <div className="request-head">
                <div>
                  <h2>{property.name}</h2>
                  <div className="request-tags">
                    <Badge label={t(status.key)} tone={status.tone} />
                    <span className="muted">
                      {remaining === 1 ? t("transfers.remainingOne") : t("transfers.remaining", { count: remaining })}
                    </span>
                  </div>
                </div>
                <p className="request-fee">
                  <span>{t("transfers.fee")}</span>
                  <strong>
                    <Money amount={request.quote.developerFee} asset={request.quote.asset} />
                  </strong>
                </p>
              </div>

              <dl className="request-parties">
                <div>
                  <dt>{t("transfer.seller")}</dt>
                  <dd>
                    <PersonName address={request.sellerAddress} />
                  </dd>
                </div>
                <div>
                  <dt>{t("transfer.newBuyer")}</dt>
                  <dd>
                    <PersonName address={request.newBuyerAddress} />
                  </dd>
                </div>
                <div>
                  <dt>{t("transfer.price")}</dt>
                  <dd>
                    <Money amount={request.quote.transferPrice} asset={request.quote.asset} />
                  </dd>
                </div>
                <div>
                  <dt>{t("transfer.sellerNet")}</dt>
                  <dd>
                    <Money amount={request.quote.sellerProceeds} asset={request.quote.asset} />
                  </dd>
                </div>
              </dl>

              <div className="request-actions">
                <Link className="button quiet" to={`/transfers/${request.id}`}>
                  {t("transfers.open")}
                </Link>
                {request.allowedActions.includes("REJECT") ? (
                  <button
                    type="button"
                    className="button danger"
                    disabled={pending}
                    onClick={() =>
                      void run(async () => {
                        await sdk.rejectTransfer(request.id);
                        await reload();
                      })
                    }
                  >
                    {t("transfers.reject")}
                  </button>
                ) : null}
                {request.allowedActions.includes("APPROVE") ? (
                  <button
                    type="button"
                    className="button primary"
                    disabled={pending}
                    onClick={() =>
                      void run(async () => {
                        await sdk.approveTransfer(request.id);
                        await reload();
                      })
                    }
                  >
                    <Icon name="check" size={18} />
                    {t("transfers.approve")}
                  </button>
                ) : null}
              </div>
            </article>
          );
        })}
      </section>

      {/* Only a holder can start one, so only a holder is told how. */}
      {capabilities.holdsPositions ? (
        <section className="stack">
          <SectionHead title={t("transfers.newTitle")} />
          <p className="muted">{t("transfers.newBody")}</p>
        </section>
      ) : null}
    </Page>
  );
}
