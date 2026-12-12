import { useEffect, useRef, useState } from "react";

import type { TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { Icon } from "./icons";
import { explorerTxUrl } from "../lib/explorer";
import { useI18n } from "../i18n/LanguageProvider";
import { formatTimestamp } from "../lib/dates";
import { isTerminalTransaction, signatureRole, transactionStatus } from "../lib/status";
import { Ada, Badge, Banner, Card, ErrorNote, Fingerprint, Money, PersonName, Row, Rows } from "./ui";
import { useBusy } from "./useBusy";

export function SigningPanel({
  session,
  onSession,
}: {
  session: TransactionSession;
  onSession: (session: TransactionSession) => void;
}) {
  const { sdk, signTx, session: auth, mode } = useApp();
  const { t } = useI18n();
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
    <Card title={t("sign.title")}>
      <div className="status-line">
        <Badge label={t(status.key)} tone={status.tone} />
        <span className="muted">{t("sign.expires", { when: formatTimestamp(local.expiresAt) })}</span>
      </div>
      {local.status === "CONFIRMED" ? (
        <Banner tone="good" title={t("sign.confirmed")}>
          {t("sign.confirmedBody")}
        </Banner>
      ) : null}
      {local.status === "SUBMITTED" ? (
        <Banner tone="warn" title={t("sign.submitted")}>
          {t("sign.submittedBody")}
        </Banner>
      ) : null}
      {local.status === "SUBMISSION_UNKNOWN" ? (
        <Banner tone="warn" title={t("sign.unknown")}>
          {t("sign.unknownBody")}
        </Banner>
      ) : null}
      {local.status === "READY" ? (
        <Banner tone="info" title={t("sign.ready")}>
          {t("sign.readyBody")}
        </Banner>
      ) : null}
      {local.error ? <ErrorNote error={local.error} /> : null}
      <Review review={local.review} />
      <h3>{t("sign.costs")}</h3>
      <Rows>
        <Row label={t("sign.networkFee")}>
          <Ada lovelace={local.costs.networkFeeLovelace} />
          <small>{local.costs.networkFeeLovelace} lovelace</small>
        </Row>
        <Row label={t("sign.minAda")}>
          <Ada lovelace={local.costs.additionalMinAdaLovelace} />
          <small>{local.costs.additionalMinAdaLovelace} lovelace</small>
        </Row>
        <Row label={t("sign.collateral")}>
          <Ada lovelace={local.costs.collateralLovelace} />
          <small>{t("sign.collateralNote", { amount: local.costs.collateralLovelace })}</small>
        </Row>
        <Row label={t("sign.feePayer")}>
          <PersonName address={local.feePayerAddress} />
        </Row>
      </Rows>
      <h3>{t("sign.signatures")}</h3>
      <ul className="signatures">
        {local.requiredSignatures.map((item) => (
          <li key={item.paymentKeyHash}>
            <Badge label={item.signed ? t("sign.signed") : t("sign.pending")} tone={item.signed ? "good" : "warn"} />
            <span>{t(signatureRole(item.role))}</span>
            <PersonName address={item.address} />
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
          {pending ? t("sign.signing") : t("sign.sign")}
        </button>
      ) : (
        <p className="muted">
          {mine?.signed ? t("sign.already") : t("sign.none")}
        </p>
      )}
      {local.txHash ? (
        <p className="muted">
          {t("sign.tx")}: <Fingerprint value={local.txHash} />{" "}
          {explorerTxUrl(local.txHash, mode) ? (
            <a
              className="proof-link"
              href={explorerTxUrl(local.txHash, mode) ?? undefined}
              target="_blank"
              rel="noreferrer noopener"
              data-testid="explorer-link"
            >
              <Icon name="external" size={14} />
              {t("sign.explorer")}
            </a>
          ) : (
            <span className="origin-missing">{t("sign.explorerDemo")}</span>
          )}
        </p>
      ) : null}
    </Card>
  );
}

function Review({ review }: { review: TransactionSession["review"] }) {
  const { t } = useI18n();
  if (review.kind === "ACTIVATE_POSITION") {
    return (
      <Rows>
        <Row label={t("sign.down")}>
          <Money amount={review.downPayment} asset={review.asset} />
        </Row>
        <Row label={t("sign.afterDown")}>
          <Money amount={review.outstandingAfter} asset={review.asset} />
        </Row>
        <Row label={t("detail.hash")}>
          <Fingerprint value={review.agreementHash} />
        </Row>
        <Row label={t("detail.developer")}>
          <PersonName address={review.developerAddress} />
        </Row>
        <Row label={t("offer.buyer")}>
          <PersonName address={review.buyerAddress} />
        </Row>
      </Rows>
    );
  }
  if (review.kind === "PAY_INSTALLMENT") {
    const payment = review.payment;
    return (
      <Rows>
        <Row label={t("detail.installment")}>
          {payment.installmentIndex}
        </Row>
        <Row label={t("detail.amount")}>
          <Money amount={payment.amount} asset={payment.asset} />
        </Row>
        <Row label={t("detail.recipient")}>
          <PersonName address={payment.recipientAddress} />
        </Row>
        <Row label={t("detail.before")}>
          <Money amount={payment.outstandingBefore} asset={payment.asset} />
        </Row>
        <Row label={t("detail.after")}>
          <Money amount={payment.outstandingAfter} asset={payment.asset} />
        </Row>
      </Rows>
    );
  }
  const quote = review.quote;
  return (
    <Rows>
      <Row label={t("sign.transferPrice")}>
        <Money amount={quote.transferPrice} asset={quote.asset} />
      </Row>
      <Row label={t("transfer.devFee")}>
        <Money amount={quote.developerFee} asset={quote.asset} />
      </Row>
      <Row label={t("transfer.sellerNet")}>
        <Money amount={quote.sellerProceeds} asset={quote.asset} />
      </Row>
      <Row label={t("transfer.buyerPays")}>
        <Money amount={quote.buyerPayment} asset={quote.asset} />
      </Row>
      <Row label={t("transfer.debtStays")}>
        <Money amount={quote.outstandingAmount} asset={quote.asset} />
      </Row>
      <Row label={t("transfer.seller")}>
        <PersonName address={review.sellerAddress} />
      </Row>
      <Row label={t("transfer.newBuyer")}>
        <PersonName address={review.newBuyerAddress} />
      </Row>
      <Row label={t("detail.developer")}>
        <PersonName address={review.developerAddress} />
      </Row>
    </Rows>
  );
}
