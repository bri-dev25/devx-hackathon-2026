import { Link } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST, DEMO_ASSET } from "../demo/actors";
import { readPublicConfig } from "../config";
import { DemoTools } from "../components/DemoDock";
import { AddressValue, Banner, Card, ErrorNote, Loading, Money, Page, Row, Rows } from "../components/ui";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/LanguageProvider";

export function ConnectScreen() {
  const app = useApp();
  const { t } = useI18n();
  const config = readPublicConfig();
  const { pending, error, run } = useBusy();
  const actor = DEMO_ACTOR_LIST.find((item) => item.address === app.session?.address);
  const onMainnet = app.connection?.networkId === 1;

  if (app.booting) return <Loading label={t("loading.session")} />;

  return (
    <Page title={t("connect.title")} lede={t("connect.lede")}>
      {config.blocked ? <Banner tone="bad" title={t("banner.blocked")}>{config.blocked}</Banner> : null}
      {config.previewNote ? <Banner tone="warn" title={t("banner.preview")}>{config.previewNote}</Banner> : null}
      <ErrorNote error={error} />
      {app.authError ? <Banner tone="warn" title={t("banner.account")}>{app.authError}</Banner> : null}

      {app.session ? (
        <Card title={t("connect.session")}>
          <Rows>
            <Row label={t("connect.identity")}>
              <AddressValue value={app.session.address} />
              {actor ? <small>{actor.label}</small> : null}
            </Row>
            <Row label={t("connect.expectedNetwork")}>{config.networkLabel}</Row>
            <Row label={t("connect.walletNetwork")}>{onMainnet ? t("connect.mainnet") : t("connect.testnet")}</Row>
          </Rows>
          <Balance />
          <div className="button-row">
            <Link className="button primary" to="/offers">
              {t("connect.goOffers")}
            </Link>
            <button type="button" className="button" onClick={() => void app.logout()}>
              {t("connect.logout")}
            </button>
          </div>
        </Card>
      ) : (
        <Card title={app.mode === "demo" ? t("connect.demoWallet") : t("connect.wallet")}>
          <div className="wallet-panel">
            <span className="network-chip" data-tone={onMainnet ? "warn" : "good"}>
              {t("connect.preprod")}
            </span>
            <p>{t("connect.preprodBody")}</p>
            {app.mode === "demo" ? (
              <p>{t("connect.demoPick")}</p>
            ) : (
              <WalletPicker
                pending={pending}
                selectedId={app.connection?.walletId}
                onConnect={(walletId) => void run(() => app.connectWallet(walletId))}
              />
            )}
            {app.connection ? <Balance /> : null}
            {app.mode === "live" && app.wallets.length === 0 ? (
              <button type="button" className="button primary" onClick={app.enterDemo}>
                {t("connect.enterDemo")}
              </button>
            ) : (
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
                {pending ? t("connect.signing") : t("connect.signIn")}
              </button>
            )}
            {app.mode === "live" && app.wallets.length > 0 ? (
              <p className="muted">{t("connect.seed")}</p>
            ) : null}
          </div>
        </Card>
      )}

      {app.mode === "demo" ? (
        <Card>
          <DemoTools />
        </Card>
      ) : (
        <Card title={t("connect.demoTour")}>
          <p>{t("connect.demoTourBody")}</p>
          {app.wallets.length > 0 ? (
            <button type="button" className="button" onClick={app.enterDemo}>
              {t("connect.enterDemo")}
            </button>
          ) : null}
        </Card>
      )}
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

function Balance() {
  const { balance, mode } = useApp();
  const { t } = useI18n();
  if (!balance) return null;
  const tusd = balance.assets.find((asset) => asset.assetId === DEMO_ASSET.id);
  return (
    <Rows>
      <Row label={t("connect.ada")}>
        <Money amount={balance.lovelace} asset={{ symbol: "ADA", decimals: 6 }} />
      </Row>
      {mode === "demo" && tusd ? (
        <Row label={t("connect.tusd")}>
          <Money amount={tusd.amount} asset={DEMO_ASSET} />
          <small>{t("connect.tusdNote")}</small>
        </Row>
      ) : null}
    </Rows>
  );
}
