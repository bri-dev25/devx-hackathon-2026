import { useEffect, useState } from "react";

import {
  connectWallet,
  fetchLovelace,
  formatAda,
  listWallets,
  type ConnectedWallet,
  type InstalledWallet,
} from "./chain";
import { readPublicConfig } from "./config";

const VIEWS = [
  {
    id: "desarrolladora",
    label: "Desarrolladora",
    line: "Emite un token por unidad (el boleto digital) y aprueba cada cesión; la comisión y la tesorería están en Settings.",
  },
  {
    id: "cede",
    label: "Quien cede",
    line: "Pide ceder su posición de compra a un precio acordado.",
  },
  {
    id: "entra",
    label: "Quien entra",
    line: "Paga y, en una sola transacción, recibe el token: quien cede cobra y la desarrolladora cobra su comisión.",
  },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

export function App() {
  const config = readPublicConfig();
  const [view, setView] = useState<ViewId>("desarrolladora");
  const active = VIEWS.find((item) => item.id === view) ?? VIEWS[0];

  return (
    <main>
      <header>
        <p className="eyebrow">Cesión de boleto · Cardano</p>
        <h1>Cedo mi pozo</h1>
        <p className="network">
          Red configurada: <strong>{config.network}</strong>
        </p>
        {config.problem ? <p className="note">{config.problem}</p> : null}
      </header>

      <WalletPanel />

      <div className="tabs" role="tablist" aria-label="Rol">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={item.id === view}
            aria-controls={`panel-${item.id}`}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <section
        className="panel"
        role="tabpanel"
        id={`panel-${active.id}`}
        aria-labelledby={`tab-${active.id}`}
      >
        <h2>{active.label}</h2>
        <p>{active.line}</p>
      </section>
    </main>
  );
}

function WalletPanel() {
  const config = readPublicConfig();
  const [wallets, setWallets] = useState<InstalledWallet[]>([]);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<ConnectedWallet | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setWallets(listWallets());
  }, []);

  async function connect(wallet: InstalledWallet) {
    setBusy(true);
    setStatus(null);
    setBalance(null);
    try {
      const next = await connectWallet(wallet.id);
      setSession({ ...next, name: wallet.name });
      setPicking(false);
      if (config.problem || config.network === "mainnet") {
        setStatus(config.problem ?? "mainnet no está habilitado.");
        return;
      }
      if (next.networkId === 1 || next.address.startsWith("addr1")) {
        setStatus("La billetera está en mainnet. Cambiala a preprod para ver el saldo.");
        return;
      }
      if (!next.address.startsWith("addr_test")) {
        setStatus("La billetera no devolvió una dirección de testnet (addr_test).");
        return;
      }
      if (!config.apiKey) {
        setStatus("Falta DEMETER_API_KEY en .env para consultar el saldo en preprod.");
        return;
      }
      const lovelace = await fetchLovelace(config.network, config.apiKey, next.address);
      setBalance(formatAda(lovelace));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    setSession(null);
    setBalance(null);
    setStatus(null);
    setPicking(false);
  }

  function onConnectClick() {
    if (wallets.length === 1) {
      void connect(wallets[0]);
      return;
    }
    setPicking((open) => !open);
  }

  return (
    <section className="wallet" aria-label="Billetera">
      {session ? (
        <div>
          <p>
            Conectada: <strong>{session.name}</strong>
          </p>
          <p className="address">{session.address}</p>
          {balance ? (
            <p>
              Saldo en {config.network}: <strong>{balance}</strong>
            </p>
          ) : null}
          {status ? <p className="note">{status}</p> : null}
          <button type="button" onClick={disconnect}>
            Desconectar
          </button>
        </div>
      ) : (
        <div>
          <button type="button" onClick={onConnectClick} disabled={busy || wallets.length === 0}>
            {busy ? "Conectando…" : "Conectar billetera"}
          </button>
          {wallets.length === 0 ? (
            <p className="note">No hay una billetera CIP-30 en este navegador.</p>
          ) : null}
          {!config.apiKey && !config.problem ? (
            <p className="note">
              DEMETER_API_KEY está vacío. La conexión muestra la dirección; el saldo en preprod
              necesita la clave en .env.
            </p>
          ) : null}
          {picking ? (
            <ul className="wallet-list">
              {wallets.map((wallet) => (
                <li key={wallet.id}>
                  <button type="button" onClick={() => void connect(wallet)} disabled={busy}>
                    {wallet.icon ? <img src={wallet.icon} alt="" width={20} height={20} /> : null}
                    {wallet.name}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}
