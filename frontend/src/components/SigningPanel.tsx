import { useEffect, useRef, useState } from "react";

import type { TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { formatTimestamp } from "../lib/dates";
import { isTerminalTransaction, signatureRole, transactionStatus } from "../lib/status";
import { AddressValue, Ada, Badge, Banner, Card, ErrorNote, Fingerprint, Money, Row, Rows } from "./ui";
import { useBusy } from "./useBusy";

export function SigningPanel({
  session,
  onSession,
}: {
  session: TransactionSession;
  onSession: (session: TransactionSession) => void;
}) {
  const { sdk, signTx, session: auth } = useApp();
  const { pending, error, run } = useBusy();
  const [local, setLocal] = useState(session);
  const onSessionRef = useRef(onSession);
  onSessionRef.current = onSession;
  const status = transactionStatus(local.status);

  useEffect(() => setLocal(session), [session]);

  useEffect(() => {
    if (isTerminalTransaction(local.status)) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const next = await sdk.getTransactionSession(local.id);
        if (cancelled) return;
        setLocal(next);
        onSessionRef.current(next);
      } catch {
        // A missed poll keeps the last session. The next tick tries again.
      }
    };
    const timer = window.setInterval(() => void tick(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sdk, local.id, local.status]);

  const mine = auth ? local.requiredSignatures.find((item) => item.address === auth.address) : undefined;

  return (
    <Card title="Operación">
      <div className="status-line">
        <Badge label={status.label} tone={status.tone} />
        <span className="muted">Vence {formatTimestamp(local.expiresAt)}</span>
      </div>
      {local.status === "CONFIRMED" ? (
        <Banner tone="good" title="Confirmada">
          El resultado ya está reflejado. Una operación enviada o firmada no se muestra como exitosa antes de esta confirmación.
        </Banner>
      ) : null}
      {local.status === "SUBMITTED" ? (
        <Banner tone="warn" title="Enviada, todavía sin confirmar">
          La red recibió la operación. El saldo y la titularidad se actualizan solo cuando quede confirmada.
        </Banner>
      ) : null}
      {local.status === "SUBMISSION_UNKNOWN" ? (
        <Banner tone="warn" title="Envío incierto">
          No reintentamos esta operación. Seguimos consultando el resultado para no confundirlo con un fallo.
        </Banner>
      ) : null}
      {local.status === "READY" ? (
        <Banner tone="info" title="Firmas completas">
          Falta el envío. Todavía no está confirmada.
        </Banner>
      ) : null}
      {local.error ? <ErrorNote error={local.error} /> : null}
      <Review review={local.review} />
      <h3>Costes de red</h3>
      <Rows>
        <Row label="Comisión de red">
          <Ada lovelace={local.costs.networkFeeLovelace} />
          <small>{local.costs.networkFeeLovelace} lovelace</small>
        </Row>
        <Row label="ADA adicional reservado">
          <Ada lovelace={local.costs.additionalMinAdaLovelace} />
          <small>{local.costs.additionalMinAdaLovelace} lovelace</small>
        </Row>
        <Row label="Garantía de red (colateral)">
          <Ada lovelace={local.costs.collateralLovelace} />
          <small>No es una comisión. {local.costs.collateralLovelace} lovelace</small>
        </Row>
        <Row label="Quien aporta los fondos">
          <AddressValue value={local.feePayerAddress} />
        </Row>
      </Rows>
      <h3>Firmas</h3>
      <ul className="signatures">
        {local.requiredSignatures.map((item) => (
          <li key={item.paymentKeyHash}>
            <Badge label={item.signed ? "Firmada" : "Pendiente"} tone={item.signed ? "good" : "warn"} />
            <span>{signatureRole(item.role)}</span>
            <AddressValue value={item.address} />
          </li>
        ))}
      </ul>
      <ErrorNote error={error} />
      {local.canSign && local.unsignedTxCbor ? (
        <button
          type="button"
          className="button primary"
          data-testid="sign-tx"
          disabled={pending}
          onClick={() =>
            void run(async () => {
              const witnessesCbor = await signTx(local.unsignedTxCbor ?? "");
              const next = await sdk.submitWitnesses({ sessionId: local.id, witnessesCbor });
              setLocal(next);
              onSession(next);
            })
          }
        >
          {pending ? "Firmando…" : "Firmar operación"}
        </button>
      ) : (
        <p className="muted">
          {mine?.signed
            ? "Tu firma ya está registrada. La operación sigue su curso."
            : "Esta billetera no tiene una firma pendiente en esta operación."}
        </p>
      )}
      {local.txHash ? (
        <p className="muted">
          Referencia de envío: <Fingerprint value={local.txHash} />
        </p>
      ) : null}
    </Card>
  );
}

function Review({ review }: { review: TransactionSession["review"] }) {
  if (review.kind === "ACTIVATE_POSITION") {
    return (
      <Rows>
        <Row label="Anticipo">
          <Money amount={review.downPayment} asset={review.asset} />
        </Row>
        <Row label="Saldo después del anticipo">
          <Money amount={review.outstandingAfter} asset={review.asset} />
        </Row>
        <Row label="Huella del acuerdo">
          <Fingerprint value={review.agreementHash} />
        </Row>
        <Row label="Desarrolladora">
          <AddressValue value={review.developerAddress} />
        </Row>
        <Row label="Comprador">
          <AddressValue value={review.buyerAddress} />
        </Row>
      </Rows>
    );
  }
  if (review.kind === "PAY_INSTALLMENT") {
    const payment = review.payment;
    return (
      <Rows>
        <Row label="Cuota">
          {payment.installmentIndex}
        </Row>
        <Row label="Importe">
          <Money amount={payment.amount} asset={payment.asset} />
        </Row>
        <Row label="Destinatario">
          <AddressValue value={payment.recipientAddress} />
        </Row>
        <Row label="Deuda antes">
          <Money amount={payment.outstandingBefore} asset={payment.asset} />
        </Row>
        <Row label="Deuda después">
          <Money amount={payment.outstandingAfter} asset={payment.asset} />
        </Row>
      </Rows>
    );
  }
  const quote = review.quote;
  return (
    <Rows>
      <Row label="Precio de cesión">
        <Money amount={quote.transferPrice} asset={quote.asset} />
      </Row>
      <Row label="Comisión de la desarrolladora">
        <Money amount={quote.developerFee} asset={quote.asset} />
      </Row>
      <Row label="Neto del cedente">
        <Money amount={quote.sellerProceeds} asset={quote.asset} />
      </Row>
      <Row label="Pago del comprador">
        <Money amount={quote.buyerPayment} asset={quote.asset} />
      </Row>
      <Row label="Deuda que se mantiene">
        <Money amount={quote.outstandingAmount} asset={quote.asset} />
      </Row>
      <Row label="Cedente">
        <AddressValue value={review.sellerAddress} />
      </Row>
      <Row label="Nuevo comprador">
        <AddressValue value={review.newBuyerAddress} />
      </Row>
      <Row label="Desarrolladora">
        <AddressValue value={review.developerAddress} />
      </Row>
    </Rows>
  );
}
