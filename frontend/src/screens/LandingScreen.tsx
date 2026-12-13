import { Link } from "react-router-dom";

import { useApp } from "../app/AppContext";
import { FlowDiagram, SettlementDiagram } from "../components/diagrams";
import { Icon } from "../components/icons";
import { Faq, VerifiedMark } from "../components/ui";
import { useI18n } from "../i18n/LanguageProvider";
import { copy, propertyProfile } from "../lib/properties";

export const REPO_URL = "https://github.com/bri-dev25/devx-hackathon-2026";

/**
 * Public landing. Renders with no wallet and no SDK call, so it is the one
 * screen that is always available — including while the business service is
 * still being wired up.
 *
 * Ordered to answer, in this sequence: what is broken, how this works, what
 * actually happens when a contract changes hands, and what this is not. The
 * product view comes after all of that and is deliberately small — leading
 * with a photograph of a building makes the page read as a listings portal,
 * which is the one thing this is not.
 */
export function LandingScreen() {
  const { t, locale } = useI18n();
  const { enterDemo } = useApp();
  const sample = propertyProfile("Rojas 1798 · Villa Crespo");

  return (
    <div className="landing">
      <section className="hero">
        <p className="hero-eyebrow">
          <Icon name="shield" size={18} />
          {t("landing.eyebrow")}
        </p>
        <h1>{t("landing.title")}</h1>
        <p className="hero-lede">{t("landing.lede")}</p>
        <div className="hero-actions">
          <Link className="button primary block" to="/connect" data-testid="landing-connect">
            {t("landing.connect")}
          </Link>
          <button type="button" className="button block" onClick={enterDemo} data-testid="landing-demo">
            {t("landing.demo")}
          </button>
        </div>
        <p className="hero-note">{t("landing.roleNote")}</p>
      </section>

      <section className="landing-section">
        <h2>{t("landing.problemTitle")}</h2>
        <div className="problems">
          <div className="problem">
            <h3>{t("landing.problem1Title")}</h3>
            <p>{t("landing.problem1Body")}</p>
          </div>
          <div className="problem">
            <h3>{t("landing.problem2Title")}</h3>
            <p>{t("landing.problem2Body")}</p>
          </div>
          <div className="problem">
            <h3>{t("landing.problem3Title")}</h3>
            <p>{t("landing.problem3Body")}</p>
          </div>
        </div>
        <p className="problem-close">{t("landing.problemClose")}</p>
      </section>

      <section className="landing-section">
        <h2>{t("landing.howTitle")}</h2>
        <FlowDiagram />
      </section>

      {/* The core of the product, and the only part that needs a drawing. */}
      <section className="landing-section settle-section">
        <h2>{t("landing.dvpTitle")}</h2>
        <p className="section-lede">{t("landing.dvpLede")}</p>
        <SettlementDiagram />
      </section>

      <section className="landing-section">
        <h2>{t("landing.appTitle")}</h2>
        <article className="property-card is-preview" aria-hidden="true">
          <div className="property-photo">
            <img src={sample.photo} alt="" loading="lazy" decoding="async" />
            <div className="photo-pills">
              <span data-tone="neutral">{t("pill.construction")}</span>
              <span data-tone="good">{t("pill.upToDate")}</span>
            </div>
          </div>
          <div className="property-body">
            <header className="property-head">
              <h2>{sample.name}</h2>
              <p className="specs">{copy(locale, sample.specs)}</p>
            </header>
            <div className="plan-progress">
              <span className="plan-progress-count">{t("pill.installments", { paid: 12, total: 30 })}</span>
              <span className="plan-progress-pct">40%</span>
              <div className="progress tone-good">
                <span style={{ width: "40%" }} />
              </div>
            </div>
            <dl className="card-metrics">
              <div>
                <dt>{t("home.paidCaption")}</dt>
                <dd>
                  75.840 <span>tUSD</span>
                </dd>
              </div>
              <div>
                <dt>{t("card.nextDue")}</dt>
                <dd>15/07/2028</dd>
              </div>
            </dl>
            <div className="developer-row">
              <div />
              <div className="listing-ref">
                <span>{copy(locale, sample.source)}</span>
                <VerifiedMark label={t("card.listingVerified")} />
              </div>
            </div>
          </div>
        </article>
        <p className="preview-note">{t("landing.previewNote")}</p>
      </section>

      <section className="landing-section">
        <h2>{t("landing.benefitsTitle")}</h2>
        <div className="benefits">
          <div className="benefit">
            <h3>{t("landing.devTitle")}</h3>
            <ul>
              <li>{t("landing.dev1")}</li>
              <li>{t("landing.dev2")}</li>
              <li>{t("landing.dev3")}</li>
            </ul>
          </div>
          <div className="benefit">
            <h3>{t("landing.buyerTitle")}</h3>
            <ul>
              <li>{t("landing.buyer1")}</li>
              <li>{t("landing.buyer2")}</li>
              <li>{t("landing.buyer3")}</li>
            </ul>
          </div>
          <div className="benefit">
            <h3>{t("landing.newBuyerTitle")}</h3>
            <ul>
              <li>{t("landing.newBuyer1")}</li>
              <li>{t("landing.newBuyer2")}</li>
              <li>{t("landing.newBuyer3")}</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Says the boundary out loud, so nobody reads this as a marketplace. */}
      <section className="landing-section">
        <h2>{t("landing.notTitle")}</h2>
        <ul className="nots">
          <li>{t("landing.not1")}</li>
          <li>{t("landing.not2")}</li>
          <li>{t("landing.not3")}</li>
        </ul>
      </section>

      <section className="landing-section">
        <h2>{t("landing.faqTitle")}</h2>
        <div className="faq-list">
          <Faq question={t("landing.faq1Q")} answer={t("landing.faq1A")} />
          <Faq question={t("landing.faq2Q")} answer={t("landing.faq2A")} />
          <Faq question={t("landing.faq3Q")} answer={t("landing.faq3A")} />
          <Faq question={t("landing.faq4Q")} answer={t("landing.faq4A")} />
        </div>
      </section>

      <section className="landing-section repo">
        <p>{t("landing.repoBody")}</p>
        <a className="button" href={REPO_URL} target="_blank" rel="noreferrer" data-testid="repo-link">
          {t("landing.repo")}
        </a>
      </section>
    </div>
  );
}
