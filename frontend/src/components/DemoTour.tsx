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

/**
 * The guided run, on Inicio only.
 *
 * It used to sit above every screen as a full-width navy panel, which is what
 * user testing called invasive: it pushed the actual content down on every
 * route and competed with the figures. Now it is one line on the dashboard —
 * what to do next, as whom, and a button that gets you there — and it can be
 * dismissed for good. Progress still comes from the SDK, so a step ticks off
 * whether the visitor follows the suggestion or not.
 */
export function DemoTour() {
  const { sdk, demo } = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [tour, setTour] = useState<Tour | null>(null);
  const [hidden, setHidden] = useState(readHidden);
  const [moving, setMoving] = useState(false);

  const refresh = useCallback(async () => {
    const [positions, transfers] = await Promise.all([sdk.getPositions(), sdk.getTransferRequests()]);
    setTour(demoTour(positions, transfers));
  }, [sdk]);

  useEffect(() => {
    if (!demo) return;
    const run = () => {
      refresh().catch(() => setTour(null));
    };
    run();
    return demo.subscribe(run);
  }, [demo, refresh]);

  function remember(next: boolean) {
    setHidden(next);
    try {
      if (next) localStorage.setItem(HIDDEN_KEY, "1");
      else localStorage.removeItem(HIDDEN_KEY);
    } catch {
      /* blocked storage: the strip still works for this visit */
    }
  }

  if (!demo || !tour) return null;

  if (hidden) {
    return (
      <button type="button" className="button quiet tour-reopen" onClick={() => remember(false)}>
        <Icon name="bell" size={16} />
        {t("tour.show")}
      </button>
    );
  }

  const { current, doneCount, total } = tour;
  const actor = current ? DEMO_ACTOR_LIST.find((item) => item.id === current.actor) : undefined;
  const busy = moving || demo.busy;

  if (!current) {
    return (
      <div className="compact-tour" data-testid="demo-tour">
        <span className="iconbox" data-tone="good">
          <Icon name="checkCircle" size={19} />
        </span>
        <div className="compact-tour-text">
          <strong>{t("tour.doneTitle")}</strong>
          <span>{t("tour.doneBody")}</span>
        </div>
        <button type="button" className="button" onClick={() => void demo.reset()}>
          {t("tour.restart")}
        </button>
      </div>
    );
  }

  return (
    <div className="compact-tour" data-testid="demo-tour">
      <span className="iconbox">
        <Icon name="bell" size={19} />
      </span>
      <div className="compact-tour-text">
        <strong>
          {t("tour.step", { n: Math.min(doneCount + 1, total), total })} · {t(TITLE[current.id])}
        </strong>
        <span>{actor ? t("tour.as", { name: actor.label }) : ""}</span>
      </div>
      <button
        type="button"
        className="button primary"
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
      </button>
      <button type="button" className="link-button" onClick={() => remember(true)}>
        {t("tour.hide")}
      </button>
    </div>
  );
}

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}
