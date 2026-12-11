import { DEMO_ACTOR_LIST } from "../demo/actors";
import { useApp } from "../app/AppContext";
import type { DemoFault } from "../demo/store";

const FAULTS: { id: DemoFault; label: string }[] = [
  { id: "INSUFFICIENT_FUNDS", label: "Saldo insuficiente" },
  { id: "TRANSACTION_EXPIRED", label: "Sesión expirada" },
  { id: "STALE_STATE", label: "Estado desactualizado" },
  { id: "FORBIDDEN", label: "Acceso prohibido" },
  { id: "SUBMISSION_UNKNOWN", label: "Envío incierto" },
];

export function DemoDock() {
  const { demo, authError } = useApp();
  if (!demo) return null;
  return (
    <section className="demo-dock" aria-label="Modo demo / datos simulados">
      <p className="demo-kicker">Modo demo / datos simulados</p>
      <div className="actor-list" role="radiogroup" aria-label="Identidad de demostración">
        {DEMO_ACTOR_LIST.map((actor) => (
          <button
            key={actor.id}
            type="button"
            role="radio"
            aria-checked={actor.id === demo.actorId}
            data-testid={`actor-${actor.id}`}
            disabled={demo.busy}
            onClick={() => void demo.switchActor(actor.id)}
          >
            <strong>{actor.label}</strong>
            <span>{actor.hint}</span>
          </button>
        ))}
      </div>
      <p className="muted">Elegir una identidad firma el ingreso de demostración y conserva los contratos ya creados.</p>
      {authError ? <p className="form-error">{authError}</p> : null}
      <details>
        <summary>Escenarios de prueba</summary>
        <div className="faults">
          {FAULTS.map((item) => (
            <button key={item.id} type="button" className="button" onClick={() => demo.setFault(item.id)}>
              {item.label}
            </button>
          ))}
          <button type="button" className="button" onClick={() => demo.armSignatureRejection()}>
            Rechazar la próxima firma
          </button>
          <button type="button" className="button ghost" onClick={() => demo.setFault(null)}>
            Quitar escenario
          </button>
        </div>
        {demo.fault ? <p className="muted">Próxima operación: {demo.fault}</p> : null}
        {demo.rejectArmed ? <p className="muted">La próxima firma se rechaza.</p> : null}
      </details>
      <div className="dock-actions">
        <button type="button" className="button" data-testid="reset-demo" onClick={() => void demo.reset()}>
          Restablecer datos demo
        </button>
        <button type="button" className="button ghost" onClick={demo.exitDemo}>
          Salir del modo demo
        </button>
      </div>
    </section>
  );
}
