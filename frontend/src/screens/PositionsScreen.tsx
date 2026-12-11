import { useEffect, useState } from "react";

import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { actorByAddress } from "../demo/actors";
import { PropertyCard } from "../components/PropertyCard";
import { Empty, ErrorNote, Loading, formatMoney } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { isoDateInBuenosAires } from "../lib/dates";
import { sumAmounts } from "../lib/money";
import { isOpenTransfer, shortAddress } from "../presentation/propertyLook";

export function PositionsScreen() {
  const { sdk, session } = useApp();
  const { t, fill, locale } = useI18n();
  const [positions, setPositions] = useState<PositionSummary[] | null>(null);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([sdk.getPositions(), sdk.getTransferRequests().catch(() => [] as TransferRequest[])]).then(
      ([next, requests]) => {
        if (cancelled) return;
        setPositions(next);
        setTransfers(requests);
      },
      (caught) => {
        if (!cancelled) setError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk, session?.userId]);

  const actor = session ? actorByAddress(session.address) : undefined;
  const eyebrow = actor?.id === "mock_developer"
    ? t.actors.mock_developer.name
    : fill(t.positions.eyebrow, {
        who: actor ? t.actors[actor.id].name.replace(/^Comprador /, "") : session ? shortAddress(session.address) : "",
      });
  const total = positions && positions.length > 0 ? sumAmounts(positions.map((item) => item.paidAmount)) : null;
  const today = isoDateInBuenosAires(Date.now());

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{t.positions.title}</h1>
          {total && positions?.[0] ? (
            <p className="lede">{fill(t.positions.capital, { amount: formatMoney(total, positions[0].asset, locale) })}</p>
          ) : null}
        </div>
      </header>
      <ErrorNote error={error} />
      {positions === null && !error ? <Loading /> : null}
      {positions && positions.length === 0 ? <Empty title={t.positions.emptyTitle} body={t.positions.emptyBody} /> : null}
      <div className="property-grid">
        {positions?.map((position) => {
          const developer = actorByAddress(position.developerAddress);
          const transferActive = transfers.some((request) => request.positionId === position.id && isOpenTransfer(request.status));
          const overdue =
            position.nextInstallment?.status === "OVERDUE" ||
            (position.nextInstallment?.status === "PENDING" && position.nextInstallment.dueDate < today);
          const right = transferActive
            ? { label: t.pills.transfer, tone: "warn" as const }
            : position.status === "PAID_OFF"
              ? { label: t.pills.paidOff, tone: "good" as const }
              : overdue
                ? { label: t.pills.overdue, tone: "warn" as const }
                : { label: t.pills.current, tone: "good" as const };
          return (
            <PropertyCard
              key={position.id}
              reference={position.propertyReference}
              asset={position.asset}
              paidAmount={position.paidAmount}
              totalPrice={position.totalPrice}
              paidInstallments={position.paidInstallments}
              totalInstallments={position.totalInstallments}
              nextDue={position.nextInstallment?.dueDate ?? null}
              developerName={developer ? t.actors[developer.id].name : shortAddress(position.developerAddress)}
              leftPill={position.paidInstallments === 0 ? t.pills.offPlan : t.pills.building}
              rightPill={right.label}
              rightTone={right.tone}
              href={`/positions/${position.id}`}
              actionLabel={t.positions.view}
            />
          );
        })}
      </div>
    </section>
  );
}
