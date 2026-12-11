import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { PaymentQuote, Position, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  AddressValue,
  Badge,
  Banner,
  Card,
  ErrorNote,
  Fingerprint,
  Loading,
  Money,
  Page,
  Progress,
  Row,
  Rows,
} from "../components/ui";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { formatFeeBps } from "../lib/money";
import { installmentStatus, isTerminalTransaction, positionStatus } from "../lib/status";

export function PositionDetailScreen() {
  const { positionId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
  const { pending, error, run } = useBusy();
  const [position, setPosition] = useState<Position | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [session, setSession] = useState<TransactionSession | null>(null);

  const load = useCallback(async () => {
    const next = await sdk.getPosition(positionId);
    setPosition(next);
    if (next.pendingTransactionSessionId) {
      setSession(await sdk.getTransactionSession(next.pendingTransactionSessionId));
    }
  }, [positionId, sdk]);

  useEffect(() => {
    let cancelled = false;
    setSession(null);
    setQuote(null);
    load().catch((caught) => {
      if (!cancelled) setLoadError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (loadError) {
    return (
      <Page title="Posición">
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!position) return <Loading />;
  const status = positionStatus(position.status);

  return (
    <Page
      title={position.propertyReference}
      lede="El identificador protege la posición contractual. No es un título de propiedad."
    >
      <div className="status-line">
        <Badge label={status.label} tone={status.tone} />
        <span className="muted">
          {position.paidInstallments} de {position.totalInstallments} cuotas
        </span>
      </div>
      <Card title="Saldo">
        <Progress paid={position.paidAmount} total={position.totalPrice} />
        <div className="metrics">
          <div>
            <span>Capital abonado</span>
            <strong>
              <Money amount={position.paidAmount} asset={position.asset} />
            </strong>
          </div>
          <div>
            <span>Deuda con la desarrolladora</span>
            <strong>
              <Money amount={position.outstandingAmount} asset={position.asset} />
            </strong>
          </div>
          <div>
            <span>Precio contractual</span>
            <strong>
              <Money amount={position.totalPrice} asset={position.asset} />
            </strong>
          </div>
        </div>
      </Card>
      <Card
        title="Acuerdo"
        action={
          <button
            type="button"
            className="button"
            onClick={() => void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })}
          >
            Ver documento
          </button>
        }
      >
        <Rows>
          <Row label="Identificador">
            <AddressValue value={position.tokenId} />
          </Row>
          <Row label="Titular">
            <AddressValue value={position.holderAddress} />
          </Row>
          <Row label="Desarrolladora">
            <AddressValue value={position.developerAddress} />
          </Row>
          <Row label="Comisión de cesión">{formatFeeBps(position.transferFeeBps)}</Row>
          <Row label="Huella del acuerdo">
            <Fingerprint value={position.agreementHash} />
          </Row>
          <Row label="Documento">{position.document.name}</Row>
        </Rows>
      </Card>
      <Card title="Cronograma">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Vencimiento</th>
                <th>Importe</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {position.installments.map((installment) => {
                const installmentTone = installmentStatus(installment.status);
                return (
                  <tr key={installment.index}>
                    <td>{installment.index}</td>
                    <td>{formatIsoDate(installment.dueDate)}</td>
                    <td>
                      <Money amount={installment.amount} asset={position.asset} />
                    </td>
                    <td>
                      <Badge label={installmentTone.label} tone={installmentTone.tone} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Pagos">
        {position.payments.length === 0 ? <p className="muted">Todavía no hay pagos confirmados.</p> : null}
        <ul className="history">
          {position.payments.map((payment) => (
            <li key={payment.txHash}>
              <strong>
                {payment.kind === "DOWN_PAYMENT" ? "Anticipo" : `Cuota ${payment.installmentIndex}`}
              </strong>
              <Money amount={payment.amount} asset={position.asset} />
              <span className="muted">{formatTimestamp(payment.paidAt)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <ErrorNote error={error} />
      {position.pendingTransactionSessionId && !session ? (
        <Banner tone="info" title="Hay un pago en curso">
          Se retoma la misma operación en lugar de crear otra.
        </Banner>
      ) : null}
      <div className="button-row">
        {position.allowedActions.includes("PAY_INSTALLMENT") && (!session || isTerminalTransaction(session.status)) ? (
          <button
            type="button"
            className="button primary"
            data-testid="pay-installment"
            disabled={pending}
            onClick={() => void run(async () => setQuote(await sdk.quoteInstallment(position.id)))}
          >
            Pagar próxima cuota
          </button>
        ) : null}
        {position.allowedActions.includes("CREATE_TRANSFER") ? (
          <Link className="button" to={`/positions/${position.id}/transfer/new`} data-testid="request-transfer">
            Pedir cesión
          </Link>
        ) : null}
      </div>
      {quote && (!session || isTerminalTransaction(session.status)) ? (
        <Card title="Cotización de la cuota">
          <Rows>
            <Row label="Cuota">{quote.installmentIndex}</Row>
            <Row label="Importe">
              <Money amount={quote.amount} asset={quote.asset} />
            </Row>
            <Row label="Destinatario">
              <AddressValue value={quote.recipientAddress} />
            </Row>
            <Row label="Deuda antes">
              <Money amount={quote.outstandingBefore} asset={quote.asset} />
            </Row>
            <Row label="Deuda después">
              <Money amount={quote.outstandingAfter} asset={quote.asset} />
            </Row>
          </Rows>
          <button
            type="button"
            className="button primary"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                const walletContext = await ensureAccount();
                const next = await sdk.prepareInstallmentPayment(position.id, {
                  walletContext,
                  expectedRevision: quote.revision,
                });
                setSession(next);
              })
            }
          >
            {pending ? "Preparando…" : "Preparar pago"}
          </button>
        </Card>
      ) : null}
      {session ? (
        <SigningPanel
          session={session}
          onSession={(next) => {
            setSession(next);
            if (isTerminalTransaction(next.status)) {
              void load().catch((caught) => setLoadError(caught));
            }
          }}
        />
      ) : null}
    </Page>
  );
}
