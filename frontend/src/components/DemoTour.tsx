import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST } from "../demo/actors";
import { demoTour, type Tour, type TourStepId } from "../demo/tour";
import { useI18n } from "../i18n/LanguageProvider";
import type { MessageKey } from "../i18n/messages";
import { Icon } from "./icons";

const HIDDEN_KEY = "cedo.tour.hidden";

const TITLE: Record<TourStepId, MessageKey> = {
  PAY: "tour.PAY.title",
  REQUEST: "tour.REQUEST.title",
  ACCEPT: "tour.ACCEPT.title",
  APPROVE: "tour.APPROVE.title",
  SETTLE: "tour.SETTLE.title",
};

const BODY: Record<TourStepId, MessageKey> = {
  PAY: "tour.PAY.body",
  REQUEST: "tour.REQUEST.body",
  ACCEPT: "tour.ACCEPT.body",
  APPROVE: "tour.APPROVE.body",
  SETTLE: "tour.SETTLE.body",
};

/**
 * The guided run, shown above every screen in demo mode.
 *
 * It answers the question a visitor actually has — "what do I do now?" — with
 * one task, the person it belongs to, and a button that switches to that
 * person and lands on the right screen. Progress is read from the SDK, so a
 * step ticks itself off whether the visitor follows the tour or wanders.
 */
export function DemoTour() {
  const { sdk, demo, session } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [tour, setTour] = useState<Tour | null>(null);
  const [hidden, setHidden] = useState(readHidden);
  const [moving, setMoving] = useState(false);

  const refresh = useCallback(async () => {
    const [positions, transfers] = await Promise.all([sdk.getPositions(), sdk.getTransferRequests()]);
    setTour(demoTour(positions, transfers));
  }, [sdk]);

  // Re-read on every store change, so finishing a step on the screen below
  // updates the panel without a reload.
  useEffect(() => {
    if (!demo) return;
    const run = () => {
      refresh().catch(() => setTour(null));
    };
    run();
    return demo.subscribe(run);
  }, [demo, refresh, session?.userId]);

  function remember(next: boolean) {
    setHidden(next);
    try {
      if (next) localStorage.setItem(HIDDEN_KEY, "1");
      else localStorage.removeItem(HIDDEN_KEY);
    } catch {
      /* blocked storage: the panel still works for this visit */
    }
  }

  if (!demo || !tour) return null;

  if (hidden) {
    return (
      <div className="tour-collapsed">
        <button type="button" className="button quiet" onClick={() => remember(false)}>
          <Icon name="shield" size={17} />
          {t("tour.show")}
        </button>
      </div>
    );
  }

  const { current, doneCount, total, steps } = tour;
  const actor = current ? DEMO_ACTOR_LIST.find((item) => item.id === current.actor) : undefined;
  const needsSwitch = Boolean(current && demo.actorId !== current.actor);
  const busy = moving || demo.busy;

  return (
    <section className="tour" aria-label={t("tour.title")} data-testid="demo-tour">
      <header className="tour-head">
        <p className="tour-kicker">
          <Icon name="shield" size={16} />
          {t("tour.title")}
        </p>
        <div className="tour-progress">
          <span>{t("tour.step", { n: Math.min(doneCount + 1, total), total })}</span>
          <span className="tour-dots" aria-hidden="true">
            {steps.map((step) => (
              <i key={step.id} data-done={step.done} data-current={step.id === current?.id} />
            ))}
          </span>
        </div>
      </header>

      {current ? (
        <div className="tour-body">
          <h2>{t(TITLE[current.id])}</h2>
          <p>{t(BODY[current.id])}</p>
          {needsSwitch && actor ? (
            <p className="tour-as">
              <Icon name="swap" size={15} />
              {t("tour.as", { name: actor.label })}
            </p>
          ) : null}
          <button
            type="button"
            className="button primary block"
            data-testid="tour-go"
            disabled={busy}
            onClick={() => {
              setMoving(true);
              void (async () => {
                try {
                  if (demo.actorId !== current.actor) await demo.switchActor(current.actor);
                  navigate(current.route);
                } finally {
                  setMoving(false);
                }
              })();
            }}
          >
            {busy ? t("tour.switching") : t("tour.go")}
            {busy ? null : <Icon name="arrowRight" size={18} />}
          </button>
        </div>
      ) : (
        <div className="tour-body">
          <h2 className="tour-complete">
            <Icon name="checkCircle" size={20} />
            {t("tour.doneTitle")}
          </h2>
          <p>{t("tour.doneBody")}</p>
          <button type="button" className="button block" onClick={() => void demo.reset()}>
            {t("tour.restart")}
          </button>
        </div>
      )}

      <button type="button" className="tour-hide" onClick={() => remember(true)}>
        {t("tour.hide")}
      </button>
    </section>
  );
}

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}
