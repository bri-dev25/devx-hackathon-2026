import { useI18n } from "../i18n/LanguageProvider";
import { formatAmountDisplay } from "../lib/money";
import { Icon } from "./icons";

/**
 * The three stages of a contract's life, drawn rather than described.
 *
 * Each stage says who signs it, because that is the question an evaluator
 * actually has — the protocol's whole shape is "which signatures does this
 * step need" (docs/DECISIONS.md D11).
 */
export function FlowDiagram() {
  const { t } = useI18n();
  const stages = [
    { title: t("landing.step1Title"), body: t("landing.step1Body"), who: t("landing.step1Who") },
    { title: t("landing.step2Title"), body: t("landing.step2Body"), who: t("landing.step2Who") },
    { title: t("landing.step3Title"), body: t("landing.step3Body"), who: t("landing.step3Who") },
  ];
  return (
    <div className="flow">
      {stages.map((stage, index) => (
        <div className="flow-item" key={stage.title}>
          <div className="flow-stage">
            <span className="flow-index">{String(index + 1).padStart(2, "0")}</span>
            <h3>{stage.title}</h3>
            <p>{stage.body}</p>
            <p className="flow-who">
              <Icon name="check" size={14} />
              {stage.who}
            </p>
          </div>
          {index < stages.length - 1 ? (
            <span className="flow-arrow" aria-hidden="true">
              <Icon name="arrowRight" size={20} />
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/**
 * Delivery versus payment, as a picture.
 *
 * One payment goes in at the top and three outcomes come out at the bottom, at
 * the same instant. This is the one thing the protocol does that a spreadsheet
 * and a lawyer cannot, so it gets a diagram rather than a paragraph.
 *
 * The figures are a worked example, labelled as one. They are written as whole
 * units and formatted for the active locale; the real numbers always come from
 * the SDK's quote, never from here.
 */
export function SettlementDiagram() {
  const { t, locale } = useI18n();
  const n = (units: string) => formatAmountDisplay(units, 0, locale);
  return (
    <div className="settle">
      <div className="settle-in">
        <span className="settle-label">{t("landing.dvpIn")}</span>
        <strong className="settle-figure">{n("52000")}</strong>
        <span className="settle-note">{t("landing.dvpInNote")}</span>
      </div>

      <div className="settle-fan" aria-hidden="true">
        <span className="settle-stem" />
        <span className="settle-arrow">
          <Icon name="arrowRight" size={18} />
        </span>
      </div>

      <div className="settle-out">
        <div className="settle-row">
          <div>
            <span className="settle-label">{t("landing.dvpOut1")}</span>
            <span className="settle-note">{t("landing.dvpOut1Note")}</span>
          </div>
          <strong>{n("51480")}</strong>
        </div>
        <div className="settle-row">
          <div>
            <span className="settle-label">{t("landing.dvpOut2")}</span>
            <span className="settle-note">{t("landing.dvpOut2Note")}</span>
          </div>
          <strong className="settle-fee">{n("520")}</strong>
        </div>
        {/* No figure in the right-hand column here: the other two rows are
            money collected, and a big number beside "becomes the holder"
            reads as a third payment when it is debt taken on. */}
        <div className="settle-row is-title">
          <div>
            <span className="settle-label">{t("landing.dvpOut3")}</span>
            <span className="settle-note">{t("landing.dvpOut3Note", { amount: n("55260") })}</span>
          </div>
          <span className="settle-mark" aria-hidden="true">
            <Icon name="check" size={16} />
          </span>
        </div>
      </div>

      <p className="settle-atomic">
        <Icon name="shield" size={18} />
        {t("landing.dvpAtomic")}
      </p>
      <p className="settle-example">{t("landing.dvpExample")}</p>
    </div>
  );
}
