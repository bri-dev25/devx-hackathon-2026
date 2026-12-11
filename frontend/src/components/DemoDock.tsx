import { DEMO_ACTOR_LIST } from "../demo/actors";
import { useApp } from "../app/AppContext";
import { useI18n } from "../i18n/I18nProvider";
import type { DemoFault } from "../demo/store";

const FAULTS: DemoFault[] = ["INSUFFICIENT_FUNDS", "TRANSACTION_EXPIRED", "STALE_STATE", "FORBIDDEN", "SUBMISSION_UNKNOWN"];

export function DemoDock() {
  const { demo, authError } = useApp();
  const { t, fill } = useI18n();
  if (!demo) return null;
  const authCopy =
    authError === "ACCOUNT_CHANGED" ? t.errors.ACCOUNT_CHANGED.message : authError === "DEMO_SWITCH" ? t.demo.switchFailed : authError;
  return (
    <section className="demo-dock" aria-label={t.demo.banner}>
      <div className="actor-list" role="radiogroup" aria-label={t.demo.roleLabel}>
        {DEMO_ACTOR_LIST.map((actor) => (
          <button
            key={actor.id}
            type="button"
            role="radio"
            aria-checked={actor.id === demo.actorId}
            title={t.actors[actor.id].hint}
            data-testid={`actor-${actor.id}`}
            disabled={demo.busy}
            onClick={() => void demo.switchActor(actor.id)}
          >
            <strong>{t.actors[actor.id].name}</strong>
            <span>{t.actors[actor.id].hint}</span>
          </button>
        ))}
      </div>
      {authCopy ? <p className="form-error">{authCopy}</p> : null}
      <details>
        <summary>{t.demo.scenarios}</summary>
        <div className="faults">
          {FAULTS.map((id) => (
            <button key={id} type="button" className="button" onClick={() => demo.setFault(id)}>
              {t.demo.faults[id]}
            </button>
          ))}
          <button type="button" className="button" onClick={() => demo.armSignatureRejection()}>
            {t.demo.reject}
          </button>
          <button type="button" className="button ghost" onClick={() => demo.setFault(null)}>
            {t.demo.clear}
          </button>
        </div>
        {demo.fault ? <p className="muted">{fill(t.demo.next, { code: demo.fault })}</p> : null}
        {demo.rejectArmed ? <p className="muted">{t.demo.rejectArmed}</p> : null}
        <div className="dock-actions">
          <button type="button" className="button" data-testid="reset-demo" onClick={() => void demo.reset()}>
            {t.demo.reset}
          </button>
          <button type="button" className="button ghost" onClick={demo.exitDemo}>
            {t.demo.exit}
          </button>
        </div>
      </details>
    </section>
  );
}
