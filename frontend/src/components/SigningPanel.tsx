import { useEffect, useRef, useState } from "react";

import type { TransactionSession } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/I18nProvider";
import { formatTimestamp } from "../lib/dates";
import { isTerminalTransaction } from "../lib/status";
import { Ada, AddressValue, Badge, Banner, Card, ErrorNote, Fingerprint, Money, Row, Rows } from "./ui";
import { useBusy } from "./useBusy";

export function SigningPanel({
  session,
  onSession,
  signLabel,
}: {
  session: TransactionSession;
  onSession: (session: TransactionSession) => void;
  signLabel?: string;
}) {
  const { sdk, signTx, session: auth } = useApp();
  const { t, fill, locale } = useI18n();
  const { pending, error, run } = useBusy();
  const [local, setLocal] = useState(session);
  const onSessionRef = useRef(onSession);
  onSessionRef.current = onSession;
  const status = t.status.transaction[local.status];
  const tone = local.status === "CONFIRMED" ? "good" : local.status === "FAILED" || local.status === "EXPIRED" || local.status === "STALE" ? "bad" : local.status === "CANCELLED" ? "neutral" : local.status === "READY" ? "info" : "warn";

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
    <Card title={t.signing.title}>
      <div className="status-line">
        <Badge label={status} tone={tone} />
        <span className="muted">{fill(t.signing.expires, { when: formatTimestamp(local.expiresAt, locale) })}</span>
      </div>
      {local.status === "CONFIRMED" ? <Banner tone="good" title={t.signing.confirmedTitle}>{t.signing.confirmed}</Banner> : null}
      {local.status === "SUBMITTED" ? <Banner tone="warn" title={t.signing.submittedTitle}>{t.signing.submitted}</Banner> : null}
      {local.status === "SUBMISSION_UNKNOWN" ? <Banner tone="warn" title={t.signing.unknownTitle}>{t.signing.unknown}</Banner> : null}
      {local.status === "READY" ? <Banner tone="info" title={t.signing.readyTitle}>{t.signing.ready}</Banner> : null}
      {local.error ? <ErrorNote error={local.error} /> : null}
      <Review review={local.review} />
      <h3>{t.signing.costs}</h3>
      <Rows>
        <Row label={t.signing.networkFee}>
          <Ada lovelace={local.costs.networkFeeLovelace} />
          <small>{local.costs.networkFeeLovelace} lovelace</small>
        </Row>
        <Row label={t.signing.reserved}>
          <Ada lovelace={local.costs.additionalMinAdaLovelace} />
          <small>{local.costs.additionalMinAdaLovelace} lovelace</small>
        </Row>
        <Row label={t.signing.collateral}>
          <Ada lovelace={local.costs.collateralLovelace} />
          <small>
            {t.signing.collateralNote} {local.costs.collateralLovelace} lovelace
          </small>
        </Row>
        <Row label={t.signing.payer}>
          <AddressValue value={local.feePayerAddress} />
        </Row>
      </Rows>
      <h3>{t.signing.signatures}</h3>
      <ul className="signatures">
        {local.requiredSignatures.map((item) => (
          <li key={item.paymentKeyHash}>
            <Badge label={item.signed ? t.signing.signed : t.signing.pending} tone={item.signed ? "good" : "warn"} />
            <span>{t.status.role[item.role]}</span>
            <AddressValue value={item.address} />
          </li>
        ))}
      </ul>
      <ErrorNote error={error} />
      {local.canSign && local.unsignedTxCbor ? (
        <button
          type="button"
          className="button primary block"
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
          {pending ? t.signing.signing : signLabel ?? t.signing.sign}
        </button>
      ) : (
        <p className="muted">{mine?.signed ? t.signing.already : t.signing.cannot}</p>
      )}
      {local.txHash ? (
        <p className="muted">
          {t.signing.reference}: <Fingerprint value={local.txHash} />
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
        <Row label={t.signing.down}>
          <Money amount={review.downPayment} asset={review.asset} />
        </Row>
        <Row label={t.signing.outstanding}>
          <Money amount={review.outstandingAfter} asset={review.asset} />
        </Row>
        <Row label={t.detail.agreement}>
          <Fingerprint value={review.agreementHash} />
        </Row>
        <Row label={t.signing.developer}>
          <AddressValue value={review.developerAddress} />
        </Row>
        <Row label={t.offer.buyer}>
          <AddressValue value={review.buyerAddress} />
        </Row>
      </Rows>
    );
  }
  if (review.kind === "PAY_INSTALLMENT") {
    const payment = review.payment;
    return (
      <Rows>
        <Row label={t.signing.installment}>{payment.installmentIndex}</Row>
        <Row label={t.signing.amount}>
          <Money amount={payment.amount} asset={payment.asset} />
        </Row>
        <Row label={t.signing.recipient}>
          <AddressValue value={payment.recipientAddress} />
        </Row>
        <Row label={t.signing.before}>
          <Money amount={payment.outstandingBefore} asset={payment.asset} />
        </Row>
        <Row label={t.signing.after}>
          <Money amount={payment.outstandingAfter} asset={payment.asset} />
        </Row>
      </Rows>
    );
  }
  const quote = review.quote;
  return (
    <Rows>
      <Row label={t.signing.price}>
        <Money amount={quote.transferPrice} asset={quote.asset} />
      </Row>
      <Row label={t.signing.fee}>
        <Money amount={quote.developerFee} asset={quote.asset} />
      </Row>
      <Row label={t.signing.net}>
        <Money amount={quote.sellerProceeds} asset={quote.asset} />
      </Row>
      <Row label={t.signing.buyerPays}>
        <Money amount={quote.buyerPayment} asset={quote.asset} />
      </Row>
      <Row label={t.signing.debt}>
        <Money amount={quote.outstandingAmount} asset={quote.asset} />
      </Row>
      <Row label={t.signing.seller}>
        <AddressValue value={review.sellerAddress} />
      </Row>
      <Row label={t.signing.newBuyer}>
        <AddressValue value={review.newBuyerAddress} />
      </Row>
      <Row label={t.signing.developer}>
        <AddressValue value={review.developerAddress} />
      </Row>
    </Rows>
  );
}
