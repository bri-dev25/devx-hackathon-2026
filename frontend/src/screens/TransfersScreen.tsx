import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { Icon } from "../components/icons";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
import { Badge, Empty, ErrorNote, Loading, Money, Notice, Page, PersonName } from "../components/ui";
import { partyName } from "../lib/people";
import { propertyProfile } from "../lib/properties";
import { transferStatus } from "../lib/status";

/**
 * Transfer requests this account takes part in.
 *
 * For a developer this is a work queue, so it is laid out as the reference
 * design has it: rows separated by hairlines rather than a stack of white
 * cards, each row carrying the building, what the fee is worth, who is selling
 * to whom, and the two buttons.
 *
 * Approving is an administrative step, not the final authorisation — the two
 * are labelled separately here and in the detail, because conflating them
 * would suggest a transfer has settled when it has not.
 */
export function TransfersScreen() {
  const { sdk, session, demo } = useApp();
  const { t } = useI18n();
  const { pending, error, run } = useBusy();
  const [requests, setRequests] = useState<TransferRequest[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setRequests(await sdk.getTransferRequests());
  }, [sdk]);

  useEffect(() => {
    let cancelled = false;
    load().catch((caught) => {
      if (!cancelled) setLoadError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load, session?.userId]);

  // Shown to whoever actually has something to approve.
  const canApproveAny = requests?.some((request) => request.allowedActions.includes("APPROVE")) ?? false;

  const who = session && demo ? partyName(session.address) : null;
  const eyebrow = who?.kind === "person" && canApproveAny ? `${t("role.developer")} · ${who.text}` : undefined;

  return (
    <Page title={t("transfers.title")} eyebrow={eyebrow}>
      {canApproveAny ? <Notice title={t("transfers.gateTitle")}>{t("transfers.gateBody")}</Notice> : null}

      <ErrorNote error={loadError} />
      <ErrorNote error={error} />
      {requests === null && !loadError ? <Loading /> : null}
      {requests && requests.length === 0 ? (
        <Empty title={t("transfers.emptyTitle")} body={t("transfers.emptyBody")} />
      ) : null}

      <section className="request-list">
        {requests?.map((request) => {
          const status = transferStatus(request.status);
          const profile = propertyProfile(request.propertyReference);
          const remaining = request.quote.remainingInstallments.length;
          return (
            <article className="request" key={request.id}>
              <div className="request-head">
                <div>
                  <h2>{profile.name}</h2>
                  <div className="request-tags">
                    <Badge label={t(status.key)} tone={status.tone} />
                    <span className="muted">
                      {remaining === 1
                        ? t("transfers.remainingOne")
                        : t("transfers.remaining", { count: remaining })}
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
                {request.allowedActions.includes("REJECT") ? (
                  <button
                    type="button"
                    className="button danger"
                    disabled={pending}
                    onClick={() =>
                      void run(async () => {
                        await sdk.rejectTransfer(request.id);
                        await load();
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
                        await load();
                      })
                    }
                  >
                    <Icon name="check" size={18} />
                    {t("transfers.approve")}
                  </button>
                ) : null}
                <Link className="button quiet" to={`/transfers/${request.id}`}>
                  {t("transfers.open")}
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </Page>
  );
}
