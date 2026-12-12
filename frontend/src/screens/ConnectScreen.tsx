import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST } from "../demo/actors";
import { readPublicConfig } from "../config";
import { Banner, Card, ErrorNote, Loading, Page } from "../components/ui";
import { Callout } from "../components/workspace";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";
import { initials } from "../lib/property";

/**
 * Signing in. Nothing else: once there is a session this redirects to the
 * account screen, so the signed-in state is never two screens in two shapes.
 *
 * The browser asks the wallet to sign a challenge the SDK issued. No seed
 * phrase, no private key, and no transaction is built here.
 */
export function ConnectScreen() {
  const app = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const config = readPublicConfig();
  const { pending, error, run } = useBusy();
  const onMainnet = app.connection?.networkId === 1;

  useEffect(() => {
    if (app.session) navigate("/", { replace: true });
  }, [app.session, navigate]);

  if (app.booting) return <Loading label={t("loading.session")} />;

  return (
    <Page title={t("connect.title")} lede={t("connect.lede")}>
      {config.blocked ? (
        <Banner tone="bad" title={t("banner.blocked")}>
          {config.blocked}
        </Banner>
      ) : null}
      {config.previewNote ? (
        <Banner tone="warn" title={t("banner.preview")}>
          {config.previewNote}
        </Banner>
      ) : null}
      <ErrorNote error={error} />
      {app.authError ? (
        <Banner tone="warn" title={t("banner.account")}>
          {t(authMessage(app.authError))}
        </Banner>
      ) : null}

      {app.mode === "demo" ? (
        <Card title={t("connect.demoWallet")}>
          <p className="muted">{t("connect.demoPick")}</p>
          <ul className="actor-choices">
            {DEMO_ACTOR_LIST.map((actor) => (
              <li key={actor.id}>
                <button
                  type="button"
                  className="wallet-choice"
                  data-testid={`actor-${actor.id}`}
                  disabled={pending || app.demo?.busy}
                  onClick={() => void app.demo?.switchActor(actor.id)}
                >
                  <span className="avatar" aria-hidden="true">
                    {initials(actor.label)}
                  </span>
                  <span>
                    <strong>{actor.label}</strong>
                    <small>{actor.hint}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Callout>{t("connect.demoNote")}</Callout>
          <div className="button-row">
            <button type="button" className="button ghost" onClick={app.demo?.exitDemo}>
              {t("demo.exit")}
            </button>
          </div>
        </Card>
      ) : (
        <Card title={t("connect.wallet")}>
          <div className="wallet-panel">
            <span className="env-chip" data-env={onMainnet ? "demo" : "live"}>
              {t("env.preprod")}
            </span>
            <p className="muted">{t("connect.preprodBody")}</p>
            <WalletPicker
              pending={pending}
              selectedId={app.connection?.walletId}
              onConnect={(walletId) => void run(() => app.connectWallet(walletId))}
            />
            {app.wallets.length === 0 ? (
              <button type="button" className="button primary" onClick={app.enterDemo}>
                {t("connect.enterDemo")}
              </button>
            ) : (
              <button
                type="button"
                className="button primary"
                data-testid="login"
                disabled={pending || Boolean(config.blocked) || !app.connection}
                onClick={() => void run(() => app.login())}
              >
                {pending ? t("connect.signing") : t("connect.signIn")}
              </button>
            )}
            <p className="muted">{t("connect.seed")}</p>
          </div>
        </Card>
      )}

      {app.mode === "live" ? (
        <Card title={t("connect.demoTour")}>
          <p className="muted">{t("connect.demoTourBody")}</p>
          {app.wallets.length > 0 ? (
            <button type="button" className="button" onClick={app.enterDemo}>
              {t("connect.enterDemo")}
            </button>
          ) : null}
        </Card>
      ) : null}
    </Page>
  );
}

function WalletPicker({
  pending,
  selectedId,
  onConnect,
}: {
  pending: boolean;
  selectedId?: string;
  onConnect: (walletId: string) => void;
}) {
  const { wallets } = useApp();
  const { t } = useI18n();
  if (wallets.length === 0) {
    return (
      <div>
        <strong>{t("connect.noWallet")}</strong>
        <p className="muted">{t("connect.noWalletBody")}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="muted">{t("connect.detected")}</p>
      <ul className="wallet-choices">
        {wallets.map((wallet) => (
          <li key={wallet.id}>
            <button
              type="button"
              className="wallet-choice"
              aria-pressed={selectedId === wallet.id}
              disabled={pending}
              onClick={() => onConnect(wallet.id)}
            >
              {wallet.icon ? <img src={wallet.icon} alt="" width={28} height={28} /> : null}
              <span>
                <strong>{wallet.name}</strong>
                <small>{t("connect.localSign")}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Auth failures arrive as a code; a person needs a sentence. */
function authMessage(code: string) {
  if (code === "ACCOUNT_CHANGED") return "auth.accountChanged" as const;
  if (code === "DEMO_SWITCH") return "auth.demoSwitch" as const;
  return "auth.generic" as const;
}
