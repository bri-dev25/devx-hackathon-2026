import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Asset, Offer, PositionSummary, TransferRequest } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { installmentDue, useWorkspace } from "../app/WorkspaceContext";
import { ContractCard } from "../components/ContractCard";
import { DemoTour } from "../components/DemoTour";
import { Icon, type IconName } from "../components/icons";
import { Empty, ErrorNote, Loading, Money, Page } from "../components/ui";
import { Line, Lines, SectionHead, SummaryHero, Tile, Tiles } from "../components/workspace";
import { useI18n } from "../i18n/LanguageProvider";
import type { MessageKey } from "../i18n/messages";
import { formatIsoDate } from "../lib/dates";
import { formatAmountDisplay, sumAmounts } from "../lib/money";
import { partyName } from "../lib/people";
import { positionNeedsAction, propertyView, transferNeedsAction } from "../lib/property";
import { contractTags } from "../lib/tags";

/**
 * Inicio: what this account owes, is owed, and has to act on.
 *
 * Which blocks appear depends on the contracts the account takes part in, not
 * on a role selector: a holder gets the capital-in view, a developer the
 * collections view, and an account that is both gets both, holder first. Every
 * figure is read off the SDK; nothing here is derived from a listing.
 */
export function HomeScreen() {
  const { session, demo } = useApp();
  const { positions, offers, transfers, loading, error, capabilities } = useWorkspace();
  const { t, locale } = useI18n();

  const me = session?.address ?? "";
  const held = useMemo(() => positions.filter((item) => item.holderAddress === me), [me, positions]);
  const developed = useMemo(() => positions.filter((item) => item.developerAddress === me), [me, positions]);
  const who = session ? partyName(session.address) : null;
  const name = who?.kind === "person" ? who.text : null;
  const actions = useMemo(() => pendingActions(me, held, offers, transfers), [held, me, offers, transfers]);

  if (loading) return <Loading label={t("loading.workspace")} />;

  const developerSide = developed.length > 0 || capabilities.issuesOffers;
  const blank = held.length === 0 && !developerSide;

  return (
    <Page
      title={name ? t("home.greeting", { name }) : t("home.title")}
      lede={capabilities.collects && held.length === 0 ? t("home.ledeDeveloper") : t("home.lede")}
      actions={
        <Link className="button" to="/offers/new">
          <Icon name="document" size={17} />
          {t("home.newOffer")}
        </Link>
      }
    >
      <ErrorNote error={error} />
      {demo ? <DemoTour /> : null}

      {held.length > 0 ? <HolderBlock positions={held} /> : null}

      {blank ? (
        <>
          <Empty title={t("home.emptyTitle")} body={t("home.emptyBody")} />
          <div className="button-row">
            <Link className="button primary" to="/offers/new">
              {t("home.newOffer")}
            </Link>
            <Link className="button" to="/offers">
              {t("home.seeInvitations")}
            </Link>
          </div>
        </>
      ) : null}

      <section className="stack">
        <SectionHead title={t("home.pending")} />
        <div className="card">
          {actions.length === 0 ? (
            <p className="muted">{t("home.nothingPending")}</p>
          ) : (
            <Lines>
              {actions.map((action) => (
                <Line
                  key={action.key}
                  icon={action.icon}
                  tone="warn"
                  title={t(action.title, { reference: action.reference })}
                  body={t(action.body)}
                >
                  <Link className="button" to={action.to}>
                    {t(action.cta)}
                  </Link>
                </Line>
              ))}
            </Lines>
          )}
        </div>
      </section>

      {held.length > 0 ? (
        <section className="stack">
          <SectionHead
            title={t("home.myContracts")}
            action={
              <Link className="button quiet" to="/positions">
                {t("home.seeAll")}
              </Link>
            }
          />
          <div className="contract-grid">
            {held.slice(0, 2).map((position, index) => (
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
                primary={index === 0}
                tone={positionNeedsAction(position, false) ? "warn" : "good"}
                nextDue={position.nextInstallment ? formatIsoDate(position.nextInstallment.dueDate, locale) : null}
                developer={partyName(position.developerAddress).text}
              />
            ))}
          </div>
        </section>
      ) : null}

      {developerSide ? (
        <DeveloperBlock positions={developed} offers={offers} transfers={transfers} me={me} />
      ) : null}
    </Page>
  );
}

