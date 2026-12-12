import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { PaymentQuote, Position, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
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
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { formatFeeBps, formatRatio } from "../lib/money";
import {
  copy,
  mapsEmbedSrc,
  mapsExternalHref,
  positionNeedsAction,
  propertyProfile,
} from "../lib/properties";
import { installmentStatus, isTerminalTransaction, positionStatus } from "../lib/status";

/**
 * One contract in full.
 *
 * Ordered the way the reference design is: identity of the building, then one
 * block of progress figures, then where it is being built, then the last few
 * instalments. The schedule, the agreement and the identifiers sit in folds,
 * because they are reference material a holder opens occasionally — not every
 * visit. The single action lives in a bar pinned to the bottom of the screen,
 * so it is reachable with a thumb and never scrolls away.
 */
export function PositionDetailScreen() {
  const { positionId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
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
  if (!position) return <Loading />;

  const status = positionStatus(position.status);
  const needsAction = positionNeedsAction(position, false);
  const profile = propertyProfile(position.propertyReference);
  const idle = !session || isTerminalTransaction(session.status);
  const canPay = position.allowedActions.includes("PAY_INSTALLMENT") && idle;
  const recent = [...position.payments].reverse().slice(0, 3);

  return (
    <Page
      title={profile.name}
      back={
        <Link className="back-link" to="/positions">
          <Icon name="arrowLeft" size={18} />
          {t("positions.title")}
        </Link>
      }
    >
      <div className="detail-chips">
        <span>{copy(locale, profile.specs)}</span>
        <span>{copy(locale, profile.delivery)}</span>
        <Badge label={t(status.key)} tone={status.tone} />
      </div>

      <div className="quick-row">
        <button
          type="button"
          className="button quiet"
          onClick={() =>
            void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })
          }
        >
          <Icon name="document" size={17} />
          {t("detail.quickDoc")}
        </button>
        <a className="button quiet" href={profile.listingUrl} target="_blank" rel="noreferrer">
          <Icon name="building" size={17} />
          {t("detail.quickListing")}
        </a>
        <a className="button quiet" href="#ubicacion">
          <Icon name="pin" size={17} />
          {t("detail.quickMap")}
        </a>
      </div>

      {/* The figures this screen exists for, on the deep surface so they read
          as money rather than as another row of the page. */}
      <section className="money-panel balance-block">
        <div className="balance-head">
          <strong className="balance-pct">{formatRatio(position.paidAmount, position.totalPrice, locale)}</strong>
          <span className="balance-count">
            {t("pill.installments", { paid: position.paidInstallments, total: position.totalInstallments })}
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
              void load().catch((caught) => setLoadError(caught));
            }
          }}
        />
      ) : null}

      {/* Where it is being built. Compact: an address, a map, a link out. */}
      <section className="place" id="ubicacion">
        <div className="place-head">
          <span className="place-address">
            <Icon name="pin" size={18} />
            {profile.street}
          </span>
          <a href={mapsExternalHref(profile.mapsQuery)} target="_blank" rel="noreferrer">
            {t("detail.seeMap")}
          </a>
        </div>
        <div className="map-frame">
          <iframe
            title={t("map.title")}
            src={mapsEmbedSrc(profile.mapsQuery)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            data-testid="location-map"
          />
        </div>
      </section>

      <section className="history-block">
        <h2>{t("detail.lastPayments")}</h2>
        {recent.length === 0 ? <p className="muted">{t("detail.noPayments")}</p> : null}
        <ul className="history">
          {recent.map((payment) => (
            <li key={payment.txHash}>
              <div>
                <strong>
                  {payment.kind === "DOWN_PAYMENT"
                    ? t("detail.downPayment")
                    : t("detail.installmentN", { n: payment.installmentIndex ?? "" })}{" "}
                  · {formatTimestamp(payment.paidAt, locale)}
                </strong>
                <span className="receipt" title={payment.txHash}>
                  <Icon name="checkCircle" size={14} />
                  {t("detail.receipt")}
                </span>
              </div>
              <Money amount={payment.amount} asset={position.asset} />
            </li>
          ))}
        </ul>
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
          <Row label={t("plan.listed")}>{copy(locale, profile.listed)}</Row>
          <Row label={t("detail.fee")}>{formatFeeBps(position.transferFeeBps)}</Row>
          <Row label={t("detail.document")}>{position.document.name}</Row>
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

      {canPay && !quote && position.nextInstallment ? (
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
