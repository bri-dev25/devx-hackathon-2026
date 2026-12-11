import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Position, TransactionSession, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  AddressValue,
  Badge,
  Card,
  CopyLink,
  ErrorNote,
  Loading,
  Money,
  Page,
  Row,
  Rows,
} from "../components/ui";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { isTerminalTransaction, transferStatus } from "../lib/status";

export function TransferDetailScreen() {
  const { requestId = "" } = useParams();
  const { sdk, ensureAccount, session: auth } = useApp();
  const { pending, error, run } = useBusy();
  const [request, setRequest] = useState<TransferRequest | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [tx, setTx] = useState<TransactionSession | null>(null);

  const load = useCallback(async () => {
    const next = await sdk.getTransferRequest(requestId);
    setRequest(next);
    try {
      setPosition(await sdk.getPosition(next.positionId));
    } catch {
      setPosition(null);
    }
    if (next.transactionSessionId) setTx(await sdk.getTransactionSession(next.transactionSessionId));
    else setTx(null);
  }, [requestId, sdk]);

  useEffect(() => {
    let cancelled = false;
    load().catch((caught) => {
      if (!cancelled) setLoadError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (loadError) {
    return (
      <Page title="Cesión">
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!request) return <Loading />;
  const status = transferStatus(request.status);
  const asset = request.quote.asset;

  return (
    <Page title={request.propertyReference} lede="La aceptación, la aprobación y las tres firmas son pasos distintos.">
      <div className="status-line">
        <Badge label={status.label} tone={status.tone} />
        <span className="muted">{formatTimestamp(request.createdAt)}</span>
      </div>
      <Card title="Enlace privado">
        <CopyLink url={request.shareUrl} />
      </Card>
      <Card title="Autorizaciones">
        <ul className="check-list">
          <li>
            <Badge label={request.buyerAccepted ? "Aceptada" : "Pendiente"} tone={request.buyerAccepted ? "good" : "warn"} />
            Nuevo comprador acepta el precio y las cuotas
          </li>
          <li>
            <Badge label={request.developerApproved ? "Aprobada" : "Pendiente de aprobación"} tone={request.developerApproved ? "info" : "warn"} />
            Desarrolladora aprueba. Esta aprobación no es la firma final.
          </li>
          <li>
            <Badge
              label={request.status === "COMPLETED" ? "Confirmada" : request.status === "SIGNING" || request.status === "SUBMITTED" ? "En curso" : "Sin iniciar"}
              tone={request.status === "COMPLETED" ? "good" : "neutral"}
            />
            Tres firmas sobre la misma operación
          </li>
        </ul>
      </Card>
      <Card title="Liquidación">
        <Rows>
          <Row label="Cedente">
            <AddressValue value={request.sellerAddress} />
          </Row>
          <Row label="Nuevo comprador">
            <AddressValue value={request.newBuyerAddress} />
          </Row>
          <Row label="Desarrolladora">
            <AddressValue value={request.developerAddress} />
          </Row>
          <Row label="Precio">
            <Money amount={request.quote.transferPrice} asset={asset} />
          </Row>
          <Row label="Comisión">
            <Money amount={request.quote.developerFee} asset={asset} />
          </Row>
          <Row label="Neto del cedente">
            <Money amount={request.quote.sellerProceeds} asset={asset} />
          </Row>
          <Row label="Pago del comprador">
            <Money amount={request.quote.buyerPayment} asset={asset} />
          </Row>
          <Row label="Deuda que se mantiene">
            <Money amount={request.quote.outstandingAmount} asset={asset} />
          </Row>
          <Row label="Capital ya abonado">
            <Money amount={request.quote.paidAmount} asset={asset} />
          </Row>
        </Rows>
      </Card>
      <Card title="Cuotas que continúan">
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
              {request.quote.remainingInstallments.map((installment) => (
                <tr key={installment.index}>
                  <td>{installment.index}</td>
                  <td>{formatIsoDate(installment.dueDate)}</td>
                  <td>
                    <Money amount={installment.amount} asset={asset} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {position ? (
        <Card title="Acuerdo original">
          <p>
            Huella <code className="fingerprint">{position.agreementHash}</code>
          </p>
          <button
            type="button"
            className="button"
            onClick={() => void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })}
          >
            Ver documento
          </button>
          {auth?.address === position.holderAddress ? (
            <Link className="button" to={`/positions/${position.id}`}>
              Ver posición
            </Link>
          ) : null}
        </Card>
      ) : (
        <p className="muted">El estado actual de la posición no está disponible para esta cuenta. La solicitud histórica sigue visible.</p>
      )}
      <ErrorNote error={error} />
      <div className="button-row">
        {request.allowedActions.includes("ACCEPT") ? (
          <button type="button" className="button primary" data-testid="accept-transfer" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.acceptTransfer(request.id)))}>
            Aceptar cesión
          </button>
        ) : null}
        {request.allowedActions.includes("APPROVE") ? (
          <button type="button" className="button primary" data-testid="approve-transfer" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.approveTransfer(request.id)))}>
            Aprobar
          </button>
        ) : null}
        {request.allowedActions.includes("REJECT") ? (
          <button type="button" className="button danger" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.rejectTransfer(request.id)))}>
            Rechazar
          </button>
        ) : null}
        {request.allowedActions.includes("CANCEL") ? (
          <button type="button" className="button" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.cancelTransfer(request.id)))}>
            Cancelar solicitud
          </button>
        ) : null}
        {request.allowedActions.includes("START_SETTLEMENT") ? (
          <button
            type="button"
            className="button primary"
            data-testid="start-settlement"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                const walletContext = await ensureAccount();
                const next = await sdk.prepareTransfer(request.id, {
                  walletContext,
                  expectedRevision: request.quote.revision,
                });
                setTx(next);
                setRequest(await sdk.getTransferRequest(request.id));
              })
            }
          >
            {pending ? "Preparando…" : "Preparar liquidación"}
          </button>
        ) : null}
      </div>
      {tx ? (
        <SigningPanel
          session={tx}
          onSession={(next) => {
            setTx(next);
            if (isTerminalTransaction(next.status)) void load().catch((caught) => setLoadError(caught));
          }}
        />
      ) : null}
    </Page>
  );
}
