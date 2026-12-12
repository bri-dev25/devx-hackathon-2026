import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Position, TransactionSession, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { useI18n } from "../i18n/LanguageProvider";
import { Icon } from "../components/icons";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  ActionBar,
  Badge,
  CopyLink,
  ErrorNote,
  Fingerprint,
  Fold,
  Loading,
  Money,
  Page,
  PersonName,
} from "../components/ui";
import { formatIsoDate } from "../lib/dates";
import { sumAmounts } from "../lib/money";
import {
  pendingSignatures,
  transferJourney,
  type JourneyActor,
  type JourneyStep,
} from "../lib/journey";
import { partyName } from "../lib/people";
import { OriginalListing } from "../components/workspace";
import { propertyView } from "../lib/property";
import { isTerminalTransaction, transferStatus } from "../lib/status";
import type { MessageKey } from "../i18n/messages";

const STEP_TITLE: Record<JourneyStep["id"], MessageKey> = {
  PROPOSAL: "journey.step1",
  BUYER: "journey.step2",
  DEVELOPER: "journey.step3",
  SIGNATURES: "journey.step4",
  SETTLED: "journey.step5",
};

const STEP_BODY: Record<JourneyStep["id"], MessageKey> = {
  PROPOSAL: "journey.step1Body",
  BUYER: "journey.step2Body",
  DEVELOPER: "journey.step3Body",
  SIGNATURES: "journey.step4Body",
  SETTLED: "journey.step5Body",
};

/**
 * A transfer, end to end.
 *
 * Two questions dominate the screen, in this order: where is this and who is
 * it waiting for (the journey), and who pays what (the money summary). Both
 * are read straight off the SDK — the journey from the request's own flags and
 * the signatures on the transaction session, the figures from the quote. The
 * screen computes no money of its own.
 */
