import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { PaymentQuote, Position, TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { actorByAddress } from "../demo/actors";
import { SigningPanel } from "../components/SigningPanel";
import { DeveloperRow } from "../components/PropertyCard";
import { useBusy } from "../components/useBusy";
import { Badge, Banner, ErrorNote, Loading, Modal, formatMoney } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { formatIsoDate } from "../lib/dates";
import { formatRatio, ratioPercent } from "../lib/money";
import { installmentStatus, isTerminalTransaction } from "../lib/status";
import { isChainTxHash, preprodExplorerUrl, propertyLook, shortAddress } from "../presentation/propertyLook";

export function PositionDetailScreen() {
  const { positionId = "" } = useParams();
  const { sdk, ensureAccount } = useApp();
  const { t, fill, locale } = useI18n();
  const { pending, error, run } = useBusy();
  const [position, setPosition] = useState<Position | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [session, setSession] = useState<TransactionSession | null>(null);
  const [sheet, setSheet] = useState<"contract" | "plan" | "contact" | null>(null);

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
      <section className="page">
        <h1>{t.positions.title}</h1>
        <ErrorNote error={loadError} />
      </section>
    );
  }
  if (!position) return <Loading />;

  const look = propertyLook(position.propertyReference);
  const developer = actorByAddress(position.developerAddress);
  const developerName = developer ? t.actors[developer.id].name : shortAddress(position.developerAddress);
  const delivery = position.installments[position.installments.length - 1]?.dueDate ?? null;
  const paidCount = position.paidInstallments;
  const recent = position.installments.slice(Math.max(0, paidCount - 3), paidCount + 1);
  const canPay = position.allowedActions.includes("PAY_INSTALLMENT") && (!session || isTerminalTransaction(session.status));
  const nextInstallment = position.nextInstallment;
  const asset = position.asset;

  return (
    <section className={`page${canPay ? " has-pay" : ""}`}>
      <Link className="back-link" to="/positions">
        {t.detail.back}
      </Link>
      <h1>{position.propertyReference}</h1>
      <div className="chips" style={{ marginTop: "0.7rem" }}>
        <SpecChips reference={position.propertyReference} delivery={delivery} />
        <span className="chip good">{t.pills.verified}</span>
      </div>
      <div className="quick-row">
        <button type="button" className="button" onClick={() => setSheet("contract")}>
          {t.detail.contract}
        </button>
        <button type="button" className="button" onClick={() => setSheet("plan")}>
          {t.detail.plans}
        </button>
        <button type="button" className="button" onClick={() => setSheet("contact")}>
          {t.detail.contact}
        </button>
      </div>

      <div className="progress-block">
        <div className="progress-hero">
          <span className="pct">{formatRatio(position.paidAmount, position.totalPrice, locale)}</span>
          <strong>
            {fill(t.specs.installments, { paid: position.paidInstallments, total: position.totalInstallments })}
          </strong>
        </div>
        <div className="progress good" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratioPercent(position.paidAmount, position.totalPrice))} aria-label={t.positions.contributed}>
          <span style={{ width: `${ratioPercent(position.paidAmount, position.totalPrice)}%` }} />
        </div>
        <p className="lede">
          {fill(t.detail.paidLine, {
            paid: formatMoney(position.paidAmount, asset, locale),
            remaining: formatMoney(position.outstandingAmount, asset, locale),
          })}
        </p>
      </div>

      <section className="section">
        <h2>{t.detail.location}</h2>
        <div className="location-line">
          <p>{look.address ?? position.propertyReference}</p>
          {look.mapsHref ? (
            <a href={look.mapsHref} target="_blank" rel="noreferrer">
              {t.detail.seeMap}
            </a>
          ) : null}
        </div>
        {look.embedUrl ? (
          <div className="map-frame">
            <iframe title={t.detail.location} src={look.embedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        ) : null}
        <p className="muted">{t.detail.mapNote}</p>
      </section>

      <section className="section">
        <h2>{t.detail.recent}</h2>
        <ul className="hair-list">
          {recent.map((installment) => {
            const tone = installmentStatus(installment.status);
            return (
              <li key={installment.index} className="installment-row">
                <div>
                  <strong>{fill(t.detail.installmentN, { n: installment.index })}</strong>
                  <div className="muted">{formatIsoDate(installment.dueDate, locale)}</div>
                  {installment.status === "PAID" && installment.txHash ? (
                    <details className="receipt">
                      <summary>
                        <span className="badge" data-tone="good">
                          {t.detail.receipt}
                        </span>
                      </summary>
                      <p className="muted">{t.detail.receiptTitle}</p>
                      <p className="mono">{installment.txHash}</p>
                      {isChainTxHash(installment.txHash) ? (
                        <p>
                          <a href={preprodExplorerUrl(installment.txHash)} target="_blank" rel="noreferrer">
                            {t.detail.explorer}
                          </a>
                        </p>
                      ) : (
                        <p className="muted">{t.detail.receiptDemo}</p>
                      )}
                    </details>
                  ) : (
                    <Badge label={t.status.installment[installment.status]} tone={tone.tone} />
                  )}
                </div>
                <div className="amount">{formatMoney(installment.amount, asset, locale)}</div>
              </li>
            );
          })}
        </ul>
      </section>

      <DeveloperRow name={developerName} address={developer ? undefined : shortAddress(position.developerAddress)} />

      <ErrorNote error={error} />
      {position.pendingTransactionSessionId && !session ? (
        <Banner tone="info" title={t.signing.submittedTitle}>
          {t.signing.submitted}
        </Banner>
      ) : null}

      {position.allowedActions.includes("CREATE_TRANSFER") ? (
        <Link className="button ghost" to={`/positions/${position.id}/transfer/new`} data-testid="request-transfer">
          {t.detail.requestTransfer}
        </Link>
      ) : null}

      {quote && canPay ? (
        <section className="section">
          <h2>{t.detail.quoteTitle}</h2>
          <p>
            {fill(t.detail.quoteLine, {
              n: quote.installmentIndex,
              amount: formatMoney(quote.amount, quote.asset, locale),
              before: formatMoney(quote.outstandingBefore, quote.asset, locale),
              after: formatMoney(quote.outstandingAfter, quote.asset, locale),
            })}
          </p>
          <p className="muted">
            {t.detail.recipient}: {quote.recipientAddress}
          </p>
        </section>
      ) : null}

      {canPay && nextInstallment ? (
        <div className="pay-bar">
          <button
            type="button"
            className="button primary block"
            data-testid="pay-installment"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                if (!quote) {
                  setQuote(await sdk.quoteInstallment(position.id));
                  return;
                }
                const walletContext = await ensureAccount();
                const next = await sdk.prepareInstallmentPayment(position.id, {
                  walletContext,
                  expectedRevision: quote.revision,
                });
                setSession(next);
              })
            }
          >
            {pending
              ? t.detail.preparing
              : quote
                ? t.detail.prepare
                : fill(t.detail.pay, {
                    n: nextInstallment.index,
                    amount: formatMoney(nextInstallment.amount, asset, locale),
                  })}
          </button>
        </div>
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

      {sheet === "contract" ? (
        <Modal title={t.detail.contractTitle} onClose={() => setSheet(null)}>
          <p>
            {t.detail.document}: {position.document.name}
          </p>
          <p className="mono">{position.document.sha256}</p>
          <p>
            {t.detail.agreement}
            <br />
            <span className="mono">{position.agreementHash}</span>
          </p>
          <p className="muted">{t.detail.hashNote}</p>
          <button
            type="button"
            className="button primary"
            onClick={() =>
              void run(async () => {
                window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
              })
            }
          >
            {t.detail.openDocument}
          </button>
        </Modal>
      ) : null}
      {sheet === "plan" ? (
        <Modal title={t.detail.planTitle} onClose={() => setSheet(null)}>
          <img src={look.plan} alt="" />
          <p className="muted">{t.detail.planCaption}</p>
        </Modal>
      ) : null}
      {sheet === "contact" ? (
        <Modal title={t.detail.contactTitle} onClose={() => setSheet(null)}>
          <p>{t.detail.contactBody}</p>
          <p className="mono">{position.developerAddress}</p>
          <CopyIdentity value={position.developerAddress} />
        </Modal>
      ) : null}
    </section>
  );
}

function SpecChips({ reference, delivery }: { reference: string; delivery: string | null }) {
  const { t, fill, locale } = useI18n();
  const look = propertyLook(reference);
  return (
    <>
      {look.neighborhood && look.city ? <span className="chip neutral">{fill(t.specs.place, { neighborhood: look.neighborhood, city: look.city })}</span> : null}
      {delivery ? <span className="chip neutral">{fill(t.specs.delivery, { when: formatIsoDate(delivery, locale) })}</span> : null}
      {look.rooms ? <span className="chip neutral">{fill(t.specs.rooms, { count: look.rooms })}</span> : null}
      {look.floor ? <span className="chip neutral">{fill(t.specs.floor, { floor: look.floor })}</span> : null}
    </>
  );
}

function CopyIdentity({ value }: { value: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        });
      }}
    >
      {copied ? t.detail.copied : t.detail.copyAddress}
    </button>
  );
}
