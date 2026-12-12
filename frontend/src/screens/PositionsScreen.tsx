import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { PropertyCard, type CardPill } from "../components/PropertyCard";
import { Empty, ErrorNote, Loading, Page } from "../components/ui";
import { useI18n } from "../i18n/LanguageProvider";
import { formatIsoDate } from "../lib/dates";
import { formatAmountDisplay, sumAmounts } from "../lib/money";
import { partyName } from "../lib/people";
import { positionNeedsAction, transferNeedsAction } from "../lib/properties";

/**
 * The portfolio: every contract this account currently holds.
 *
 * One line of context above the list — who you are and how much capital you
 * have put in — then the cards. Everything else a holder might want is one tap
 * away in the detail, which is what keeps this screen readable on a phone.
 */
export function PositionsScreen() {
  const { sdk, session, demo } = useApp();
  const { t, locale } = useI18n();
  const [positions, setPositions] = useState<PositionSummary[] | null>(null);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([sdk.getPositions(), sdk.getTransferRequests()]).then(
      ([nextPositions, nextTransfers]) => {
        if (cancelled) return;
        setPositions(nextPositions);
        setTransfers(nextTransfers);
      },
      (caught) => {
        if (!cancelled) setError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk, session?.userId]);

  /**
   * Capital across every position the account holds. Only shown when the
   * positions share one asset — adding tUSD to ADA would be a made-up figure.
   */
  const capital = useMemo(() => {
    if (!positions || positions.length === 0) return null;
    const [first] = positions;
    if (positions.some((item) => item.asset.id !== first.asset.id)) return null;
    return {
      total: sumAmounts(positions.map((item) => item.paidAmount)),
      asset: first.asset,
      count: positions.length,
    };
  }, [positions]);

  /**
   * "Buyer · María González" over the title, the way the reference design
   * opens the screen. Only in demo mode: roles come from each contract, never
   * from a global registration (docs/DECISIONS.md D04), so in live mode there
   * is no role to announce here.
   */
  const who = session && demo ? partyName(session.address) : null;
  const eyebrow = who?.kind === "person" ? `${t("positions.eyebrow")} · ${who.text}` : undefined;

  return (
    <Page title={t("positions.title")} eyebrow={eyebrow}>
      {capital ? (
        <p className="page-summary" data-testid="capital-summary">
          <span className="page-summary-label">{t("positions.capital")}</span>
          <strong>
            {formatAmountDisplay(capital.total, capital.asset.decimals, locale)} {capital.asset.symbol}
          </strong>
          <span className="muted">
            {capital.count === 1 ? t("positions.activeOne") : t("positions.active", { count: capital.count })}
          </span>
        </p>
      ) : null}

      <ErrorNote error={error} />
      {positions === null && !error ? <Loading /> : null}
      {positions && positions.length === 0 ? (
        <>
          <Empty title={t("positions.emptyTitle")} body={t("positions.emptyBody")} />
          <Link className="button primary" to="/offers/new">
            {t("home.newOffer")}
          </Link>
        </>
      ) : null}

      <div className="property-grid">
        {[...(positions ?? [])]
          .sort(
            (left, right) =>
              Number(/rojas/i.test(right.propertyReference)) - Number(/rojas/i.test(left.propertyReference)),
          )
          .map((position, index) => {
            const openTransfer = transfers.some(
              (request) => request.positionId === position.id && transferNeedsAction(request.status),
            );
            const needsAction = positionNeedsAction(position, openTransfer);
            const pills: CardPill[] = [
              { label: t("pill.construction") },
              openTransfer
                ? { label: t("pill.transfer"), tone: "warn" }
                : { label: needsAction ? t("pill.action") : t("pill.upToDate"), tone: needsAction ? "warn" : "good" },
            ];
            return (
              <PropertyCard
                key={position.id}
                reference={position.propertyReference}
                amount={position.paidAmount}
                amountCaption={t("home.paidCaption")}
                asset={position.asset}
                primary={index === 0}
                href={`/positions/${position.id}`}
                cta={t("cta.position")}
                pills={pills}
                developerAddress={position.developerAddress}
                installments={{ paid: position.paidInstallments, total: position.totalInstallments }}
                nextDue={position.nextInstallment ? formatIsoDate(position.nextInstallment.dueDate, locale) : null}
                progress={{
                  paid: position.paidAmount,
                  total: position.totalPrice,
                  tone: needsAction ? "warn" : "good",
                }}
              />
            );
          })}
      </div>
    </Page>
  );
}