/** Capital in, next instalment, and the plan in three figures. */
function HolderBlock({ positions }: { positions: PositionSummary[] }) {
  const { t, locale } = useI18n();
  const asset = singleAsset(positions);
  const next = nextDueAcross(positions);
  const installmentsLeft = positions.reduce(
    (total, item) => total + (item.totalInstallments - item.paidInstallments),
    0,
  );

  return (
    <>
      <SummaryHero
        label={t("home.capital")}
        amount={
          asset ? (
            <>
              {formatAmountDisplay(sumAmounts(positions.map((item) => item.paidAmount)), asset.decimals, locale)}{" "}
              <span className="hero-unit">{asset.symbol}</span>
            </>
          ) : (
            t("home.mixedAssets")
          )
        }
        foot={positions.length === 1 ? t("home.activeOne") : t("home.activeMany", { count: positions.length })}
        side={
          next ? (
            <>
              <p className="hero-label">{t("home.next")}</p>
              <h2>
                <Money amount={next.installment.amount} asset={next.position.asset} />
              </h2>
              <p className="hero-foot">
                {t("home.installmentOf", { n: next.installment.index, total: next.position.totalInstallments })} ·{" "}
                {formatIsoDate(next.installment.dueDate, locale)}
              </p>
              <Link className="button" to={`/positions/${next.position.id}`} data-testid="home-pay">
                {t("home.payNext")}
              </Link>
            </>
          ) : (
            <>
              <p className="hero-label">{t("home.next")}</p>
              <h2>{t("home.noneDue")}</h2>
            </>
          )
        }
      />

      <Tiles>
        <Tile
          icon="building"
          label={t("home.contractValue")}
          value={
            asset ? (
              <>
                {formatAmountDisplay(sumAmounts(positions.map((item) => item.totalPrice)), asset.decimals, locale)}{" "}
                <span className="unit">{asset.symbol}</span>
              </>
            ) : (
              "—"
            )
          }
          foot={positions.length === 1 ? t("home.oneUnit") : t("home.units", { count: positions.length })}
        />
        <Tile
          icon="pay"
          label={t("home.outstanding")}
          value={
            asset ? (
              <>
                {formatAmountDisplay(
                  sumAmounts(positions.map((item) => item.outstandingAmount)),
                  asset.decimals,
                  locale,
                )}{" "}
                <span className="unit">{asset.symbol}</span>
              </>
            ) : (
              "—"
            )
          }
          foot={t("home.installmentsLeft", { count: installmentsLeft })}
        />
        <Tile
          icon="check"
          tone="good"
          label={t("home.paidInstallments")}
          value={`${positions.reduce((total, item) => total + item.paidInstallments, 0)} / ${positions.reduce(
            (total, item) => total + item.totalInstallments,
            0,
          )}`}
          foot={t("home.paidInstallmentsFoot")}
        />
      </Tiles>
    </>
  );
}

/** What the developer is owed and what waits on their decision. */
function DeveloperBlock({
  positions,
  offers,
  transfers,
  me,
}: {
  positions: PositionSummary[];
  offers: Offer[];
  transfers: TransferRequest[];
  me: string;
}) {
  const { t, locale } = useI18n();
  const asset = singleAsset(positions);
  const next = nextDueAcross(positions);
  const toReview = transfers.filter(
    (request) => request.developerAddress === me && request.allowedActions.includes("APPROVE"),
  ).length;
  const openOffers = offers.filter((offer) => offer.developerAddress === me && offer.status === "OPEN").length;
  const hasFigures = asset !== null && positions.length > 0;

  return (
    <section className="stack">
      <SectionHead
        title={t("home.collectionsTitle")}
        action={
          <Link className="button quiet" to="/offers">
            {t("home.seeOffers")}
          </Link>
        }
      />
      <SummaryHero
        label={t("home.collected")}
        amount={
          hasFigures ? (
            <>
              {formatAmountDisplay(sumAmounts(positions.map((item) => item.paidAmount)), asset.decimals, locale)}{" "}
              <span className="hero-unit">{asset.symbol}</span>
            </>
          ) : (
            t("home.noCollections")
          )
        }
        foot={positions.length === 1 ? t("home.contractOne") : t("home.contractMany", { count: positions.length })}
        side={
          <>
            <p className="hero-label">{t("home.toCollect")}</p>
            <h2>
              {hasFigures ? (
                <Money amount={sumAmounts(positions.map((item) => item.outstandingAmount))} asset={asset} />
              ) : (
                "—"
              )}
            </h2>
            <Link className="button" to="/payments">
              {t("home.seeCollections")}
            </Link>
          </>
        }
      />
      <Tiles>
        <Tile
          icon="building"
          label={t("home.activeContracts")}
          value={String(positions.length)}
          foot={t("home.activeContractsFoot")}
        />
        <Tile
          icon="clock"
          label={t("home.nextCollection")}
          value={next ? <Money amount={next.installment.amount} asset={next.position.asset} /> : t("home.noneDue")}
          foot={next ? formatIsoDate(next.installment.dueDate, locale) : t("home.noneDueFoot")}
        />
        <Tile
          icon="swap"
          tone={toReview > 0 ? "warn" : undefined}
          label={t("home.transfersToReview")}
          value={String(toReview)}
          foot={t("home.openOffers", { count: openOffers })}
        />
      </Tiles>
    </section>
  );
}

