import { useEffect, useState } from "react";

import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { PropertyCard } from "../components/PropertyCard";
import { Empty, ErrorNote, Loading, Page } from "../components/ui";
import { useI18n } from "../i18n/LanguageProvider";
import { positionNeedsAction, transferNeedsAction } from "../lib/properties";

export function PositionsScreen() {
  const { sdk, session } = useApp();
  const { t } = useI18n();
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

  return (
    <Page title={t("positions.title")} lede={t("positions.lede")}>
      <ErrorNote error={error} />
      {positions === null && !error ? <Loading /> : null}
      {positions && positions.length === 0 ? (
        <Empty title={t("positions.emptyTitle")} body={t("positions.emptyBody")} />
      ) : null}
      <div className="property-grid">
        {[...(positions ?? [])]
          .sort((left, right) => Number(/rojas/i.test(right.propertyReference)) - Number(/rojas/i.test(left.propertyReference)))
          .map((position, index) => {
          const openTransfer = transfers.some(
            (request) => request.positionId === position.id && transferNeedsAction(request.status),
          );
          const needsAction = positionNeedsAction(position, openTransfer);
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
              pills={[
                { label: t("pill.construction") },
                {
                  label: t("pill.installments", {
                    paid: position.paidInstallments,
                    total: position.totalInstallments,
                  }),
                },
                { label: needsAction ? t("pill.action") : t("pill.upToDate"), tone: needsAction ? "warn" : "good" },
              ]}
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
