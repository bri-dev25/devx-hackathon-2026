import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type {
  Position,
  PositionSummary,
  TransactionSession,
  TransferQuote,
  TransferRequest,
} from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { DEMO_ACTOR_LIST } from "../demo/actors";
import { useI18n } from "../i18n/LanguageProvider";
import { explorerTxUrl } from "../lib/explorer";
import { parseMajorUnits } from "../lib/money";
import { Check, Chevron, LaceMark, Lock } from "./icons";
import { luxText, type LuxKey, type LuxLang } from "./strings";
import { feePercent, formatWhen, lookFor, money, shortAddress, shortHash } from "./units";
import "./luxury.css";

type Role = "holder" | "dev" | "buyer";
type Op = "pay" | "dvp";
/** The operations that really put a transaction in front of the wallet. */
type SignKind = "pay" | "execute";

const DEAD = new Set(["REJECTED", "CANCELLED", "STALE", "COMPLETED"]);
const ROLE_LABEL: Record<Role, LuxKey> = { holder: "role_holder", dev: "role_dev", buyer: "role_buyer" };
const ROLE_PKH: Record<Role, string> = { holder: "holder_pkh", dev: "developer_pkh", buyer: "buyer_pkh" };

export function LuxuryApp() {
  const { locale, setLocale } = useI18n();
  const lang: LuxLang = locale === "en" ? "en" : "es";
  const t = useCallback(
    (key: LuxKey, vars?: Record<string, string | number>) => luxText(lang, key, vars),
    [lang],
  );

  const app = useApp();
  const ws = useWorkspace();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Position | null>(null);
  const [op, setOp] = useState<Op>("pay");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [buyerField, setBuyerField] = useState("");
  const [priceField, setPriceField] = useState("");
  const [err, setErr] = useState("");
  const [showHist, setShowHist] = useState(false);
  const [popOpen, setPopOpen] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);
  const [quote, setQuote] = useState<TransferQuote | null>(null);
  const [txSession, setTxSession] = useState<TransactionSession | null>(null);
  const [lastTx, setLastTx] = useState<{ hash: string; when: string } | null>(null);
  const [modal, setModal] = useState<SignKind | null>(null);
  const [busy, setBusy] = useState(false);

  const positions = ws.positions;
  const current = useMemo(
    () => positions.find((item) => item.id === selectedId) ?? positions[0] ?? null,
    [positions, selectedId],
  );

  // The full position carries the schedule, the receipts and `allowedActions`,
  // which is the only thing that decides what this account may do.
  useEffect(() => {
    if (!current) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    app.sdk.getPosition(current.id).then(
      (next) => {
        if (!cancelled) setDetail(next);
      },
      () => {
        if (!cancelled) setDetail(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [app.sdk, current, ws.revalidating]);

  const transfer = useMemo<TransferRequest | null>(() => {
    if (!current) return null;
    return ws.transfers.find((item) => item.positionId === current.id && !DEAD.has(item.status)) ?? null;
  }, [current, ws.transfers]);

  const role = useMemo<Role | null>(() => {
    const me = app.session?.address;
    if (!me || !current) return null;
    if (me === current.holderAddress) return "holder";
    if (me === current.developerAddress) return "dev";
    if (transfer && me === transfer.newBuyerAddress) return "buyer";
    return null;
  }, [app.session, current, transfer]);

  const resetOperation = useCallback(() => {
    setStep(1);
    setErr("");
    setQuote(null);
    setTxSession(null);
    setLastTx(null);
    setModal(null);
  }, []);

  // A different account is a different set of positions and a different role,
  // so a review left on screen from the previous one would describe something
  // this account is not doing. Start again at the position.
  const accountKey = app.session?.userId ?? null;
  useEffect(() => {
    setSelectedId(null);
    setBuyerField("");
    setPriceField("");
    setOp("pay");
    resetOperation();
  }, [accountKey, resetOperation]);

  // The settlement session is the single source of who has signed.
  useEffect(() => {
    const id = transfer?.transactionSessionId;
    if (!id || txSession?.id === id) return;
    let cancelled = false;
    app.sdk.getTransactionSession(id).then(
      (next) => {
        if (!cancelled) setTxSession(next);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [app.sdk, transfer?.transactionSessionId, txSession?.id]);

  if (app.booting || (ws.loading && !app.session)) {
    return (
      <Shell lang={lang} t={t} app={app} role={null} popOpen={false} setPopOpen={() => {}} setLocale={setLocale}>
        <p className="sub">{t("loading")}</p>
      </Shell>
    );
  }

  if (!app.session) {
    return (
      <Shell lang={lang} t={t} app={app} role={null} popOpen={false} setPopOpen={() => {}} setLocale={setLocale}>
        <SignIn t={t} />
      </Shell>
    );
  }

  const shell = (body: React.ReactNode) => (
    <Shell lang={lang} t={t} app={app} role={role} popOpen={popOpen} setPopOpen={setPopOpen} setLocale={setLocale}>
      {body}
    </Shell>
  );

  if (ws.loading) return shell(<p className="sub">{t("loading")}</p>);

  if (!current) {
    return shell(
      <div className="fade">
        <h1>{t("noneTitle")}</h1>
        <p className="sub">{t("noneSub")}</p>
      </div>,
    );
  }

  // A position is selected but its schedule has not arrived. Saying "you have
  // no positions" here would be wrong, and it is what the first run showed.
  if (!detail) return shell(<p className="sub">{t("loading")}</p>);

  const look = lookFor(detail.propertyReference, lang);
  const asset = detail.asset;
  const due = detail.nextInstallment;

  /* ---------------------------------------------------------------- step 1 */
  if (step === 1) {
    return shell(
      <>
        <Steps t={t} step={step} onBack={() => setStep(1)} />
        <div className="fade">
          <h1>{t("h1")}</h1>
          <p className="sub">{t("sub1")}</p>
          <div className="lbl">{t("unit")}</div>
          <div className="dd">
            <button
              type="button"
              className="ddb"
              aria-haspopup="listbox"
              aria-expanded={ddOpen}
              onClick={(event) => {
                event.stopPropagation();
                setDdOpen(!ddOpen);
              }}
            >
              <span>
                <b>{look.name}</b>
                <span>{[look.hood, look.m2[lang]].filter(Boolean).join(" · ")}</span>
              </span>
              <Chevron />
            </button>
            <div className={`ddl${ddOpen ? " open" : ""}`} role="listbox">
              {positions.map((item) => {
                const other = lookFor(item.propertyReference, lang);
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`ddo${item.id === detail.id ? " on" : ""}`}
                    role="option"
                    aria-selected={item.id === detail.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      setDdOpen(false);
                      setBuyerField("");
                      setPriceField("");
                      resetOperation();
                    }}
                  >
                    <b>{other.name}</b>
                    <span>
                      {[other.hood, other.m2[lang], money(item.totalPrice, item.asset, lang)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Instrument t={t} lang={lang} position={detail} look={look} />
          <p className="legal">{t("legal")}</p>
          <History t={t} lang={lang} position={detail} open={showHist} onToggle={() => setShowHist(!showHist)} mode={app.mode} />

          <div className="seg" style={{ marginTop: 6 }}>
            <button type="button" className={op === "pay" ? "on" : ""} onClick={() => { setOp("pay"); setErr(""); }}>
              {t("pay")}
            </button>
            <button type="button" className={op === "dvp" ? "on" : ""} onClick={() => { setOp("dvp"); setErr(""); }}>
              {t("dvp")}
            </button>
          </div>

          {op === "pay" ? (
            <label className="fld">
              <span>{t("amt")}</span>
              {/* The schedule fixes this figure. It is shown, not asked for:
                  the protocol pays the next instalment of the contract. */}
              <input className="num" readOnly value={due ? money(due.amount, asset, lang) : ""} />
              <p className="hn">{due ? t("amtFixed") : t("noDue")}</p>
            </label>
          ) : (
            <>
              {/* A request already exists for this contract. Its terms were
                  agreed when it was created, so they are shown, not asked
                  for again — and the new buyer, who never filled this form,
                  can still reach the signatures. */}
              <label className="fld">
                <span>{t("buyer")}</span>
                <input
                  className="mono"
                  value={transfer ? idOf(transfer.newBuyerAddress) : buyerField}
                  readOnly={Boolean(transfer)}
                  placeholder={t("ph_buyer")}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => setBuyerField(event.target.value)}
                />
              </label>
              <label className="fld">
                <span>{t("price")}</span>
                <input
                  className="num"
                  inputMode="numeric"
                  value={transfer ? money(transfer.quote.transferPrice, transfer.quote.asset, lang) : priceField}
                  readOnly={Boolean(transfer)}
                  placeholder={t("ph_price")}
                  autoComplete="off"
                  onChange={(event) => setPriceField(event.target.value)}
                />
              </label>
              {app.mode === "demo" && !transfer ? (
                <button
                  type="button"
                  className="ex"
                  onClick={() => {
                    const other = DEMO_ACTOR_LIST.find((actor) => actor.address !== app.session?.address && actor.id !== "mock_developer");
                    setBuyerField(other?.address ?? "");
                    setPriceField("72000");
                    setErr("");
                  }}
                >
                  {t("ex")}
                </button>
              ) : null}
            </>
          )}

          <div className="err">{err}</div>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (op === "pay") {
                if (!due) {
                  setErr(t("err_pay"));
                  return;
                }
              } else if (!transfer) {
                const amount = parseMajorUnits(priceField, asset.decimals);
                if (!buyerField.trim() || !amount) {
                  setErr(t("err_dvp"));
                  return;
                }
              }
              setErr("");
              setQuote(null);
              setStep(2);
            }}
          >
            {t("next")}
          </button>
        </div>
      </>,
    );
  }

  /* ---------------------------------------------------------------- step 3 */
  if (step === 3 && lastTx) {
    const url = explorerTxUrl(lastTx.hash, app.mode);
    const rows: [string, React.ReactNode][] = [
      [t("m_op"), op === "pay" ? t("mt_pay_o") : t("mt_execute")],
      [t("r_unit"), look.name],
      [
        t("r_amt"),
        op === "pay" && due ? money(due.amount, asset, lang) : quote ? money(quote.transferPrice, quote.asset, lang) : "—",
      ],
      ...(op === "dvp" ? ([[t("r_sigs"), t("r_sigs_v")]] as [string, React.ReactNode][]) : []),
      [t("r_when"), lastTx.when],
    ];
    return shell(
      <>
        <Steps t={t} step={step} onBack={() => setStep(1)} />
        <div className="fade rc">
          <div className="okc">
            <Check size={28} />
          </div>
          <h1>{t("done")}</h1>
          <p className="sub">{t("rc")}</p>
          <Table rows={rows} />
          <div className="rl">{t("rc_h")}</div>
          <code className="hash mono">{lastTx.hash}</code>
          {url ? (
            <a className="lnk" target="_blank" rel="noopener noreferrer" href={url}>
              {t("explorer")} ↗
            </a>
          ) : (
            <p className="fine">{t("fine")}</p>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => {
              setBuyerField("");
              setPriceField("");
              resetOperation();
              void ws.reload();
            }}
          >
            {t("newop")}
          </button>
        </div>
      </>,
    );
  }

  /* ---------------------------------------------------------------- step 2 */
  return shell(
    <>
      <Steps t={t} step={2} onBack={() => setStep(1)} />
      <div className="fade">
        {op === "pay" ? (
          <PayReview
            t={t}
            lang={lang}
            position={detail}
            look={look}
            onSign={() => setModal("pay")}
            onBack={() => setStep(1)}
          />
        ) : (
          <DvpReview
            t={t}
            lang={lang}
            position={detail}
            look={look}
            role={role}
            transfer={transfer}
            session={txSession}
            quote={quote}
            setQuote={setQuote}
            buyerField={buyerField}
            priceField={priceField}
            busy={busy}
            setBusy={setBusy}
            setErr={setErr}
            err={err}
            onExecute={() => setModal("execute")}
            onBack={() => setStep(1)}
          />
        )}
      </div>
      {modal ? (
        <SignModal
          kind={modal}
          t={t}
          lang={lang}
          position={detail}
          quote={quote}
          role={role}
          busy={busy}
          onClose={() => {
            if (!busy) setModal(null);
          }}
          onConfirm={async () => {
            setBusy(true);
            setErr("");
            try {
              const walletContext = await app.ensureAccount();
              let session: TransactionSession;
              if (modal === "pay") {
                session = await app.sdk.prepareInstallmentPayment(detail.id, {
                  walletContext,
                  expectedRevision: detail.revision,
                });
              } else {
                session = transfer?.transactionSessionId
                  ? await app.sdk.getTransactionSession(transfer.transactionSessionId)
                  : await app.sdk.prepareTransfer(transfer?.id ?? "", {
                      walletContext,
                      expectedRevision: detail.revision,
                    });
              }
              if (session.canSign && session.unsignedTxCbor) {
                const witnessesCbor = await app.signTx(session.unsignedTxCbor);
                session = await app.sdk.submitWitnesses({ sessionId: session.id, witnessesCbor });
              }
              setTxSession(session);
              const settled = await waitForHash(app.sdk, session);
              await ws.reload();
              setModal(null);
              if (settled.txHash && (settled.status === "CONFIRMED" || settled.status === "SUBMITTED")) {
                setLastTx({ hash: settled.txHash, when: formatWhen(new Date().toISOString(), lang) });
                setStep(3);
              }
            } catch (caught) {
              setErr(messageOf(caught));
              setModal(null);
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </>,
  );
}

/* ====================================================================== */

function Shell({
  lang,
  t,
  app,
  role,
  popOpen,
  setPopOpen,
  setLocale,
  children,
}: {
  lang: LuxLang;
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  app: ReturnType<typeof useApp>;
  role: Role | null;
  popOpen: boolean;
  setPopOpen: (open: boolean) => void;
  setLocale: (locale: "es" | "en") => void;
  children: React.ReactNode;
}) {
  // The role picker is a development affordance. In Preprod the role is
  // detected from the connected address, so there is nothing to choose.
  const canSwitch = app.mode === "demo" && app.demo !== null;
  const address = app.session?.address ?? "";
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    if (!popOpen) return;
    const close = () => setPopOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [popOpen, setPopOpen]);

  return (
    <div className="lux">
      <div className="veil" aria-hidden="true" />
      <header className="bar">
        <div className="brand">
          <img src="/andiamo-logo.png" alt="Andiamo" width={1599} height={350} />
        </div>
        <div className="right">
          <span className="net">
            <i />
            Cardano Preprod
          </span>
          {/* Sample data signs itself in, so there is nothing to connect there.
              Offering it would flash a "connect" button on the way in. */}
          {!app.session && app.mode === "live" && app.wallets.length > 0 ? (
            // Nothing stands in for the visitor's own wallet. Until Lace is
            // connected there is no address and no role to show, so the pill
            // is the action that produces them.
            <button
              type="button"
              className="wpill"
              disabled={connecting}
              onClick={() =>
                void (async () => {
                  setConnecting(true);
                  try {
                    const wallet = app.wallets[0];
                    await app.connectWallet(wallet.id);
                    await app.login();
                  } catch {
                    // The card below the bar carries the reason.
                  } finally {
                    setConnecting(false);
                  }
                })()
              }
            >
              <span className="d" style={{ background: "var(--cobalt)", boxShadow: "none" }} />
              <b>{connecting ? t("signingIn") : t("connect", { w: titleCase(app.wallets[0].name) })}</b>
            </button>
          ) : null}
          {app.session ? (
            <button
              type="button"
              className="wpill"
              aria-haspopup={canSwitch ? "true" : undefined}
              aria-expanded={canSwitch ? popOpen : undefined}
              disabled={!canSwitch}
              onClick={(event) => {
                event.stopPropagation();
                if (canSwitch) setPopOpen(!popOpen);
              }}
            >
              <span className="d" />
              <b>{role ? t(ROLE_LABEL[role]) : t("role_holder")}</b>
              <span className="mono">{idOf(address)}</span>
              {canSwitch ? <Chevron /> : null}
            </button>
          ) : null}
          <div className="lang" role="group" aria-label="Idioma">
            <button type="button" className={lang === "es" ? "on" : ""} onClick={() => setLocale("es")}>
              ES
            </button>
            <button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLocale("en")}>
              EN
            </button>
          </div>
          {canSwitch ? (
            <div className={`pop${popOpen ? " open" : ""}`} role="dialog" onClick={(event) => event.stopPropagation()}>
              <h3>{t("connected")}</h3>
              <p>{t("popsub")}</p>
              {DEMO_ACTOR_LIST.map((actor) => (
                <button
                  type="button"
                  key={actor.id}
                  className={`wopt${actor.address === address ? " on" : ""}`}
                  disabled={app.demo?.busy}
                  onClick={() => {
                    setPopOpen(false);
                    void app.demo?.switchActor(actor.id);
                  }}
                >
                  <span className="r" />
                  <span>
                    <b>{actor.label}</b>
                    <span className="mono">{`${actor.paymentKeyHash.slice(0, 10)}…`}</span>
                  </span>
                </button>
              ))}
              <div className="popnote">{t("popnote")}</div>
            </div>
          ) : null}
        </div>
      </header>
      <main>
        <section className="card">{children}</section>
      </main>
    </div>
  );
}

function SignIn({ t }: { t: (key: LuxKey, vars?: Record<string, string | number>) => string }) {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="fade">
      <h1>{t("noWalletTitle")}</h1>
      <p className="sub">{t("noWalletSub")}</p>
      {app.wallets.length === 0 ? <p className="hn">{t("noWallets")}</p> : null}
      {app.wallets.map((wallet) => (
        <button
          type="button"
          key={wallet.id}
          className="btn cob"
          style={{ marginBottom: 10 }}
          disabled={busy}
          onClick={() =>
            void (async () => {
              setBusy(true);
              setError("");
              try {
                await app.connectWallet(wallet.id);
                await app.login();
              } catch (caught) {
                setError(messageOf(caught));
              } finally {
                setBusy(false);
              }
            })()
          }
        >
          {busy ? t("signingIn") : t("connect", { w: titleCase(wallet.name) })}
        </button>
      ))}
      <div className="err">{error}</div>
      <button type="button" className="back" onClick={() => app.enterDemo()}>
        {t("demoEnter")}
      </button>
    </div>
  );
}

function Steps({
  t,
  step,
  onBack,
}: {
  t: (key: LuxKey) => string;
  step: 1 | 2 | 3;
  onBack: () => void;
}) {
  return (
    <div className="steps">
      <button type="button" className={`st ${step === 1 ? "on" : "done"}`} onClick={onBack}>
        <b>{step >= 2 ? <Check /> : "1"}</b>
        {t("s1")}
      </button>
      <span className="chev">→</span>
      <button type="button" className={`st ${step === 2 ? "on" : step >= 3 ? "done" : ""}`} tabIndex={step === 2 ? 0 : -1}>
        <b>{step >= 3 ? <Check /> : "2"}</b>
        {t("s2")}
      </button>
    </div>
  );
}

function Instrument({
  t,
  lang,
  position,
  look,
}: {
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  lang: LuxLang;
  position: Position;
  look: ReturnType<typeof lookFor>;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const asset = position.asset;
  const left = position.totalInstallments - position.paidInstallments;
  const overdue = position.nextInstallment?.status === "OVERDUE";

  const facts: { label: string; value: React.ReactNode; wide?: boolean }[] = [
    { label: t("f_value"), value: money(position.totalPrice, asset, lang) },
    { label: t("f_paid"), value: money(position.paidAmount, asset, lang) },
    { label: t("f_bal"), value: money(position.outstandingAmount, asset, lang) },
    { label: t("f_left"), value: String(left) },
    ...(position.nextInstallment
      ? [{ label: t("f_fee"), value: money(position.nextInstallment.amount, asset, lang) }]
      : []),
    ...(look.deliv ? [{ label: t("f_deliv"), value: look.deliv[lang] }] : []),
    ...(look.scheme ? [{ label: t("f_scheme"), value: look.scheme[lang], wide: true }] : []),
  ];

  return (
    <div className="inst-wrap">
      <div
        className="inst"
        ref={ref}
        onPointerMove={(event) => {
          const node = ref.current;
          if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const box = node.getBoundingClientRect();
          const x = (event.clientX - box.left) / box.width - 0.5;
          const y = (event.clientY - box.top) / box.height - 0.5;
          node.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
          node.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
        }}
        onPointerLeave={() => {
          const node = ref.current;
          if (!node) return;
          node.style.setProperty("--ry", "0deg");
          node.style.setProperty("--rx", "0deg");
        }}
      >
        <div className="ih">
          <div className="itag">{t("itag")}</div>
          <span className="seal">
            <Check />
            {t("seal")}
          </span>
        </div>
        <div className="it">{look.name}</div>
        <div className="is">{[look.hood, look.m2[lang]].filter(Boolean).join(" · ")}</div>
        <div className="facts">
          {facts.map((fact) => (
            <div className={`fct${fact.wide ? " w" : ""}`} key={fact.label}>
              <span>{fact.label}</span>
              <b>{fact.value}</b>
            </div>
          ))}
          <div className="fct">
            <span>{t("f_status")}</span>
            <b className="ok-chip">
              {overdue ? null : <i />}
              {overdue ? position.nextInstallment?.dueDate : t("ok")}
            </b>
          </div>
        </div>
        <div className="ifoot">
          <span>
            {t("contract")} <span className="mono">{shortHash(position.agreementHash)}</span>
          </span>
          <span>Cardano · Preprod</span>
        </div>
      </div>
    </div>
  );
}

function History({
  t,
  lang,
  position,
  open,
  onToggle,
  mode,
}: {
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  lang: LuxLang;
  position: Position;
  open: boolean;
  onToggle: () => void;
  mode: "demo" | "live";
}) {
  const payments = [...position.payments].sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, 5);
  return (
    <>
      <button type="button" className={`hbtn${open ? " open" : ""}`} onClick={onToggle}>
        <span>
          {t("hist")}
          {payments.length > 0 ? (
            <>
              {" · "}
              <span className="num" style={{ color: "var(--stone)" }}>
                {t("histN", { n: position.payments.length })}
              </span>
            </>
          ) : null}
        </span>
        <Chevron />
      </button>
      <div className={`hist${open ? " open" : ""}`}>
        {payments.length === 0 ? (
          <p className="hn" style={{ marginTop: 2 }}>
            {t("h_none")}
          </p>
        ) : (
          <>
            {payments.map((payment) => {
              const url = explorerTxUrl(payment.txHash, mode);
              const label =
                payment.kind === "DOWN_PAYMENT" ? t("h_down") : `${t("h_inst")} #${payment.installmentIndex ?? ""}`;
              return (
                <div className="hr" key={`${payment.txHash}-${payment.installmentIndex ?? "down"}`}>
                  <span>{label}</span>
                  <span className="num">{money(payment.amount, position.asset, lang)}</span>
                  {url ? (
                    <a className="mono" href={url} target="_blank" rel="noopener noreferrer">
                      {shortHash(payment.txHash)}
                    </a>
                  ) : (
                    <span className="mono">{shortHash(payment.txHash)}</span>
                  )}
                </div>
              );
            })}
            {mode === "demo" ? <p className="hn">{t("h_note")}</p> : null}
          </>
        )}
      </div>
    </>
  );
}

function Table({ rows, totalAt }: { rows: [string, React.ReactNode][]; totalAt?: number }) {
  return (
    <table>
      <tbody>
        {rows.map(([label, value], index) => (
          <tr key={label} className={index === totalAt ? "tot" : undefined}>
            <td>{label}</td>
            <td className="num">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PayReview({
  t,
  lang,
  position,
  look,
  onSign,
  onBack,
}: {
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  lang: LuxLang;
  position: Position;
  look: ReturnType<typeof lookFor>;
  onSign: () => void;
  onBack: () => void;
}) {
  const asset = position.asset;
  const due = position.nextInstallment;
  const allowed = position.allowedActions.includes("PAY_INSTALLMENT");
  const after = due ? (BigInt(position.outstandingAmount) - BigInt(due.amount)).toString() : position.outstandingAmount;

  const rows: [string, React.ReactNode][] = [
    [t("r_unit"), [look.name, look.hood].filter(Boolean).join(" · ")],
    [t("r_cuota"), due ? t("cuotaOf", { n: due.index, total: position.totalInstallments }) : t("cac_v")],
    [t("r_amt"), due ? money(due.amount, asset, lang) : "—"],
    [t("r_saldo"), money(after, asset, lang)],
    [t("r_left"), String(Math.max(0, position.totalInstallments - position.paidInstallments - 1))],
  ];

  return (
    <>
      <h1>{t("h2pay")}</h1>
      <p className="sub">{t("sub2pay")}</p>
      <Table rows={rows} totalAt={2} />
      {allowed && due ? (
        <button type="button" className="btn cob" onClick={onSign}>
          {t("sign_pay")}
        </button>
      ) : (
        <>
          <button type="button" className="btn lock" disabled>
            <Lock />
            {t("sign_pay")}
          </button>
          <div className="why">
            <Lock />
            <span>{due ? t("payLocked") : t("noDue")}</span>
          </div>
        </>
      )}
      <button type="button" className="back" onClick={onBack}>
        {t("back")}
      </button>
    </>
  );
}

/**
 * The three signatures the settlement transaction requires, in the order the
 * design shows them. Which one this account may act on comes from the request's
 * `allowedActions` and the session's `canSign` — never from the row order, so
 * the strip always matches what the service will actually accept.
 */
function DvpReview(props: {
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  lang: LuxLang;
  position: Position;
  look: ReturnType<typeof lookFor>;
  role: Role | null;
  transfer: TransferRequest | null;
  session: TransactionSession | null;
  quote: TransferQuote | null;
  setQuote: (quote: TransferQuote | null) => void;
  buyerField: string;
  priceField: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  err: string;
  setErr: (message: string) => void;
  onExecute: () => void;
  onBack: () => void;
}) {
  const { t, lang, position, look, role, transfer, session, quote, setQuote } = props;
  const app = useApp();
  const ws = useWorkspace();
  const asset = position.asset;
  const buyerAddress = transfer?.newBuyerAddress ?? props.buyerField.trim();

  useEffect(() => {
    if (transfer) {
      setQuote(transfer.quote);
      return;
    }
    const amount = parseMajorUnits(props.priceField, asset.decimals);
    if (!amount || !buyerAddress) return;
    let cancelled = false;
    app.sdk
      .quoteTransfer({
        positionId: position.id,
        expectedRevision: position.revision,
        newBuyerAddress: buyerAddress,
        transferPrice: amount,
      })
      .then(
        (next) => {
          if (!cancelled) setQuote(next);
        },
        (caught) => {
          if (!cancelled) props.setErr(messageOf(caught));
        },
      );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.sdk, asset.decimals, buyerAddress, position.id, position.revision, props.priceField, transfer]);

  const run = async (work: () => Promise<void>) => {
    props.setBusy(true);
    props.setErr("");
    try {
      await work();
      await ws.reload();
    } catch (caught) {
      props.setErr(messageOf(caught));
    } finally {
      props.setBusy(false);
    }
  };

  const signatureOf = (wanted: "SELLER" | "DEVELOPER" | "BUYER") =>
    session?.requiredSignatures.find((item) => item.role === wanted) ?? null;

  const rows: { role: Role; done: boolean; action: React.ReactNode; why: string | null; tx: string | null }[] = [
    (() => {
      const signature = signatureOf("SELLER");
      const done = signature ? signature.signed : Boolean(transfer);
      const mine = role === "holder";
      let action: React.ReactNode = null;
      let why: string | null = null;
      if (!done && mine && !transfer) {
        action = (
          <button
            type="button"
            className="btn cob"
            disabled={props.busy || !quote}
            onClick={() =>
              void run(async () => {
                const amount = parseMajorUnits(props.priceField, asset.decimals);
                if (!amount) throw new Error(t("err_dvp"));
                await app.sdk.createTransferRequest({
                  positionId: position.id,
                  expectedRevision: quote?.revision ?? position.revision,
                  newBuyerAddress: buyerAddress,
                  transferPrice: amount,
                });
              })
            }
          >
            {t("a1")}
          </button>
        );
      } else if (!done && mine && session?.canSign) {
        action = <SignButton label={t("sign_pay")} busy={props.busy} onClick={props.onExecute} />;
      } else if (!done) {
        why = t("w_only", { p: ROLE_PKH.holder });
      }
      return { role: "holder" as Role, done, action, why, tx: signature?.signed ? session?.txHash ?? null : null };
    })(),
    (() => {
      const signature = signatureOf("DEVELOPER");
      const done = signature ? signature.signed : Boolean(transfer?.developerApproved);
      const mine = role === "dev";
      let action: React.ReactNode = null;
      let why: string | null = null;
      if (!done && mine && transfer?.allowedActions.includes("APPROVE")) {
        action = (
          <button
            type="button"
            className="btn teal"
            disabled={props.busy}
            onClick={() => void run(async () => void (await app.sdk.approveTransfer(transfer.id)))}
          >
            {t("a2")}
          </button>
        );
      } else if (!done && mine && session?.canSign) {
        action = <SignButton label={t("sign_pay")} busy={props.busy} onClick={props.onExecute} />;
      } else if (!done) {
        // Whose wallet it is comes first. The holder looking at this row is
        // being told why they cannot approve their own assignment, which is
        // the validator's rule, not a queue position.
        if (!transfer) why = t("w_wait1");
        else if (mine) why = transfer.buyerAccepted ? t("w_only", { p: ROLE_PKH.dev }) : t("waitingAccept");
        else if (role === "holder") why = t("w_self");
        else why = t("w_only", { p: ROLE_PKH.dev });
      }
      return { role: "dev" as Role, done, action, why, tx: signature?.signed ? session?.txHash ?? null : null };
    })(),
    (() => {
      const signature = signatureOf("BUYER");
      const done = signature ? signature.signed : false;
      const mine = role === "buyer";
      let action: React.ReactNode = null;
      let why: string | null = null;
      if (!done && mine && transfer?.allowedActions.includes("ACCEPT")) {
        action = (
          <button
            type="button"
            className="btn"
            disabled={props.busy}
            onClick={() => void run(async () => void (await app.sdk.acceptTransfer(transfer.id)))}
          >
            {t("a3accept")}
          </button>
        );
      } else if (
        !done &&
        mine &&
        (session?.canSign || transfer?.allowedActions.includes("START_SETTLEMENT"))
      ) {
        action = <SignButton label={t("a3")} busy={props.busy} onClick={props.onExecute} />;
      } else if (!done) {
        if (!transfer) why = t("w_wait1");
        else if (mine) why = t("w_wait2");
        else why = t("w_only", { p: ROLE_PKH.buyer });
      }
      return { role: "buyer" as Role, done, action, why, tx: signature?.signed ? session?.txHash ?? null : null };
    })(),
  ];

  const fee = quote ? feePercent(position.transferFeeBps, lang) : "";
  const tableRows: [string, React.ReactNode][] = [
    [t("r_unit"), [look.name, look.hood].filter(Boolean).join(" · ")],
    [t("r_buyer"), <span className="mono" style={{ fontSize: "11.5px" }}>{idOf(buyerAddress)}</span>],
    [t("r_price"), quote ? money(quote.transferPrice, quote.asset, lang) : "—"],
    [t("r_net"), quote ? money(quote.sellerProceeds, quote.asset, lang) : "—"],
    [t("feeOf", { p: fee }), quote ? money(quote.developerFee, quote.asset, lang) : "—"],
    [
      t("r_assume"),
      quote
        ? `${t("cuotasLeft", { n: quote.remainingInstallments.length })} · ${money(quote.outstandingAmount, quote.asset, lang)}`
        : "—",
    ],
  ];

  return (
    <>
      <h1>{t("h2dvp")}</h1>
      <p className="sub">{t("sub2dvp")}</p>
      <Table rows={tableRows} totalAt={2} />
      <p className="note">{t("one")}</p>
      <div className="guard">
        <div className="gh">{t("g_title")}</div>
        <p className="gs">{t("g_sub")}</p>
        {rows.map((row, index) => {
          const number = index + 1;
          const state = row.done ? "signed" : row.action ? "pending" : "locked";
          return (
            <div className={`gr ${state}`} key={row.role}>
              <div className="gt">
                <div className="gn">{row.done ? <Check /> : number}</div>
                <div className="gm">
                  <b>{`${number}. ${t((`g${number}` as LuxKey))}`}</b>
                  <span className="mono">{ROLE_PKH[row.role]}</span>
                </div>
                <span className={`chip ${state}`}>
                  {row.done ? <Check /> : state === "locked" ? <Lock /> : null}
                  {t(row.done ? "st_signed" : state === "pending" ? "st_pending" : "st_locked")}
                </span>
              </div>
              {row.tx ? (
                <div className="txs">
                  {app.mode === "demo" ? t("txDemo") : t("rc_h")} <span className="mono">{shortHash(row.tx)}</span>
                </div>
              ) : null}
              {row.action ? <div className="gact">{row.action}</div> : null}
              {row.why ? (
                <>
                  <div className="gact">
                    <button type="button" className="btn lock" disabled>
                      <Lock />
                      {t((`a${number}` as LuxKey))}
                    </button>
                  </div>
                  <div className="why">
                    <Lock />
                    <span>{row.why}</span>
                  </div>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="err">{props.err}</div>
      <button type="button" className="back" onClick={props.onBack}>
        {t("back")}
      </button>
    </>
  );
}

function SignButton({ label, busy, onClick }: { label: string; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn cob" disabled={busy} onClick={onClick}>
      {label}
    </button>
  );
}

function SignModal({
  kind,
  t,
  lang,
  position,
  quote,
  role,
  busy,
  onClose,
  onConfirm,
}: {
  kind: SignKind;
  t: (key: LuxKey, vars?: Record<string, string | number>) => string;
  lang: LuxLang;
  position: Position;
  quote: TransferQuote | null;
  role: Role | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const app = useApp();
  const asset = position.asset;
  const due = position.nextInstallment;
  const look = lookFor(position.propertyReference, lang);
  const title = kind === "pay" ? t("mt_pay_o") : t("mt_execute");
  // The key hash this wallet is being asked for, not a fixed one.
  const need = kind === "pay" ? ROLE_PKH.holder : ROLE_PKH[role ?? "buyer"];
  const amount =
    kind === "pay"
      ? due
        ? money(due.amount, asset, lang)
        : "—"
      : quote
        ? money(quote.transferPrice, quote.asset, lang)
        : "—";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="lux-overlay open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lux-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="mh">
          <div className="lace">
            <LaceMark />
          </div>
          <div>
            <h2 id="lux-modal-title">{title}</h2>
            <div className="s">{t("ms")}</div>
          </div>
        </div>
        {kind === "execute" && quote ? (
          <div className="swap">
            <b style={{ fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase", color: "#78716C" }}>
              {t("sw_t")}
            </b>
            <div>
              <span>{t("sw_pays")}</span>
              <span className="num">{money(quote.buyerPayment, quote.asset, lang)}</span>
            </div>
            <div>
              <span>{t("sw_h")}</span>
              <span className="num">{money(quote.sellerProceeds, quote.asset, lang)}</span>
            </div>
            <div>
              <span>{t("recvOf", { p: feePercent(position.transferFeeBps, lang) })}</span>
              <span className="num">{money(quote.developerFee, quote.asset, lang)}</span>
            </div>
            <div className="t">
              <span>{t("sw_pos")}</span>
              <span>{t("sw_blk")}</span>
            </div>
          </div>
        ) : null}
        <table>
          <tbody>
            <tr>
              <td>{t("m_op")}</td>
              <td>{`${title} · ${look.name}`}</td>
            </tr>
            <tr>
              <td>{t("r_amt")}</td>
              <td className="num">{amount}</td>
            </tr>
            <tr>
              <td>{t("m_c")}</td>
              <td>
                <span className="mono" style={{ fontSize: "11.5px" }}>
                  {shortHash(position.agreementHash)}
                </span>
              </td>
            </tr>
            <tr>
              <td>{t("m_net")}</td>
              <td>{t("net")}</td>
            </tr>
            <tr>
              <td>{t("m_sig")}</td>
              <td>
                <span className="mono" style={{ fontSize: 12 }}>
                  {need}
                </span>
              </td>
            </tr>
            <tr>
              <td>{t("m_w")}</td>
              <td>
                <span className="mono" style={{ fontSize: "11.5px" }}>
                  {idOf(app.session?.address ?? "")}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <button
          type="button"
          className={`btn ${role === "dev" ? "teal" : "cob"}`}
          disabled={busy}
          onClick={() => void onConfirm()}
        >
          {busy ? t("mwait") : t("mauth")}
        </button>
        <button type="button" className="back" disabled={busy} onClick={onClose}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

/* ====================================================================== */

/**
 * Follow a session until the network reports a hash or the attempt ends.
 * The hash is whatever the service returns — never generated here.
 */
async function waitForHash(
  sdk: ReturnType<typeof useApp>["sdk"],
  session: TransactionSession,
): Promise<TransactionSession> {
  const TERMINAL = new Set(["CONFIRMED", "FAILED", "EXPIRED", "STALE", "CANCELLED"]);
  let current = session;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (TERMINAL.has(current.status)) return current;
    // More parties have to sign. Nothing further happens here.
    if (current.status === "AWAITING_SIGNATURES") return current;
    // SUBMITTED is not the end: the balance only moves once the network
    // confirms, and stopping here left the position showing stale figures.
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      current = await sdk.getTransactionSession(current.id);
    } catch {
      return current;
    }
  }
  return current;
}

/**
 * What identifies the counterparty on screen.
 *
 * Sample data has no bech32 address — its actors are ids — so the payment key
 * hash is shown instead: it is the value the role comparison actually uses, and
 * a raw `mock_developer` must never reach the screen.
 */
function idOf(address: string): string {
  const actor = DEMO_ACTOR_LIST.find((item) => item.address === address);
  if (actor) return `${actor.paymentKeyHash.slice(0, 10)}…${actor.paymentKeyHash.slice(-4)}`;
  return shortAddress(address);
}

/** Extensions report their own name; `lace` reads like a typo in a sentence. */
function titleCase(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function messageOf(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) return String((error as Error).message);
  return String(error);
}

export type { PositionSummary };
