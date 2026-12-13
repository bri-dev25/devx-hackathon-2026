import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import type { Position } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { Icon } from "../components/icons";
import { Badge, Empty, ErrorNote, Loading, Money, Page } from "../components/ui";
import { Line, Lines, SectionHead } from "../components/workspace";
import { useI18n } from "../i18n/LanguageProvider";
import { formatIsoDate, formatTimestamp } from "../lib/dates";
import { explorerTxUrl } from "../lib/explorer";
import { propertyView } from "../lib/property";
import { installmentStatus } from "../lib/status";

/**
 * Pagos (holder) / Cobranzas (developer): the schedule and what has been paid.
 *
 * One screen for both sides, because the data is the same and only the verb
 * changes — a holder pays an instalment, a developer watches it arrive. Who
 * may actually pay comes from `allowedActions`, never from which menu label
 * this account happens to see.
 */
export function PaymentsScreen() {
  const { sdk, session, mode } = useApp();
  const { positions, loading: listLoading, error: listError } = useWorkspace();
  const { t, locale } = useI18n();
  const [details, setDetails] = useState<Position[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const ids = useMemo(() => positions.map((item) => item.id).join("|"), [positions]);

  const load = useCallback(async () => {
    const list = ids ? ids.split("|") : [];
    if (list.length === 0) {
      setDetails([]);
      return;
    }
    setDetails(await Promise.all(list.map((id) => sdk.getPosition(id))));
  }, [ids, sdk]);

  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    load().catch((caught) => {
      if (!cancelled) setError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load, session?.userId]);

  const me = session?.address ?? "";
  const holding = (details ?? []).filter((item) => item.holderAddress === me);
  const developerView = holding.length === 0 && (details ?? []).length > 0;

  /** Everything still owed, nearest due date first. */
  const upcoming = (details ?? [])
    .flatMap((position) =>
      position.installments
        .filter((installment) => installment.status !== "PAID")
        .map((installment) => ({ position, installment })),
    )
    .sort((left, right) => left.installment.dueDate.localeCompare(right.installment.dueDate));

  /** Everything already paid, most recent first — the receipts. */
  const history = (details ?? [])
    .flatMap((position) => position.payments.map((payment) => ({ position, payment })))
    .sort((left, right) => right.payment.paidAt.localeCompare(left.payment.paidAt));

  if (listLoading || details === null) return <Loading label={t("loading.payments")} />;

  return (
    <Page
      title={developerView ? t("payments.titleDeveloper") : t("payments.title")}
      lede={developerView ? t("payments.ledeDeveloper") : t("payments.lede")}
    >
      <ErrorNote error={listError} />
      <ErrorNote error={error} />

      {details.length === 0 ? <Empty title={t("payments.emptyTitle")} body={t("payments.emptyBody")} /> : null}

      {upcoming.length > 0 ? (
        <section className="stack">
          <SectionHead title={t("payments.upcoming")} />
          <div className="card">
            <Lines>
              {upcoming.slice(0, 6).map(({ position, installment }) => {
                const state = installmentStatus(installment.status);
                const canPay =
                  position.holderAddress === me && position.allowedActions.includes("PAY_INSTALLMENT");
                const isNext = position.nextInstallment?.index === installment.index;
                return (
                  <Line
                    key={`${position.id}-${installment.index}`}
                    icon="clock"
                    tone={installment.status === "OVERDUE" ? "warn" : undefined}
                    title={t("payments.installmentN", {
                      n: installment.index,
                      total: position.totalInstallments,
                    })}
                    body={`${propertyView(position.propertyReference).name} · ${formatIsoDate(
                      installment.dueDate,
                      locale,
                    )}`}
                  >
                    <span className="line-amount">
                      <Money amount={installment.amount} asset={position.asset} />
                    </span>
                    <Badge label={t(state.key)} tone={state.tone} />
                    {canPay && isNext ? (
                      <Link className="button primary" to={`/positions/${position.id}`}>
                        {t("payments.pay")}
                      </Link>
                    ) : null}
                  </Line>
                );
              })}
            </Lines>
            {upcoming.length > 6 ? <p className="muted">{t("payments.more", { count: upcoming.length - 6 })}</p> : null}
          </div>
        </section>
      ) : null}

      {history.length > 0 ? (
        <section className="stack">
          <SectionHead title={t("payments.history")} />
          <div className="card">
            <Lines>
              {history.map(({ position, payment }) => {
                const link = explorerTxUrl(payment.txHash, mode);
                return (
                  <Line
                    key={`${position.id}-${payment.txHash}-${payment.installmentIndex ?? "down"}`}
                    icon="check"
                    tone="good"
                    title={
                      payment.kind === "DOWN_PAYMENT"
                        ? t("payments.downPayment")
                        : t("payments.installmentShort", { n: payment.installmentIndex ?? "" })
                    }
                    body={`${propertyView(position.propertyReference).name} · ${formatTimestamp(
                      payment.paidAt,
                      locale,
                    )}`}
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
            <p className="legal-note">{mode === "demo" ? t("payments.demoProof") : t("payments.liveProof")}</p>
          </div>
        </section>
      ) : null}
    </Page>
  );
}
