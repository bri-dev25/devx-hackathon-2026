import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useBusy } from "../components/useBusy";
import { AddressValue, Badge, Card, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";
import { formatTimestamp } from "../lib/dates";
import { transferStatus } from "../lib/status";

export function TransfersScreen() {
  const { sdk, session } = useApp();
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
    <Page title="Cesiones" lede="Solicitudes en las que participás. La aprobación administrativa no reemplaza la firma final.">
      <ErrorNote error={loadError} />
      <ErrorNote error={error} />
      {requests === null && !loadError ? <Loading /> : null}
      {requests && requests.length === 0 ? (
        <Empty title="No hay cesiones" body="Cuando un titular cree una solicitud y te incluya, vas a verla acá." />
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
                <Badge label={status.label} tone={status.tone} />
              </div>
              <p>
                <Money amount={request.quote.transferPrice} asset={request.quote.asset} />
                <span className="muted"> · neto </span>
                <Money amount={request.quote.sellerProceeds} asset={request.quote.asset} />
              </p>
              <p className="muted">
                Nuevo comprador <AddressValue value={request.newBuyerAddress} />
              </p>
              <div className="button-row">
                <Link className="button" to={`/transfers/${request.id}`}>
                  Abrir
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
                    Aprobar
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
                    Rechazar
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
