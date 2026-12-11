import { NavLink, Outlet } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DemoDock } from "./DemoDock";

const LINKS = [
  { to: "/offers", label: "Ofertas" },
  { to: "/positions", label: "Posiciones" },
  { to: "/transfers", label: "Cesiones" },
];

export function Shell() {
  const { mode, session, demo } = useApp();
  return (
    <div className="shell">
      <aside className="side">
        <NavLink to={session ? "/offers" : "/connect"} className="brand">
          <span>Cedo mi pozo</span>
          <small>Posiciones contractuales</small>
        </NavLink>
        <nav className="side-nav" aria-label="Secciones">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to}>
              {link.label}
            </NavLink>
          ))}
          <NavLink to="/connect">Cuenta</NavLink>
        </nav>
        {mode === "demo" ? <DemoDock /> : null}
      </aside>
      <div className="workspace">
        {mode === "demo" ? (
          <p className="demo-banner" data-testid="demo-banner">
            Modo demo / datos simulados
          </p>
        ) : null}
        <div className="canvas" key={session?.userId ?? "signed-out"}>
          <Outlet />
        </div>
        <footer className="legal">
          El identificador de la posición no acredita la propiedad registral del inmueble. La cesión jurídica depende de los
          acuerdos entre las partes.
          {demo ? " Los importes de esta vista son tUSD de prueba, no dólares." : null}
        </footer>
      </div>
    </div>
  );
}
