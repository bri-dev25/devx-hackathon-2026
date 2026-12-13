import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { APP_ROUTE } from "../app/mode";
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
  const [params] = useSearchParams();
  const onMainnet = app.connection?.networkId === 1;

  /**
   * Where to land once signed in. `next` carries the private link the visitor
   * followed; only an in-app path is accepted, so a crafted link can never
   * send someone off site after they authenticate.
   */
  const next = safeNext(params.get("next"));

  useEffect(() => {
    if (app.session) navigate(next, { replace: true });
  }, [app.session, navigate, next]);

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
            <button
              type="button"
              className="button primary"
              data-testid="login"
              disabled={pending || Boolean(config.blocked) || !app.connection}
              onClick={() => void run(() => app.login())}
            >
              {pending ? t("connect.signing") : t("connect.signIn")}
            </button>
            <p className="muted">{t("connect.seed")}</p>
          </div>
        </Card>
      )}

      <EnvironmentSwitch />
    </Page>
  );
}

/**
 * The one control that changes environment, in both directions.
 *
 * Deliberately a single quiet line rather than a card with its own pitch:
 * choosing an environment is a setting, not a step in signing in.
 */
export function EnvironmentSwitch() {
  const { mode, enterDemo, demo } = useApp();
  const { t } = useI18n();
  return (
    <p className="env-switch">
      <span>{mode === "demo" ? t("env.demoBody") : t("env.preprodBody")}</span>
      <button
        type="button"
        className="link-button"
        data-testid="switch-env"
        onClick={() => (mode === "demo" ? demo?.exitDemo() : enterDemo())}
      >
        {mode === "demo" ? t("env.goLive") : t("env.goDemo")}
      </button>
    </p>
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

/**
 * A `next` worth following: a single in-app path. Anything protocol-relative
 * ("//evil.example") or absolute is discarded in favour of the dashboard.
 */
function safeNext(raw: string | null): string {
  if (!raw) return APP_ROUTE;
  const value = decodeURIComponent(raw);
  if (!value.startsWith("/") || value.startsWith("//")) return APP_ROUTE;
  return value;
}

/** Auth failures arrive as a code; a person needs a sentence. */
function authMessage(code: string) {
  if (code === "ACCOUNT_CHANGED") return "auth.accountChanged" as const;
  if (code === "DEMO_SWITCH") return "auth.demoSwitch" as const;
  return "auth.generic" as const;
}
