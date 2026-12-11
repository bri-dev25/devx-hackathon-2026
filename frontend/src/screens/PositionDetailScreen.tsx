import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { PaymentQuote, Position, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { LocationMap } from "../components/LocationMap";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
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
import { positionNeedsAction } from "../lib/properties";
import { installmentStatus, isTerminalTransaction, positionStatus } from "../lib/status";

export function PositionDetailScreen() {
  const { positionId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
  const { t } = useI18n();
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
      <Page title={t("positions.title")}>
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!position) return <Loading />;
  const status = positionStatus(position.status);
  const needsAction = positionNeedsAction(position, false);

  return (
    <Page title={position.propertyReference} lede={t("detail.lede")}>
      <div className="status-line">
        <Badge label={t(status.key)} tone={status.tone} />
        <span className="muted">
          {t("pill.installments", { paid: position.paidInstallments, total: position.totalInstallments })}
        </span>
      </div>
      <LocationMap reference={position.propertyReference} />
      <Card title={t("detail.balance")}>
        <Progress paid={position.paidAmount} total={position.totalPrice} tone={needsAction ? "warn" : "good"} />
        <div className="metrics">
          <div>
            <span>{t("detail.paid")}</span>
            <strong>
              <Money amount={position.paidAmount} asset={position.asset} />
            </strong>
          </div>
          <div>
            <span>{t("detail.debt")}</span>
            <strong>
              <Money amount={position.outstandingAmount} asset={position.asset} />
            </strong>
          </div>
          <div>
            <span>{t("detail.price")}</span>
            <strong>
              <Money amount={position.totalPrice} asset={position.asset} />
            </strong>
          </div>
        </div>
      </Card>
      <Card
        title={t("detail.agreement")}
        action={
          <button
            type="button"
            className="button"
            onClick={() => void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })}
          >
            {t("detail.viewDoc")}
          </button>
        }
      >
        <Rows>
          <Row label={t("detail.token")}>
            <AddressValue value={position.tokenId} />
          </Row>
          <Row label={t("detail.holder")}>
            <AddressValue value={position.holderAddress} />
          </Row>
          <Row label={t("detail.developer")}>
            <AddressValue value={position.developerAddress} />
          </Row>
          <Row label={t("detail.fee")}>{formatFeeBps(position.transferFeeBps)}</Row>
          <Row label={t("detail.hash")}>
            <Fingerprint value={position.agreementHash} />
          </Row>
          <Row label={t("detail.document")}>{position.document.name}</Row>
        </Rows>
      </Card>
      <Card title={t("detail.schedule")}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("detail.due")}</th>
                <th>{t("detail.amount")}</th>
                <th>{t("detail.state")}</th>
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
                      <Badge label={t(installmentTone.key)} tone={installmentTone.tone} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={t("detail.payments")}>
        {position.payments.length === 0 ? <p className="muted">{t("detail.noPayments")}</p> : null}
        <ul className="history">
          {position.payments.map((payment) => (
            <li key={payment.txHash}>
              <strong>
                {payment.kind === "DOWN_PAYMENT" ? t("detail.downPayment") : t("detail.installmentN", { n: payment.installmentIndex ?? "" })}
              </strong>
              <Money amount={payment.amount} asset={position.asset} />
              <span className="muted">{formatTimestamp(payment.paidAt)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <ErrorNote error={error} />
      {position.pendingTransactionSessionId && !session ? (
        <Banner tone="info" title={t("detail.inProgress")}>
          {t("detail.inProgressBody")}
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
            {t("detail.pay")}
          </button>
        ) : null}
        {position.allowedActions.includes("CREATE_TRANSFER") ? (
          <Link className="button" to={`/positions/${position.id}/transfer/new`} data-testid="request-transfer">
            {t("detail.transfer")}
          </Link>
        ) : null}
      </div>
      {quote && (!session || isTerminalTransaction(session.status)) ? (
        <Card title={t("detail.quote")}>
          <Rows>
            <Row label={t("detail.installment")}>{quote.installmentIndex}</Row>
            <Row label={t("detail.amount")}>
              <Money amount={quote.amount} asset={quote.asset} />
            </Row>
            <Row label={t("detail.recipient")}>
              <AddressValue value={quote.recipientAddress} />
            </Row>
            <Row label={t("detail.before")}>
              <Money amount={quote.outstandingBefore} asset={quote.asset} />
            </Row>
            <Row label={t("detail.after")}>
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
            {pending ? t("detail.preparing") : t("detail.prepare")}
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
