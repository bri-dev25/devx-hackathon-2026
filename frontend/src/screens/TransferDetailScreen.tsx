import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import type { Position, TransactionSession, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/LanguageProvider";
import { SigningPanel } from "../components/SigningPanel";
import { useBusy } from "../components/useBusy";
import {
  AddressValue,
  Badge,
  Card,
  CopyLink,
  ErrorNote,
  Loading,
  Money,
  Page,
  Row,
  Rows,
} from "../components/ui";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { isTerminalTransaction, transferStatus } from "../lib/status";

export function TransferDetailScreen() {
  const { requestId = "" } = useParams();
  const { sdk, ensureAccount, session: auth } = useApp();
  const { t } = useI18n();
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
  const asset = request.quote.asset;

  return (
    <Page title={request.propertyReference} lede={t("transfer.lede")}>
      <div className="status-line">
        <Badge label={t(status.key)} tone={status.tone} />
        <span className="muted">{formatTimestamp(request.createdAt)}</span>
      </div>
      <Card title={t("transfer.link")}>
        <CopyLink url={request.shareUrl} />
      </Card>
      <Card title={t("transfer.approvals")}>
        <ul className="check-list">
          <li>
            <Badge label={request.buyerAccepted ? t("transfer.accepted") : t("transfer.pending")} tone={request.buyerAccepted ? "good" : "warn"} />
            {t("transfer.buyerAccepts")}
          </li>
          <li>
            <Badge label={request.developerApproved ? t("transfer.approved") : t("transfer.pendingApproval")} tone={request.developerApproved ? "info" : "warn"} />
            {t("transfer.developerApproves")}
          </li>
          <li>
            <Badge
              label={request.status === "COMPLETED" ? t("transfer.confirmed") : request.status === "SIGNING" || request.status === "SUBMITTED" ? t("transfer.inCourse") : t("transfer.notStarted")}
              tone={request.status === "COMPLETED" ? "good" : "neutral"}
            />
            {t("transfer.threeSigns")}
          </li>
        </ul>
      </Card>
      <Card title={t("transfer.settlement")}>
        <Rows>
          <Row label={t("transfer.seller")}>
            <AddressValue value={request.sellerAddress} />
          </Row>
          <Row label={t("transfer.newBuyer")}>
            <AddressValue value={request.newBuyerAddress} />
          </Row>
          <Row label={t("detail.developer")}>
            <AddressValue value={request.developerAddress} />
          </Row>
          <Row label={t("transfer.price")}>
            <Money amount={request.quote.transferPrice} asset={asset} />
          </Row>
          <Row label={t("transfer.fee")}>
            <Money amount={request.quote.developerFee} asset={asset} />
          </Row>
          <Row label={t("transfer.sellerNet")}>
            <Money amount={request.quote.sellerProceeds} asset={asset} />
          </Row>
          <Row label={t("transfer.buyerPays")}>
            <Money amount={request.quote.buyerPayment} asset={asset} />
          </Row>
          <Row label={t("transfer.debtStays")}>
            <Money amount={request.quote.outstandingAmount} asset={asset} />
          </Row>
          <Row label={t("transfer.alreadyPaid")}>
            <Money amount={request.quote.paidAmount} asset={asset} />
          </Row>
        </Rows>
      </Card>
      <Card title={t("transfer.continuing")}>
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
              {request.quote.remainingInstallments.map((installment) => (
                <tr key={installment.index}>
                  <td>{installment.index}</td>
                  <td>{formatIsoDate(installment.dueDate)}</td>
                  <td>
                    <Money amount={installment.amount} asset={asset} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {position ? (
        <Card title={t("transfer.original")}>
          <p>
            {t("transfer.fingerprint")} <code className="fingerprint">{position.agreementHash}</code>
          </p>
          <button
            type="button"
            className="button"
            onClick={() => void run(async () => {
              window.open(await sdk.getDocumentUrl(position.document.id), "_blank", "noopener");
            })}
          >
            {t("detail.viewDoc")}
          </button>
          {auth?.address === position.holderAddress ? (
            <Link className="button" to={`/positions/${position.id}`}>
              {t("transfer.viewPosition")}
            </Link>
          ) : null}
        </Card>
      ) : (
        <p className="muted">{t("transfer.unavailable")}</p>
      )}
      <ErrorNote error={error} />
      <div className="button-row">
        {request.allowedActions.includes("ACCEPT") ? (
          <button type="button" className="button primary" data-testid="accept-transfer" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.acceptTransfer(request.id)))}>
            {t("transfer.accept")}
          </button>
        ) : null}
        {request.allowedActions.includes("APPROVE") ? (
          <button type="button" className="button primary" data-testid="approve-transfer" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.approveTransfer(request.id)))}>
            {t("transfers.approve")}
          </button>
        ) : null}
        {request.allowedActions.includes("REJECT") ? (
          <button type="button" className="button danger" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.rejectTransfer(request.id)))}>
            {t("transfers.reject")}
          </button>
        ) : null}
        {request.allowedActions.includes("CANCEL") ? (
          <button type="button" className="button" disabled={pending} onClick={() => void run(async () => setRequest(await sdk.cancelTransfer(request.id)))}>
            {t("transfer.cancel")}
          </button>
        ) : null}
        {request.allowedActions.includes("START_SETTLEMENT") ? (
          <button
            type="button"
            className="button primary"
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
            {pending ? t("detail.preparing") : t("transfer.prepare")}
          </button>
        ) : null}
      </div>
      {tx ? (
        <SigningPanel
          session={tx}
          onSession={(next) => {
            setTx(next);
            if (isTerminalTransaction(next.status)) void load().catch((caught) => setLoadError(caught));
          }}
        />
      ) : null}
    </Page>
  );
}
