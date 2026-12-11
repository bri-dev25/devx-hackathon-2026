import { Link } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST } from "../demo/actors";
import { DEMO_ASSET } from "../demo/actors";
import { readPublicConfig } from "../config";
import { AddressValue, Banner, Card, ErrorNote, Loading, Money, Page, Row, Rows } from "../components/ui";
import { useBusy } from "../components/useBusy";

export function ConnectScreen() {
  const app = useApp();
  const config = readPublicConfig();
  const { pending, error, run } = useBusy();
  const actor = DEMO_ACTOR_LIST.find((item) => item.address === app.session?.address);

  if (app.booting) return <Loading label="Preparando la sesión" />;

  return (
    <Page
      title="Ingreso"
      lede="Conectá la billetera y firmá el ingreso. Los permisos salen de cada contrato, no de un rol elegido acá."
    >
      {config.blocked ? <Banner tone="bad" title="Red no disponible">{config.blocked}</Banner> : null}
      {config.previewNote ? <Banner tone="warn" title="Red de prueba">{config.previewNote}</Banner> : null}
      <ErrorNote error={error} />
      {app.authError ? <Banner tone="warn" title="Cuenta">{app.authError}</Banner> : null}

      {app.session ? (
        <Card title="Sesión activa">
          <Rows>
            <Row label="Identidad">
              <AddressValue value={app.session.address} />
              {actor ? <small>{actor.label}</small> : null}
            </Row>
            <Row label="Red prevista">{config.networkLabel}</Row>
            <Row label="Red de la billetera">
              {app.connection?.networkId === 1 ? "Principal" : "Prueba (no distingue Preprod por sí sola)"}
            </Row>
          </Rows>
          <Balance />
          <div className="button-row">
            <Link className="button primary" to="/offers">
              Ir a ofertas
            </Link>
            <button type="button" className="button" onClick={() => void app.logout()}>
              Cerrar sesión
            </button>
          </div>
        </Card>
      ) : (
        <Card title={app.mode === "demo" ? "Billetera demo" : "Billetera"}>
          {app.mode === "demo" ? (
            <p>Elegí una identidad en el panel «Modo demo / datos simulados». Esa elección firma el ingreso de prueba.</p>
          ) : (
            <WalletPicker
              pending={pending}
              onConnect={(walletId) => void run(() => app.connectWallet(walletId))}
            />
          )}
          {app.connection ? <Balance /> : null}
          <button
            type="button"
            className="button primary"
            data-testid="login"
            disabled={pending || Boolean(config.blocked) || (app.mode === "live" && !app.connection)}
            onClick={() =>
              void run(async () => {
                if (app.mode === "demo" && !app.connection) await app.connectWallet("demo");
                await app.login();
              })
            }
          >
            {pending ? "Firmando ingreso…" : "Firmar ingreso"}
          </button>
          {app.mode === "live" ? (
            <p className="muted">
              La firma prueba que controlás la cuenta. No pedimos la semilla. El SDK de negocio confirma que la red sea Preprod.
            </p>
          ) : null}
        </Card>
      )}

      {app.mode === "live" ? (
        <Card title="Recorrido de demostración">
          <p>Si todavía no está conectado el SDK de negocio, podés recorrer activación, pago y cesión con tres identidades de prueba.</p>
          <button type="button" className="button" onClick={app.enterDemo}>
            Entrar al modo demo
          </button>
        </Card>
      ) : null}
    </Page>
  );
}

function WalletPicker({ pending, onConnect }: { pending: boolean; onConnect: (walletId: string) => void }) {
  const { wallets } = useApp();
  if (wallets.length === 0) {
    return <p>No encontramos una billetera de Cardano en este navegador.</p>;
  }
  return (
    <ul className="wallet-list">
      {wallets.map((wallet) => (
        <li key={wallet.id}>
          <button type="button" disabled={pending} onClick={() => onConnect(wallet.id)}>
            {wallet.icon ? <img src={wallet.icon} alt="" width={20} height={20} /> : null}
            {wallet.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Balance() {
  const { balance, mode } = useApp();
  if (!balance) return null;
  const tusd = balance.assets.find((asset) => asset.assetId === DEMO_ASSET.id);
  return (
    <Rows>
      <Row label="ADA en la billetera">
        <Money amount={balance.lovelace} asset={{ symbol: "ADA", decimals: 6 }} />
      </Row>
      {mode === "demo" && tusd ? (
        <Row label="tUSD de prueba">
          <Money amount={tusd.amount} asset={DEMO_ASSET} />
          <small>No es USD.</small>
        </Row>
      ) : null}
    </Rows>
  );
}