type PendingAction = {
  key: string;
  icon: IconName;
  title: MessageKey;
  body: MessageKey;
  cta: MessageKey;
  reference: string;
  to: string;
};

/**
 * Everything waiting on this account, in the order it blocks the flow.
 *
 * Read straight off `allowedActions`, so a person is never invited into an
 * operation the SDK would refuse.
 */
function pendingActions(
  me: string,
  held: PositionSummary[],
  offers: Offer[],
  transfers: TransferRequest[],
): PendingAction[] {
  const out: PendingAction[] = [];

  for (const offer of offers) {
    if (offer.buyerAddress !== me || !offer.allowedActions.includes("START_ACTIVATION")) continue;
    out.push({
      key: `offer-${offer.id}`,
      icon: "document",
      title: "todo.activate",
      body: "todo.activateBody",
      cta: "todo.activateCta",
      reference: propertyView(offer.propertyReference).name,
      to: `/offers/${offer.id}`,
    });
  }

  for (const request of transfers) {
    if (!transferNeedsAction(request.status)) continue;
    const reference = propertyView(request.propertyReference).name;
    const base = { key: `transfer-${request.id}`, icon: "swap" as IconName, reference, to: `/transfers/${request.id}` };
    if (request.allowedActions.includes("ACCEPT")) {
      out.push({ ...base, title: "todo.accept", body: "todo.acceptBody", cta: "todo.acceptCta" });
    } else if (request.allowedActions.includes("APPROVE")) {
      out.push({ ...base, title: "todo.approve", body: "todo.approveBody", cta: "todo.approveCta" });
    } else if (request.allowedActions.includes("START_SETTLEMENT")) {
      out.push({ ...base, title: "todo.settle", body: "todo.settleBody", cta: "todo.settleCta" });
    } else if (request.allowedActions.includes("SIGN_SETTLEMENT")) {
      out.push({ ...base, title: "todo.sign", body: "todo.signBody", cta: "todo.signCta" });
    }
  }

  for (const position of held) {
    if (!installmentDue(position, me) || !position.nextInstallment) continue;
    out.push({
      key: `pay-${position.id}`,
      icon: "pay",
      title: "todo.pay",
      body: "todo.payBody",
      cta: "todo.payCta",
      reference: propertyView(position.propertyReference).name,
      to: `/positions/${position.id}`,
    });
  }

  return out;
}

/** Only sum across positions that share one asset: tUSD plus ADA is not a figure. */
export function singleAsset(positions: PositionSummary[]): Asset | null {
  if (positions.length === 0) return null;
  const [first] = positions;
  return positions.some((item) => item.asset.id !== first.asset.id) ? null : first.asset;
}

export function nextDueAcross(
  positions: PositionSummary[],
): { position: PositionSummary; installment: NonNullable<PositionSummary["nextInstallment"]> } | null {
  const candidates = positions.flatMap((item) =>
    item.nextInstallment ? [{ position: item, installment: item.nextInstallment }] : [],
  );
  if (candidates.length === 0) return null;
  return candidates.sort((left, right) => left.installment.dueDate.localeCompare(right.installment.dueDate))[0];
}