export function TransferDetailScreen() {
  const { requestId = "" } = useParams();
  const { sdk, ensureAccount, session: auth } = useApp();
  const { reload } = useWorkspace();
  const { t, locale } = useI18n();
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
      <Page title={t("transfer.title")}>
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!request) return <Loading />;

  const status = transferStatus(request.status);
  const quote = request.quote;
  const asset = quote.asset;
  const property = propertyView(request.propertyReference);
  const journey = transferJourney(request, tx, auth?.address ?? null);
  const remaining = quote.remainingInstallments.length;

  /**
   * Who a step is waiting on. The signing step names nobody in particular —
   * it waits on all three parties at once — so it gets its own sentence.
   */
  const waitingLine = (actor: JourneyActor): string => {
    if (actor === "SELLER") return t("journey.waitingOn", { who: partyName(request.sellerAddress).text });
    if (actor === "BUYER") return t("journey.waitingOn", { who: partyName(request.newBuyerAddress).text });
    if (actor === "DEVELOPER") return t("journey.waitingOn", { who: partyName(request.developerAddress).text });
    return t("journey.waitingParties");
  };

  return (
    <Page
      title={t("transfer.title")}
      back={
        <Link className="back-link" to="/transfers">
          <Icon name="arrowLeft" size={18} />
          {t("transfers.title")}
        </Link>
      }
    >
      <div className="detail-chips">
        <Badge label={t(status.key)} tone={status.tone} />
        <span>{property.name}</span>
        <OriginalListing url={property.originalUrl} />
      </div>

      {/* Where the operation is, and who it waits for. */}
      <section className="journey">
        <h2>{t("journey.title")}</h2>
        <ol className="journey-steps">
          {journey.steps.map((step, index) => (
            <li key={step.id} className="journey-step" data-state={step.state}>
              <span className="journey-mark" aria-hidden="true">
                {step.state === "done" ? <Icon name="check" size={15} /> : index + 1}
              </span>
              <div>
                <p className="journey-title">
                  {t(STEP_TITLE[step.id])}
                  <span className="journey-state">
                    {step.state === "done"
                      ? t("journey.done")
                      : step.state === "current"
                        ? t("journey.now")
                        : step.state === "stopped"
                          ? t("journey.stopped")
                          : t("journey.waiting")}
                  </span>
                </p>
                <p className="journey-body">{t(STEP_BODY[step.id])}</p>
                {step.state === "current" ? (
                  <p className="journey-who">
                    {step.yours ? t("journey.yours") : waitingLine(step.actor)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        {journey.stopped ? <p className="legal-note">{t("journey.halted")}</p> : null}
        {tx && pendingSignatures(tx).length > 0 ? (
          <p className="journey-note">
            {pendingSignatures(tx).length === 1
              ? t("sign.pendingOne", { who: t(roleKey(pendingSignatures(tx)[0].role)) })
              : t("sign.pendingMany", { count: pendingSignatures(tx).length })}
          </p>
        ) : null}
      </section>

      {/* Delivery versus payment, as three plain statements. */}
      <section className="dvp">
        <h2>{t("dvp.title")}</h2>

        <div className="dvp-step">
          <span className="dvp-index">1</span>
          <div>
            <div className="dvp-line">
              <h3>{t("dvp.give")}</h3>
              <Money amount={quote.paidAmount} asset={asset} />
            </div>
            <p className="dvp-who">
              <PersonName address={request.sellerAddress} />
            </p>
            <p className="dvp-body">{t("dvp.giveBody")}</p>
          </div>
        </div>

        <div className="dvp-step">
          <span className="dvp-index">2</span>
          <div>
            <div className="dvp-line">
              <h3>{t("dvp.pay")}</h3>
              <strong className="dvp-amount">
                <Money amount={quote.buyerPayment} asset={asset} />
              </strong>
            </div>
            <p className="dvp-who">
              <PersonName address={request.newBuyerAddress} />
            </p>
            <p className="dvp-body">{t("dvp.payBody")}</p>
            <p className="dvp-sub">
              {remaining === 1 ? t("dvp.assumesOne") : t("dvp.assumes", { count: remaining })} ·{" "}
              <Money amount={quote.outstandingAmount} asset={asset} />
            </p>
          </div>
        </div>

        <div className="dvp-step">
          <span className="dvp-index">3</span>
          <div>
            <div className="dvp-line">
              <h3>{t("dvp.fee")}</h3>
              <strong className="dvp-fee">
                <Money amount={quote.developerFee} asset={asset} />
              </strong>
            </div>
            <p className="dvp-who">
              <PersonName address={request.developerAddress} />
            </p>
            <p className="dvp-body">{t("dvp.feeBody")}</p>
          </div>
        </div>

        <dl className="dvp-totals">
          <div>
            <dt>{t("dvp.netLabel")}</dt>
            <dd>
              <Money amount={quote.sellerProceeds} asset={asset} />
            </dd>
          </div>
          <div>
            <dt>{t("dvp.debtLabel")}</dt>
            <dd>
              <Money amount={quote.outstandingAmount} asset={asset} />
            </dd>
          </div>
          <div>
            {/* What taking the contract over costs end to end: what the new
                buyer pays now plus the instalments they take on. Both figures
                come from the quote; the sum is arithmetic, and the caption
                says it leaves network fees out. */}
            <dt>{t("dvp.totalLabel")}</dt>
            <dd>
              <Money amount={sumAmounts([quote.buyerPayment, quote.outstandingAmount])} asset={asset} />
            </dd>
          </div>
        </dl>
        <p className="legal-note">{t("dvp.totalNote")}</p>
        <p className="legal-note">{t("dvp.source")}</p>
      </section>

      {!request.buyerAccepted && request.allowedActions.includes("CANCEL") ? (
        <section className="card">
          <header className="card-head">
            <h2>{t("transfer.link")}</h2>
          </header>
          <CopyLink url={request.shareUrl} body={t("share.transferBody")} next={t("share.transferNext")} />
        </section>
      ) : null}

      <Fold title={t("transfer.continuing")}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("detail.due")}</th>
                <th>{t("detail.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {quote.remainingInstallments.map((installment) => (
                <tr key={installment.index}>
                  <td>{installment.index}</td>
                  <td>{formatIsoDate(installment.dueDate, locale)}</td>
                  <td>
                    <Money amount={installment.amount} asset={asset} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fold>

      {position ? (
        <Fold title={t("transfer.original")}>
          <p>
            {t("transfer.fingerprint")} <Fingerprint value={position.agreementHash} />
          </p>
          <div className="button-row">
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
              {t("detail.viewDoc")}
            </button>
            {auth?.address === position.holderAddress ? (
              <Link className="button quiet" to={`/positions/${position.id}`}>
                {t("transfer.viewPosition")}
              </Link>
            ) : null}
          </div>
        </Fold>
      ) : (
        <p className="muted">{t("transfer.unavailable")}</p>
      )}

      <ErrorNote error={error} />

      {tx ? (
        <SigningPanel
          session={tx}
          onSession={(next) => {
            setTx(next);
            if (isTerminalTransaction(next.status)) {
              void load().catch((caught) => setLoadError(caught));
              void reload();
            }
          }}
        />
      ) : null}

      {request.allowedActions.includes("REJECT") || request.allowedActions.includes("CANCEL") ? (
        <div className="quiet-action">
          {request.allowedActions.includes("REJECT") ? (
            <button
              type="button"
              className="link-button danger"
              disabled={pending}
              onClick={() => void run(async () => { setRequest(await sdk.rejectTransfer(request.id)); await reload(); })}
            >
              {t("transfers.reject")}
            </button>
          ) : null}
          {request.allowedActions.includes("CANCEL") ? (
            <button
              type="button"
              className="link-button"
              disabled={pending}
              onClick={() => void run(async () => { setRequest(await sdk.cancelTransfer(request.id)); await reload(); })}
            >
              {t("transfer.cancel")}
            </button>
          ) : null}
        </div>
      ) : null}

      <PrimaryAction
        request={request}
        pending={pending}
        onAccept={() => void run(async () => { setRequest(await sdk.acceptTransfer(request.id)); await reload(); })}
        onApprove={() => void run(async () => { setRequest(await sdk.approveTransfer(request.id)); await reload(); })}
        onStart={() =>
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
      />
    </Page>
  );
}

/**
 * One primary action, pinned to the bottom. Which one it is follows the order
 * the protocol allows: accept, then approve, then settle. Signing itself has
 * its own panel, so it is deliberately not duplicated here.
 */
function PrimaryAction({
  request,
  pending,
  onAccept,
  onApprove,
  onStart,
}: {
  request: TransferRequest;
  pending: boolean;
  onAccept: () => void;
  onApprove: () => void;
  onStart: () => void;
}) {
  const { t } = useI18n();
  const allowed = request.allowedActions;

  if (allowed.includes("ACCEPT")) {
    return (
      <ActionBar>
        <button
          type="button"
          className="button primary block"
          data-testid="accept-transfer"
          disabled={pending}
          onClick={onAccept}
        >
          <Icon name="check" size={19} />
          {t("transfer.accept")}
        </button>
      </ActionBar>
    );
  }
  if (allowed.includes("APPROVE")) {
    return (
      <ActionBar>
        <button
          type="button"
          className="button primary block"
          data-testid="approve-transfer"
          disabled={pending}
          onClick={onApprove}
        >
          <Icon name="check" size={19} />
          {t("transfers.approve")}
        </button>
      </ActionBar>
    );
  }
  if (allowed.includes("START_SETTLEMENT")) {
    return (
      <ActionBar>
        <button
          type="button"
          className="button primary block"
          data-testid="start-settlement"
          disabled={pending}
          onClick={onStart}
        >
          <Icon name="swap" size={19} />
          {pending ? t("detail.preparing") : t("transfer.prepare")}
        </button>
      </ActionBar>
    );
  }
  return null;
}

function roleKey(role: "DEVELOPER" | "BUYER" | "SELLER"): MessageKey {
  if (role === "DEVELOPER") return "role.developer";
  if (role === "SELLER") return "transfer.seller";
  return "transfer.newBuyer";
}
