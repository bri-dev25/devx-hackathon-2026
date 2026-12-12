import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { PaymentQuote, Position, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { Icon } from "../components/icons";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
import {
  ActionBar,
  AddressValue,
  Badge,
  Banner,
  Card,
  ErrorNote,
  Fingerprint,
  Fold,
  Loading,
  Money,
  Page,
  PersonName,
  Progress,
  Row,
  Rows,
} from "../components/ui";
import { Line, Lines, OriginalListing, SectionHead } from "../components/workspace";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { explorerTxUrl } from "../lib/explorer";
import { formatFeeBps, formatRatio } from "../lib/money";
import { positionNeedsAction, propertyView } from "../lib/property";
import { installmentStatus, isTerminalTransaction, positionStatus } from "../lib/status";

/**
 * One contract in full.
 *
 * Identity of the contract, then the money, then the next instalment and the
 * one action it allows. The schedule, the agreement and the identifiers sit in
 * folds: reference material a holder opens occasionally, not on every visit.
 * The action lives in a bar pinned to the bottom so it stays within reach.
 */
export function PositionDetailScreen() {
  const { positionId = "" } = useParams();
  const { sdk, ensureAccount, mode, session: auth } = useApp();
  const { reload } = useWorkspace();
  const { t, locale } = useI18n();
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
  if (!position) return <Loading label={t("loading.contract")} />;

  const property = propertyView(position.propertyReference);
  const status = positionStatus(position.status);
  const needsAction = positionNeedsAction(position, false);
  const idle = !session || isTerminalTransaction(session.status);
  const isHolder = auth?.address === position.holderAddress;
  const canPay = position.allowedActions.includes("PAY_INSTALLMENT") && idle;
  const recent = [...position.payments].reverse().slice(0, 4);

  return (
    <Page
      title={property.name}
      back={
        <Link className="back-link" to="/positions">
          <Icon name="arrowLeft" size={18} />
          {t("positions.title")}
        </Link>
      }
    >
      <div className="detail-chips">
        <span>{property.detail ?? t("property.noDetail")}</span>
        <Badge label={t(status.key)} tone={status.tone} />
        <OriginalListing url={property.originalUrl} />
      </div>

      <div className="quick-row">
        <button
          type="button"
          className="button quiet"
          disabled={pending}
          onClick={() =>
            void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })
          }
        >
          <Icon name="document" size={17} />
          {t("detail.quickDoc")}
        </button>
        <Link className="button quiet" to="/payments">
          <Icon name="pay" size={17} />
          {t("detail.quickPayments")}
        </Link>
      </div>

      {/* The figures this screen exists for, on the deep surface. */}
      <section className="money-panel balance-block">
        <div className="balance-head">
          <strong className="balance-pct">{formatRatio(position.paidAmount, position.totalPrice, locale)}</strong>
          <span className="balance-count">
            {t("card.installmentsPaid", { paid: position.paidInstallments, total: position.totalInstallments })}
          </span>
        </div>
        <Progress paid={position.paidAmount} total={position.totalPrice} tone={needsAction ? "warn" : "good"} />
        <p className="balance-line">
          {t("detail.paidShort")}:{" "}
          <strong>
            <Money amount={position.paidAmount} asset={position.asset} />
          </strong>{" "}
          · {t("detail.remainingShort")}:{" "}
          <strong>
            <Money amount={position.outstandingAmount} asset={position.asset} />
          </strong>
        </p>
      </section>

      {position.nextInstallment ? (
        <div className="next-due">
          <div>
            <span>{t("home.next")}</span>
            <strong>
              <Money amount={position.nextInstallment.amount} asset={position.asset} />
            </strong>
          </div>
          <span className="muted">{formatIsoDate(position.nextInstallment.dueDate, locale)}</span>
        </div>
      ) : null}

      <ErrorNote error={error} />
      {position.pendingTransactionSessionId && !session ? (
        <Banner tone="info" title={t("detail.inProgress")}>
          {t("detail.inProgressBody")}
        </Banner>
      ) : null}

      {quote && idle ? (
        <Card title={t("detail.quote")}>
          <Rows>
            <Row label={t("detail.installment")}>{quote.installmentIndex}</Row>
            <Row label={t("detail.amount")}>
              {/* Exact: this is the figure the person is about to authorise. */}
              <Money amount={quote.amount} asset={quote.asset} exact />
            </Row>
            <Row label={t("detail.asset")}>{quote.asset.symbol}</Row>
            <Row label={t("detail.before")}>
              <Money amount={quote.outstandingBefore} asset={quote.asset} exact />
            </Row>
            <Row label={t("detail.after")}>
              <Money amount={quote.outstandingAfter} asset={quote.asset} exact />
            </Row>
          </Rows>
          <button
            type="button"
            className="button primary block"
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
              setQuote(null);
              void load().catch((caught) => setLoadError(caught));
              void reload();
            }
          }}
        />
      ) : null}

      <section className="stack">
        <SectionHead
          title={t("detail.lastPayments")}
          action={
            <Link className="button quiet" to="/payments">
              {t("detail.allPayments")}
            </Link>
          }
        />
        <div className="card">
          {recent.length === 0 ? <p className="muted">{t("detail.noPayments")}</p> : null}
          <Lines>
            {recent.map((payment) => {
              const link = explorerTxUrl(payment.txHash, mode);
              return (
                <Line
                  key={`${payment.txHash}-${payment.installmentIndex ?? "down"}`}
                  icon="check"
                  tone="good"
                  title={
                    payment.kind === "DOWN_PAYMENT"
                      ? t("payments.downPayment")
                      : t("payments.installmentShort", { n: payment.installmentIndex ?? "" })
                  }
                  body={formatTimestamp(payment.paidAt, locale)}
                >
                  <span className="line-amount">
                    <Money amount={payment.amount} asset={position.asset} />
                  </span>
                  {link ? (
                    <a className="proof-link" href={link} target="_blank" rel="noreferrer noopener">
                      <Icon name="external" size={14} />
                      {t("payments.receipt")}
                    </a>
                  ) : (
                    <span className="proof" title={payment.txHash}>
                      <Icon name="checkCircle" size={14} />
                      {t("payments.receipt")}
                    </span>
                  )}
                </Line>
              );
            })}
          </Lines>
        </div>
      </section>

      <Fold title={t("detail.allInstallments")}>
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
                    <td>{formatIsoDate(installment.dueDate, locale)}</td>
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
      </Fold>

      <Fold title={t("detail.contractData")}>
        <Rows>
          <Row label={t("detail.reference")}>{position.propertyReference}</Row>
          <Row label={t("detail.asset")}>{position.asset.symbol}</Row>
          <Row label={t("detail.fee")}>{formatFeeBps(position.transferFeeBps)}</Row>
          <Row label={t("detail.document")}>
            {position.document.name}
            <small>{position.document.sha256}</small>
          </Row>
          <Row label={t("detail.developer")}>
            <PersonName address={position.developerAddress} />
          </Row>
          <Row label={t("detail.holder")}>
            <PersonName address={position.holderAddress} />
          </Row>
          <Row label={t("detail.token")}>
            <AddressValue value={position.tokenId} />
          </Row>
          <Row label={t("detail.hash")}>
            <Fingerprint value={position.agreementHash} />
          </Row>
        </Rows>
      </Fold>

      {position.allowedActions.includes("CREATE_TRANSFER") ? (
        <div className="quiet-action">
          <Link to={`/positions/${position.id}/transfer/new`} data-testid="request-transfer">
            <Icon name="swap" size={17} />
            {t("detail.transfer")}
          </Link>
        </div>
      ) : null}

      <p className="legal-note">{t("detail.lede")}</p>

      {canPay && !quote && position.nextInstallment && isHolder ? (
        <ActionBar>
          <button
            type="button"
            className="button primary block"
            data-testid="pay-installment"
            disabled={pending}
            onClick={() => void run(async () => setQuote(await sdk.quoteInstallment(position.id)))}
          >
            <Icon name="pay" size={19} />
            {t("detail.payN", { n: position.nextInstallment.index })}
          </button>
        </ActionBar>
      ) : null}
    </Page>
  );
}
