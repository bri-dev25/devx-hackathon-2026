import { useNavigate } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DemoTools } from "../components/DemoDock";
import { EnvironmentSwitch } from "./ConnectScreen";
import { Icon } from "../components/icons";
import { readPublicConfig } from "../config";
import { Banner, Card, Money, Page, Row, Rows } from "../components/ui";
import { Callout, Line, Lines, SectionHead } from "../components/workspace";
import { useI18n } from "../i18n/LanguageProvider";
import { DEMO_ASSET } from "../demo/actors";
import { partyName } from "../lib/people";
import { initials } from "../lib/property";

/**
 * Mi cuenta: who is signed in, which wallet is connected, and on what network.
 *
 * Nothing here is editable. The protocol authenticates a payment key, not a
 * profile, so there is no account to manage — only the connection to show and
 * a way out of it.
 */
export function AccountScreen() {
  const app = useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const config = readPublicConfig();
  const onMainnet = app.connection?.networkId === 1;
  const who = app.session ? partyName(app.session.address) : null;

  if (!app.session || !who) return null;

  return (
    <Page title={t("account.title")} lede={t("account.lede")}>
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

      <Card>
        <div className="account-identity">
          <span className="avatar" aria-hidden="true">
            {initials(who.text)}
          </span>
          <div>
            <strong>{who.text}</strong>
            <span>{app.mode === "demo" ? t("account.demoProfile") : t("account.liveProfile")}</span>
          </div>
        </div>
        <Rows>
          <Row label={t("account.address")}>
            <code className="mono" title={app.session.address}>
              {who.kind === "address" ? who.text : app.session.address}
            </code>
          </Row>
          <Row label={t("account.network")}>{app.session.network}</Row>
        </Rows>
      </Card>

      <section className="stack">
        <SectionHead title={t("account.connection")} />
        <div className="card">
          <Lines>
            <Line
              icon="pay"
              tone={app.connection ? "good" : "warn"}
              title={app.connection ? t("account.connected") : t("account.notConnected")}
              body={
                app.connection
                  ? t("account.walletId", { id: app.connection.walletId })
                  : t("account.notConnectedBody")
              }
            />
            <Line
              icon="shield"
              tone={onMainnet ? "warn" : "good"}
              title={t("account.walletNetwork")}
              body={onMainnet ? t("connect.mainnet") : t("connect.testnet")}
            >
              <span className="env-chip" data-env={app.mode}>
                {app.mode === "demo" ? t("env.demo") : t("env.preprod")}
              </span>
            </Line>
          </Lines>
          {app.balance ? (
            <Rows>
              <Row label={t("connect.ada")}>
                <Money amount={app.balance.lovelace} asset={{ symbol: "ADA", decimals: 6 }} />
              </Row>
              {app.mode === "demo" && app.balance.assets.find((asset) => asset.assetId === DEMO_ASSET.id) ? (
                <Row label={t("connect.tusd")}>
                  <Money
                    amount={app.balance.assets.find((asset) => asset.assetId === DEMO_ASSET.id)?.amount ?? "0"}
                    asset={DEMO_ASSET}
                  />
                  <small>{t("connect.tusdNote")}</small>
                </Row>
              ) : null}
            </Rows>
          ) : null}
          <Callout>{app.mode === "demo" ? t("account.demoNote") : t("account.liveNote")}</Callout>
          <EnvironmentSwitch />
          <div className="button-row">
            <button
              type="button"
              className="button"
              data-testid="logout"
              onClick={() =>
                void app.logout().then(() => {
                  navigate("/connect");
                })
              }
            >
              <Icon name="logout" size={18} />
              {t("account.logout")}
            </button>
          </div>
        </div>
      </section>

      {app.demo ? (
        <section className="stack">
          <SectionHead title={t("account.demoTools")} />
          <div className="card">
            <DemoTools />
          </div>
        </section>
      ) : null}
    </Page>
  );
}
