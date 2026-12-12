import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { ContractCard } from "../components/ContractCard";
import { Empty, ErrorNote, Loading, Page } from "../components/ui";
import { useI18n } from "../i18n/LanguageProvider";
import { formatIsoDate } from "../lib/dates";
import { partyName } from "../lib/people";
import { positionNeedsAction } from "../lib/property";
import { contractTags } from "../lib/tags";

/**
 * Mis contratos (holder) / Contratos (developer): every position this account
 * takes part in, with the figures a reader acts on and the way into each one.
 *
 * Which side of a contract the account is on comes from the position itself —
 * `holderAddress` and `developerAddress` — so an account on both sides sees
 * both groups, correctly labelled, without a role switch.
 */
export function PositionsScreen() {
  const { session } = useApp();
  const { positions, transfers, loading, error } = useWorkspace();
  const { t } = useI18n();

  const me = session?.address ?? "";
  const held = useMemo(() => positions.filter((item) => item.holderAddress === me), [me, positions]);
  const developed = useMemo(
    () => positions.filter((item) => item.developerAddress === me && item.holderAddress !== me),
    [me, positions],
  );

  if (loading) return <Loading label={t("loading.contracts")} />;

  return (
    <Page
      title={held.length > 0 ? t("positions.title") : t("positions.titleDeveloper")}
      lede={held.length > 0 && developed.length === 0 ? t("positions.lede") : t("positions.ledeDeveloper")}
    >
      <ErrorNote error={error} />

      {positions.length === 0 ? (
        <>
          <Empty title={t("positions.emptyTitle")} body={t("positions.emptyBody")} />
          <Link className="button primary" to="/offers/new">
            {t("home.newOffer")}
          </Link>
        </>
      ) : null}

      {held.length > 0 ? <Group list={held} transfers={transfers} me={me} highlightFirst /> : null}
      {developed.length > 0 ? (
        <Group label={t("positions.asDeveloper")} list={developed} transfers={transfers} me={me} />
      ) : null}
    </Page>
  );
}

function Group({
  label,
  list,
  transfers,
  me,
  highlightFirst = false,
}: {
  label?: string;
  list: PositionSummary[];
  transfers: TransferRequest[];
  me: string;
  highlightFirst?: boolean;
}) {
  const { t, locale } = useI18n();
  return (
    <section className="stack">
      {label ? <h2>{label}</h2> : null}
      <div className="contract-grid">
        {list.map((position, index) => (
          <ContractCard
            key={position.id}
            reference={position.propertyReference}
            asset={position.asset}
            paidAmount={position.paidAmount}
            outstandingAmount={position.outstandingAmount}
            totalPrice={position.totalPrice}
            paidInstallments={position.paidInstallments}
            totalInstallments={position.totalInstallments}
            tags={contractTags(position, transfers, t)}
            href={`/positions/${position.id}`}
            cta={t("cta.position")}
            primary={highlightFirst && index === 0}
            tone={positionNeedsAction(position, false) ? "warn" : "good"}
            nextDue={position.nextInstallment ? formatIsoDate(position.nextInstallment.dueDate, locale) : null}
            developer={
              position.holderAddress === me
                ? partyName(position.developerAddress).text
                : partyName(position.holderAddress).text
            }
          />
        ))}
      </div>
    </section>
  );
}
