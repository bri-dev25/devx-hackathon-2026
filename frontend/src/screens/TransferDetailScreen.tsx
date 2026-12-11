import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Position, TransactionSession, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { actorByAddress } from "../demo/actors";
import { shortAddress } from "../presentation/propertyLook";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import { CopyLink, ErrorNote, Loading, formatMoney } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { formatIsoDate } from "../lib/dates";
import { isTerminalTransaction } from "../lib/status";

const SIGN_ORDER = ["SELLER", "DEVELOPER", "BUYER"] as const;

function Party({ label, address }: { label: string; address: string }) {
  const { t } = useI18n();
  const actor = actorByAddress(address);
  return (
    <p>
      <span className="party">
      {label}: <strong>{actor ? t.actors[actor.id].name : shortAddress(address)}</strong>
      <small className="mono">{address}</small>
      </span>
    </p>
  );
}

export function TransferDetailScreen() {
  const { requestId = "" } = useParams();
  const { sdk, ensureAccount, session: auth } = useApp();
  const { t, fill, locale } = useI18n();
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
      <section className="page">
        <h1>{t.transfer.title}</h1>
        <ErrorNote error={loadError} />
      </section>
    );
  }
  if (!request) return <Loading />;
  const asset = request.quote.asset;
  const amount = formatMoney(request.quote.buyerPayment, asset, locale);
  const signatures = [...(tx?.requiredSignatures ?? [])].sort(
    (left, right) => SIGN_ORDER.indexOf(left.role) - SIGN_ORDER.indexOf(right.role),
  );
  const checklist = signatures.length
    ? signatures
    : SIGN_ORDER.map((role) => ({
        role,
        signed: false,
        address: role === "SELLER" ? request.sellerAddress : role === "DEVELOPER" ? request.developerAddress : request.newBuyerAddress,
        paymentKeyHash: role,
      }));

  return (
    <section className="page">
      {request.developerApproved ? <p className="chip good">{t.transfer.approved}</p> : <p className="chip warn">{t.status.transfer[request.status]}</p>}
      <header className="page-head">
        <div>
          <h1>{t.transfer.title}</h1>
          <p className="lede">{request.propertyReference}</p>
        </div>
      </header>

      <section className="section">
        <h2>{t.transfer.deliver}</h2>
        <p>
          {t.transfer.paid}: {formatMoney(request.quote.paidAmount, asset, locale)}
        </p>
        <p>
          {t.transfer.debt}: {formatMoney(request.quote.outstandingAmount, asset, locale)}
        </p>
        <Party label={t.transfers.seller} address={request.sellerAddress} />
      </section>
      <section className="section">
        <h2>{t.transfer.pay}</h2>
        <p className="paid-figure">
          <strong className="display-num">{formatMoney(request.quote.buyerPayment, asset, locale)}</strong>
        </p>
        <Party label={t.transfers.buyer} address={request.newBuyerAddress} />
      </section>
      <section className="section">
        <h2>{t.transfer.commission}</h2>
        <p className="display-num">{formatMoney(request.quote.developerFee, asset, locale)}</p>
        <p className="muted">{t.transfer.autoFee}</p>
        <p className="muted">
          {t.transfer.net}: {formatMoney(request.quote.sellerProceeds, asset, locale)}
        </p>
      </section>

      <section className="section">
        <h2>{t.transfer.signs}</h2>
        <ul className="check-list">
          {checklist.map((item) => (
            <li key={item.paymentKeyHash}>
              <span className={item.signed ? "check on" : "check"} aria-hidden="true">
                {item.signed ? "✓" : ""}
              </span>
              <span>{t.status.role[item.role]}</span>
              <span className="muted">{item.signed ? t.signing.signed : t.signing.pending}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <details>
          <summary>
            <h2>{t.transfer.continues}</h2>
          </summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t.transfer.due}</th>
                <th>{t.transfer.amount}</th>
              </tr>
            </thead>
            <tbody>
              {request.quote.remainingInstallments.map((installment) => (
                <tr key={installment.index}>
                  <td>{installment.index}</td>
                  <td>{formatIsoDate(installment.dueDate, locale)}</td>
                  <td>{formatMoney(installment.amount, asset, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
      </section>

      <section className="section">
        <h2>{t.transfer.link}</h2>
        <CopyLink url={request.shareUrl} />
        <p className="muted">{t.transfer.linkHint}</p>
      </section>

      {position ? (
        <section className="section">
          <h2>{t.transfer.original}</h2>
          <p className="mono">{position.agreementHash}</p>
          <div className="button-row">
            <button
              type="button"
              className="button"
              onClick={() =>
                void run(async () => {
                  window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
                })
              }
            >
              {t.transfer.viewDoc}
            </button>
            {auth?.address === position.holderAddress ? (
              <Link className="button" to={`/positions/${position.id}`}>
                {t.transfer.viewPosition}
              </Link>
            ) : null}
          </div>
        </section>
      ) : (
        <p className="muted">{t.transfer.noPosition}</p>
      )}

      <ErrorNote error={error} />
      <div className="button-row">
        {request.allowedActions.includes("ACCEPT") ? (
          <button
            type="button"
            className="button primary block"
            data-testid="accept-transfer"
            disabled={pending}
            onClick={() => void run(async () => setRequest(await sdk.acceptTransfer(request.id)))}
          >
            {t.transfer.accept}
          </button>
        ) : null}
        {request.allowedActions.includes("REJECT") ? (
          <button type="button" className="button" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.rejectTransfer(request.id)))}>
            {t.transfer.reject}
          </button>
        ) : null}
        {request.allowedActions.includes("APPROVE") ? (
          <button
            type="button"
            className="button primary"
            data-testid="approve-transfer"
            disabled={pending}
            onClick={() => void run(async () => setRequest(await sdk.approveTransfer(request.id)))}
          >
            {t.transfer.approve}
          </button>
        ) : null}
        {request.allowedActions.includes("CANCEL") ? (
          <button type="button" className="button" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.cancelTransfer(request.id)))}>
            {t.transfer.cancel}
          </button>
        ) : null}
      </div>
      {request.allowedActions.includes("START_SETTLEMENT") ? (
        <div className="pay-bar">
          <button
            type="button"
            className="button primary block"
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
            {pending ? t.transfer.preparing : fill(t.transfer.close, { amount })}
          </button>
        </div>
      ) : null}
      {tx ? (
        <SigningPanel
          session={tx}
          signLabel={fill(t.transfer.signClose, { amount })}
          onSession={(next) => {
            setTx(next);
            if (isTerminalTransaction(next.status)) void load().catch((caught) => setLoadError(caught));
          }}
        />
      ) : null}
    </section>
  );
}
