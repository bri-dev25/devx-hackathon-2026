import { DEMO_ACTOR_LIST, type ActorId } from "../demo/actors";
import { useApp } from "../app/AppContext";
import type { DemoFault } from "../demo/store";
import { useI18n } from "../i18n/LanguageProvider";
import type { MessageKey } from "../i18n/messages";

const FAULTS: { id: DemoFault; label: MessageKey }[] = [
  { id: "INSUFFICIENT_FUNDS", label: "demo.fault.INSUFFICIENT_FUNDS" },
  { id: "TRANSACTION_EXPIRED", label: "demo.fault.TRANSACTION_EXPIRED" },
  { id: "STALE_STATE", label: "demo.fault.STALE_STATE" },
  { id: "FORBIDDEN", label: "demo.fault.FORBIDDEN" },
  { id: "SUBMISSION_UNKNOWN", label: "demo.fault.SUBMISSION_UNKNOWN" },
];

const SHORT: Record<ActorId, MessageKey> = {
  mock_developer: "actor.mock_developer.short",
  mock_buyer_a: "actor.mock_buyer_a.short",
  mock_buyer_b: "actor.mock_buyer_b.short",
};

/** What this person is here to do, so a visitor knows where to start. */
const GOAL: Record<ActorId, MessageKey> = {
  mock_developer: "actor.mock_developer.goal",
  mock_buyer_a: "actor.mock_buyer_a.goal",
  mock_buyer_b: "actor.mock_buyer_b.goal",
};

export function DemoStrip() {
  const { demo } = useApp();
  const { t } = useI18n();
  if (!demo) return null;
  return (
    <section className="demo-strip" data-testid="demo-banner" aria-label={t("demo.full")}>
      <div className="chrome-inner demo-strip-inner">
      <span className="sr-only">{t("demo.full")}</span>
      <span className="demo-kicker">{t("demo.short")}</span>
      <div className="role-row" role="radiogroup" aria-label={t("demo.identity")}>
        {DEMO_ACTOR_LIST.map((actor) => (
          <button
            key={actor.id}
            type="button"
            role="radio"
            className="role"
            aria-checked={actor.id === demo.actorId}
            data-testid={`actor-${actor.id}`}
            disabled={demo.busy}
            onClick={() => void demo.switchActor(actor.id)}
          >
            {t(SHORT[actor.id])}
          </button>
        ))}
      </div>
      <p className="demo-goal">{t(GOAL[demo.actorId])}</p>
      </div>
    </section>
  );
}

export function DemoTools() {
  const { demo, authError } = useApp();
  const { t } = useI18n();
  if (!demo) return null;
  return (
    <section className="demo-tools">
      <p className="muted">{t("demo.hint")}</p>
      {authError ? <p className="form-error">{authError}</p> : null}
      <details>
        <summary>{t("demo.tools")}</summary>
        <div className="faults">
          {FAULTS.map((item) => (
            <button key={item.id} type="button" className="button" onClick={() => demo.setFault(item.id)}>
              {t(item.label)}
            </button>
          ))}
          <button type="button" className="button" onClick={() => demo.armSignatureRejection()}>
            {t("demo.rejectNext")}
          </button>
          <button type="button" className="button ghost" onClick={() => demo.setFault(null)}>
            {t("demo.clearFault")}
          </button>
        </div>
        {demo.fault ? <p className="muted">{t("demo.nextOp", { fault: demo.fault })}</p> : null}
        {demo.rejectArmed ? <p className="muted">{t("demo.rejectArmed")}</p> : null}
      </details>
      <div className="dock-actions">
        <button type="button" className="button" data-testid="reset-demo" onClick={() => void demo.reset()}>
          {t("demo.reset")}
        </button>
        <button type="button" className="button ghost" onClick={demo.exitDemo}>
          {t("demo.exit")}
        </button>
      </div>
    </section>
  );
}
