import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { Position, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { actorByAddress } from "../demo/actors";
import { useBusy } from "../components/useBusy";
import { Empty, ErrorNote, Loading, formatMoney } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { isoDateInBuenosAires } from "../lib/dates";
import { shortAddress } from "../presentation/propertyLook";

export function TransfersScreen() {
  const { sdk, session } = useApp();
  const { t, fill, locale } = useI18n();
  const { pending, error, run } = useBusy();
  const [requests, setRequests] = useState<TransferRequest[] | null>(null);
  const [positions, setPositions] = useState<Record<string, Position | null>>({});
  const [loadError, setLoadError] = useState<unknown>(null);

  const load = useCallback(async () => {
    const next = await sdk.getTransferRequests();
    setRequests(next);
    const ids = [...new Set(next.map((item) => item.positionId))];
    const entries = await Promise.all(
      ids.map(async (id) => {
        try {
          return [id, await sdk.getPosition(id)] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    );
    setPositions(Object.fromEntries(entries));
  }, [sdk]);

  useEffect(() => {
    let cancelled = false;
    load().catch((caught) => {
      if (!cancelled) setLoadError(caught);
    });
    return () => {
      cancelled = true;
    };
  }, [load, session?.userId]);

  const asDeveloper = Boolean(session && requests?.some((request) => request.developerAddress === session.address));
  const today = isoDateInBuenosAires(Date.now());

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{asDeveloper ? t.transfers.developerEyebrow : t.transfers.buyerEyebrow}</p>
          <h1>{asDeveloper ? t.transfers.developerTitle : t.transfers.buyerTitle}</h1>
          <p className="lede">{t.transfers.lede}</p>
        </div>
      </header>
      {asDeveloper ? (
        <section className="section">
          <h2>{t.transfers.notice}</h2>
          <p className="muted">{t.transfers.feeNote}</p>
        </section>
      ) : null}
      <ErrorNote error={loadError} />
      <ErrorNote error={error} />
      {requests === null && !loadError ? <Loading /> : null}
      {requests && requests.length === 0 ? <Empty title={t.transfers.emptyTitle} body={t.transfers.emptyBody} /> : null}
      <div>
        {requests?.map((request) => {
          const position = positions[request.positionId];
          const overdue = position?.nextInstallment?.status === "OVERDUE" || (position?.nextInstallment?.dueDate ?? "") < today && position?.nextInstallment?.status === "PENDING";
          const progress = position
            ? `${fill(t.specs.installments, { paid: position.paidInstallments, total: position.totalInstallments })} · ${overdue ? t.pills.overdue : t.transfers.upToDate}`
            : t.status.transfer[request.status];
          const seller = party(request.sellerAddress, t);
          const buyer = party(request.newBuyerAddress, t);
          return (
            <article key={request.id} className="transfer-row">
              <div className="split">
                <div>
                  <h2>{request.propertyReference}</h2>
                  <p>
                    <span className="chip good">{progress}</span>
                  </p>
                </div>
                <div className="fee-col">
                  <span>{asDeveloper ? t.transfers.yourFee : t.transfers.fee}</span>
                  <strong>{formatMoney(request.quote.developerFee, request.quote.asset, locale)}</strong>
                </div>
              </div>
              <p>
                {t.transfers.seller}: {seller}
                <br />
                {t.transfers.buyer}: {buyer}
              </p>
              <div className="button-row">
                <Link className="button" to={`/transfers/${request.id}`}>
                  {t.transfers.open}
                </Link>
              </div>
              {request.allowedActions.includes("REJECT") || request.allowedActions.includes("APPROVE") ? (
                <div className="pair">
                  {request.allowedActions.includes("REJECT") ? (
                    <button
                      type="button"
                      className="button"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          await sdk.rejectTransfer(request.id);
                          await load();
                        })
                      }
                    >
                      {t.transfers.reject}
                    </button>
                  ) : (
                    <span />
                  )}
                  {request.allowedActions.includes("APPROVE") ? (
                    <button
                      type="button"
                      className="button primary"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          await sdk.approveTransfer(request.id);
                          await load();
                        })
                      }
                    >
                      {t.transfers.approve}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function party(address: string, t: ReturnType<typeof useI18n>["t"]): string {
  const actor = actorByAddress(address);
  return actor ? t.actors[actor.id].name : shortAddress(address);
}
