import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
import { AddressValue, Badge, Card, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";
import { formatTimestamp } from "../lib/dates";
import { transferStatus } from "../lib/status";

export function TransfersScreen() {
  const { sdk, session } = useApp();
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

  return (
    <Page title={t("transfers.title")} lede={t("transfers.lede")}>
      <ErrorNote error={loadError} />
      <ErrorNote error={error} />
      {requests === null && !loadError ? <Loading /> : null}
      {requests && requests.length === 0 ? (
        <Empty title={t("transfers.emptyTitle")} body={t("transfers.emptyBody")} />
      ) : null}
      <div className="stack">
        {requests?.map((request) => {
          const status = transferStatus(request.status);
          return (
            <Card key={request.id}>
              <div className="split">
                <div>
                  <h2>{request.propertyReference}</h2>
                  <p className="muted">{formatTimestamp(request.createdAt)}</p>
                </div>
                <Badge label={t(status.key)} tone={status.tone} />
              </div>
              <p>
                <Money amount={request.quote.transferPrice} asset={request.quote.asset} />
                <span className="muted"> · {t("transfers.net")} </span>
                <Money amount={request.quote.sellerProceeds} asset={request.quote.asset} />
              </p>
              <p className="muted">
                {t("transfers.buyer")} <AddressValue value={request.newBuyerAddress} />
              </p>
              <div className="button-row">
                <Link className="button" to={`/transfers/${request.id}`}>
                  {t("transfers.open")}
                </Link>
                {request.allowedActions.includes("APPROVE") ? (
                  <button
                    type="button"
                    className="button primary"
                    disabled={pending}
                    onClick={() => void run(async () => {
                      await sdk.approveTransfer(request.id);
                      await load();
                    })}
                  >
                    {t("transfers.approve")}
                  </button>
                ) : null}
                {request.allowedActions.includes("REJECT") ? (
                  <button
                    type="button"
                    className="button danger"
                    disabled={pending}
                    onClick={() => void run(async () => {
                      await sdk.rejectTransfer(request.id);
                      await load();
                    })}
                  >
                    {t("transfers.reject")}
                  </button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
