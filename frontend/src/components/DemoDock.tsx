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

/**
 * The demo identity switcher: one slim row under the top bar.
 *
 * A select rather than three buttons, because switching identity reloads the
 * whole workspace — a control that looks like a setting sets the expectation
 * better than one that looks like a tab. Disabled while the switch is in
 * flight, which is what stopped the half-switched states.
 */
export function DemoStrip() {
  const { demo, authError } = useApp();
  const { t } = useI18n();
  if (!demo) return null;
  return (
    <div className="demo-strip" data-testid="demo-banner">
      <label className="demo-switch">
        <span>{t("demo.identity")}</span>
        <select
          value={demo.actorId}
          disabled={demo.busy}
          data-testid="actor-select"
          onChange={(event) => void demo.switchActor(event.target.value as ActorId)}
        >
          {DEMO_ACTOR_LIST.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.label}
            </option>
          ))}
        </select>
      </label>
      {demo.busy ? (
        <span className="demo-note" role="status">
          {t("demo.switching")}
        </span>
      ) : (
        <span className="demo-note">{t("demo.full")}</span>
      )}
      {authError ? <span className="demo-note is-bad">{t("auth.demoSwitch")}</span> : null}
    </div>
  );
}

/** Fault injection and reset. Lives on the account screen, out of the way. */
export function DemoTools() {
  const { demo } = useApp();
  const { t } = useI18n();
  if (!demo) return null;
  return (
    <section className="demo-tools">
      <p className="muted">{t("demo.hint")}</p>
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
