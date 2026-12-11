import { useState } from "react";
import { Link } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { DEMO_ACTOR_LIST, DEMO_ASSET } from "../demo/actors";
import { readPublicConfig } from "../config";
import { PropertyCard } from "../components/PropertyCard";
import { useBusy } from "../components/useBusy";
import { AddressValue, Banner, ErrorNote, Loading, Money, Row, Rows } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { SHOWCASE } from "../presentation/showcase";

export function ConnectScreen() {
  const app = useApp();
  const { t, fill } = useI18n();
  const config = readPublicConfig();
  const { pending, error, run } = useBusy();
  const [open, setOpen] = useState(false);
  const actor = DEMO_ACTOR_LIST.find((item) => item.address === app.session?.address);

  if (app.booting) return <Loading label={t.common.preparing} />;

  return (
    <>
      {config.blocked ? (
        <Banner tone="bad" title={t.errors.WRONG_NETWORK.title}>
          {config.raw === "mainnet" ? t.network.blockedMainnet : fill(t.network.blockedOther, { network: config.raw })}
        </Banner>
      ) : null}
      {config.previewNote ? <Banner tone="warn" title={t.errors.WRONG_NETWORK.title}>{t.network.preview}</Banner> : null}
      <ErrorNote error={error} />
      {app.authError ? (
        <Banner tone="warn" title={t.errors.ACCOUNT_CHANGED.title}>
          {app.authError === "DEMO_SWITCH" ? t.demo.switchFailed : t.errors.ACCOUNT_CHANGED.message}
        </Banner>
      ) : null}

      {app.session ? (
        <section className="page">
          <header className="page-head">
            <div>
              <p className="eyebrow">{actor ? t.actors[actor.id].name : t.account.identity}</p>
              <h1>{t.account.title}</h1>
              <p className="lede">{t.account.lede}</p>
            </div>
          </header>
          <Rows>
            <Row label={t.account.identity}>
              <AddressValue value={app.session.address} />
            </Row>
            <Row label={t.account.network}>{config.networkLabel}</Row>
            <Row label={t.account.walletNetwork}>{app.connection?.networkId === 1 ? t.account.mainnet : t.account.testnet}</Row>
          </Rows>
          <Balance />
          <div className="button-row">
            <Link className="button primary" to="/positions">
              {t.account.positions}
            </Link>
            <button type="button" className="button" onClick={() => void app.logout()}>
              {t.account.logout}
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="hero">
            <p className="trust-pill">{t.home.eyebrow}</p>
            <h1>{t.home.headline}</h1>
            <p className="subtitle">{t.home.subtitle}</p>
            <button
              type="button"
              className="button primary block"
              data-testid="login"
              disabled={pending || Boolean(config.blocked)}
              onClick={() => setOpen(true)}
            >
              {pending ? t.home.signing : t.home.signIn}
            </button>
            <p className="helper">{t.home.helper}</p>
            {open ? (
              <div className="wallet-panel">
                {app.mode === "demo" ? (
                  <>
                    <p>{t.wallet.demoChoose}</p>
                    <ul className="wallet-list">
                      {DEMO_ACTOR_LIST.map((item) => (
                        <li key={item.id}>
                          <button type="button" disabled={pending || app.demo?.busy} onClick={() => void app.demo?.switchActor(item.id)}>
                            {t.actors[item.id].name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <WalletPicker
                    pending={pending}
                    onConnect={(walletId) =>
                      void run(async () => {
                        await app.connectWallet(walletId);
                        await app.login();
                      })
                    }
                  />
                )}
                {app.mode === "live" ? <p className="muted">{t.wallet.network}</p> : null}
              </div>
            ) : null}
          </section>

          {app.mode === "demo" ? (
            <div className="featured">
              <PropertyCard
                featured
                reference={SHOWCASE.propertyReference}
                asset={SHOWCASE.asset}
                paidAmount={SHOWCASE.paidAmount}
                totalPrice={SHOWCASE.totalPrice}
                paidInstallments={SHOWCASE.paidInstallments}
                totalInstallments={SHOWCASE.totalInstallments}
                leftPill={t.pills.building}
                rightPill={fill(t.specs.installments, {
                  paid: SHOWCASE.paidInstallments,
                  total: SHOWCASE.totalInstallments,
                })}
                rightTone="neutral"
                developerName={t.actors.mock_developer.name}
              />
            </div>
          ) : null}

          <section className="how">
            <h2>{t.home.howTitle}</h2>
            <ol>
              {t.home.steps.map((step, index) => (
                <li key={step.title}>
                  <span className="num">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="faq">
            <h2>{t.home.faqTitle}</h2>
            {t.home.faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </section>
        </>
      )}
    </>
  );
}

function WalletPicker({ pending, onConnect }: { pending: boolean; onConnect: (walletId: string) => void }) {
  const { wallets, enterDemo } = useApp();
  const { t } = useI18n();
  if (wallets.length === 0) {
    return (
      <>
        <p>{t.wallet.none}</p>
        <p className="muted">{t.wallet.install}</p>
        <button type="button" className="button primary block" onClick={enterDemo}>
          {t.wallet.enterDemo}
        </button>
      </>
    );
  }
  return (
    <>
      <p>{t.wallet.choose}</p>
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
      <button type="button" className="button ghost" onClick={enterDemo}>
        {t.wallet.enterDemo}
      </button>
    </>
  );
}

function Balance() {
  const { balance, mode } = useApp();
  const { t } = useI18n();
  if (!balance) return null;
  const tusd = balance.assets.find((asset) => asset.assetId === DEMO_ASSET.id);
  return (
    <Rows>
      <Row label={t.account.ada}>
        <Money amount={balance.lovelace} asset={{ symbol: "ADA", decimals: 6 }} />
      </Row>
      {mode === "demo" && tusd ? (
        <Row label={DEMO_ASSET.symbol}>
          <Money amount={tusd.amount} asset={DEMO_ASSET} />
          <small>{t.account.tusdNote}</small>
        </Row>
      ) : null}
    </Rows>
  );
}
