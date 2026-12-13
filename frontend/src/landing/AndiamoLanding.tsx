import { useCallback, useEffect, useRef, useState } from "react";

import { useI18n } from "../i18n/LanguageProvider";
import { BRAND, LANDING_TEXT, type LandingKey, type LandingLang } from "./strings";
import "./landing.css";

/**
 * The Andiamo landing.
 *
 * A direct port of the approved design: same markup, copy, colours, type and
 * motion. The only things that changed are the ones that had to:
 *
 * - the building photograph ships with the app at `/bg-edificios.jpg`, so the
 *   manual "load a local background" control is gone;
 * - every "Entrar a la app" goes to `/app`;
 * - the language switch is the app's own, so a choice made here carries into
 *   the product.
 */
export function AndiamoLanding() {
  const { locale, setLocale } = useI18n();
  const lang: LandingLang = locale === "en" ? "en" : "es";
  const t = useCallback((key: LandingKey) => LANDING_TEXT[lang][key], [lang]);
  const html = useCallback((key: LandingKey) => ({ __html: LANDING_TEXT[lang][key] }), [lang]);

  const [view, setView] = useState<"cuota" | "cesion">("cuota");
  const [step, setStep] = useState(0);
  const [who, setWho] = useState<"seller" | "dev">("seller");
  const [stuck, setStuck] = useState(false);
  const touched = useRef(false);
  const timerRef = useRef<number | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const visRef = useRef<HTMLDivElement | null>(null);
  const pileRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previous = document.title;
    document.title = `${BRAND} — ${lang === "es" ? "Comprá en pozo sin quedar atrapado" : "Buy off-plan without getting trapped"}`;
    return () => {
      document.title = previous;
    };
  }, [lang]);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The three steps advance on their own once the stack is in view, and stop
  // for good the moment someone takes over.
  useEffect(() => {
    const node = visRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => {
      if (timerRef.current !== null || touched.current) return;
      timerRef.current = window.setInterval(() => setStep((current) => (current + 1) % 3), 5500);
    };
    const stop = () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && start()),
      { threshold: 0.4 },
    );
    observer.observe(node);
    node.addEventListener("pointerenter", stop);
    return () => {
      stop();
      observer.disconnect();
      node.removeEventListener("pointerenter", stop);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const items = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }),
      { threshold: 0.12 },
    );
    items.forEach((item, index) => {
      item.style.transitionDelay = `${(index % 3) * 90}ms`;
      observer.observe(item);
    });
    return () => observer.disconnect();
  }, []);

  const fineTilt =
    typeof window !== "undefined" &&
    window.matchMedia("(hover:hover) and (pointer:fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Taking a step by hand ends the rotation for good, as the design does.
  // Marking it "touched" only stops it from starting again; the interval
  // already running has to be cleared too.
  const takeOver = (next: number) => {
    touched.current = true;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setStep(next);
  };

  return (
    <div className="andiamo js" ref={rootRef}>
      <nav className={stuck ? "nav stuck" : "nav"}>
        <div className="wrap nav-in">
          <a href="#top" className="logo" aria-label="Inicio">
            <img src="/andiamo-logo.png" alt={BRAND} width={1599} height={350} />
          </a>
          <div className="links">
            <a href="#historia">{t("nav1")}</a>
            <a href="#como">{t("nav2")}</a>
            <a href="#unidades">{t("nav3")}</a>
            <a href="#preguntas">{t("nav4")}</a>
          </div>
          <div className="nav-r">
            <div className="a-lang" role="group" aria-label="Idioma">
              <button type="button" className={lang === "es" ? "a-on" : ""} onClick={() => setLocale("es")}>
                ES
              </button>
              <button type="button" className={lang === "en" ? "a-on" : ""} onClick={() => setLocale("en")}>
                EN
              </button>
            </div>
            <a className="a-btn btn-primary" href="/app">
              <span>{t("enter")}</span>
            </a>
          </div>
        </div>
      </nav>

      <header className="a-hero" id="top">
        <div className="wrap hero-grid">
          <div>
            <span className="pill reveal">
              <b>✓</b>
              <span>{t("pill")}</span>
            </span>
            <h1 className="reveal" dangerouslySetInnerHTML={html("h1")} />
            <p className="lead reveal">{t("lead")}</p>
            <div className="cta-row reveal">
              <a className="a-btn btn-primary" href="/app">
                <span>{t("enter")}</span>
                <span className="arr">→</span>
              </a>
              <a className="a-btn btn-ghost" href="#como">
                {t("how")}
              </a>
            </div>
            <p className="micro reveal">{t("micro")}</p>
          </div>
          <div
            className="scene reveal"
            ref={sceneRef}
            onPointerMove={(event) => {
              if (!fineTilt || !sceneRef.current || !stageRef.current) return;
              const box = sceneRef.current.getBoundingClientRect();
              const x = (event.clientX - box.left) / box.width - 0.5;
              const y = (event.clientY - box.top) / box.height - 0.5;
              stageRef.current.classList.remove("idle");
              stageRef.current.style.setProperty("--ry", `${-4 + x * 24}deg`);
              stageRef.current.style.setProperty("--rx", `${4 - y * 16}deg`);
            }}
            onPointerLeave={() => {
              if (!stageRef.current) return;
              stageRef.current.style.setProperty("--ry", "-10deg");
              stageRef.current.style.setProperty("--rx", "4deg");
            }}
          >
            <div className="stage idle" ref={stageRef}>
              <div className="glass g-back" />
              <div className="glass g-mid" />
              <div className="glass a-card" id="hcard" data-view={view}>
                <div className="a-tabs" role="tablist">
                  <button type="button" className={view === "cuota" ? "a-on" : ""} onClick={() => setView("cuota")}>
                    {t("tab1")}
                  </button>
                  <button type="button" className={view === "cesion" ? "a-on" : ""} onClick={() => setView("cesion")}>
                    {t("tab2")}
                  </button>
                </div>
                <div className="view v-cuota">
                  <div className="addr">Rojas 1798 · Villa Crespo</div>
                  <div className="a-sub">{t("unitline")}</div>
                  <div className="big">
                    <small>USD</small>3.070
                  </div>
                  <div className="a-sub">{t("paidq")}</div>
                  <div className="ok">
                    <i>✓</i>
                    <span>{t("receipt")}</span>
                  </div>
                  <div className="dots">
                    {Array.from({ length: 30 }, (_, index) => (
                      <span key={index} className={index < 12 ? "f" : undefined} />
                    ))}
                  </div>
                  <div className="dots-l">
                    <span>{t("left")}</span>
                    <span>{t("deliv")}</span>
                  </div>
                </div>
                <div className="view v-cesion">
                  <div className="addr">{t("cesTitle")}</div>
                  <div className="a-sub">Rojas 1798 · 4B</div>
                  <div className="a-rows">
                    {(["r1", "r2", "r3"] as const).map((key) => (
                      <div className="a-row" key={key}>
                        <i>✓</i>
                        <span>{t(key)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="same" dangerouslySetInnerHTML={html("same")} />
                </div>
              </div>
              <div className="a-chip c1">
                <i>✓</i>
                <span>{t("chip1")}</span>
              </div>
              <div className="a-chip c2">
                <i>✓</i>
                <span>{t("chip2")}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="band" aria-hidden="true">
        <div className="track">
          {/* Duplicated once so the slide loops without a seam. */}
          {[0, 1].map((pass) =>
            (["m1", "m2", "m3", "m4"] as const).map((key) => <span key={`${pass}-${key}`}>{t(key)}</span>),
          )}
        </div>
      </div>

      <section className="pad" id="historia">
        <div className="wrap">
          <div className="story-head reveal">
            <span className="eyebrow">{t("e1")}</span>
            <h2 dangerouslySetInnerHTML={html("h2a")} />
          </div>
          <div className="a-split reveal">
            <div className="before">
              <span className="tag">{t("today")}</span>
              <h3>{t("bTitle")}</h3>
              <div className="bubbles">
                <div className="bub l">{t("b1")}</div>
                <div className="bub a-r">{t("b2")}</div>
                <div className="bub l">{t("b3")}</div>
              </div>
              <ul className="pain">
                <li>{t("p1")}</li>
                <li>{t("p2")}</li>
                <li>{t("p3")}</li>
              </ul>
            </div>
            <div className="after">
              <span className="tag">
                <span>{BRAND}</span>
              </span>
              <h3>{t("aTitle")}</h3>
              <p className="a-t">{t("aText")}</p>
              <div className="tl">
                {(["t1", "t2", "t3"] as const).map((key) => (
                  <div className="tl-i" key={key}>
                    <i>✓</i>
                    <span>{t(key)}</span>
                  </div>
                ))}
              </div>
              <p className="tl-note">{t("tlNote")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="pad a-steps" id="como">
        <div className="wrap">
          <div className="reveal">
            <span className="eyebrow">{t("e2")}</span>
            <h2 dangerouslySetInnerHTML={html("h2b")} />
          </div>
          <div className="steps-grid">
            <div className="step-btns reveal">
              {([["s1t", "s1d"], ["s2t", "s2d"], ["s3t", "s3d"]] as const).map(([title, detail], index) => (
                <button
                  type="button"
                  key={title}
                  className={step === index ? "sb a-on" : "sb"}
                  onClick={() => takeOver(index)}
                >
                  <span className="n">{index + 1}</span>
                  <span className="tt">{t(title)}</span>
                  <span className="a-dd">{t(detail)}</span>
                </button>
              ))}
            </div>
            <div
              className="vis reveal"
              ref={visRef}
              onPointerMove={(event) => {
                if (!fineTilt || !visRef.current || !pileRef.current) return;
                const box = visRef.current.getBoundingClientRect();
                const x = (event.clientX - box.left) / box.width - 0.5;
                const y = (event.clientY - box.top) / box.height - 0.5;
                pileRef.current.style.setProperty("--ry2", `${x * 14}deg`);
                pileRef.current.style.setProperty("--rx2", `${-y * 10}deg`);
              }}
              onPointerLeave={() => {
                if (!pileRef.current) return;
                pileRef.current.style.setProperty("--ry2", "0deg");
                pileRef.current.style.setProperty("--rx2", "0deg");
              }}
            >
              <div className="pile" ref={pileRef}>
                <div className={step === 0 ? "pane a-on" : "pane"}>
                  <div className="ph">
                    <b>1</b>
                    <span>{t("s1t")}</span>
                  </div>
                  <div className="pb">
                    <div className="amt">
                      <span
                        style={{
                          fontSize: "1rem",
                          color: "var(--mute)",
                          marginRight: 6,
                          fontWeight: 600,
                          letterSpacing: 0,
                        }}
                      >
                        USD
                      </span>
                      3.070
                    </div>
                    <div className="ok" style={{ marginTop: 12 }}>
                      <i>✓</i>
                      <span>{t("paidOk")}</span>
                    </div>
                    <p style={{ marginTop: 12 }}>{t("pv1")}</p>
                  </div>
                </div>
                <div className={step === 1 ? "pane a-on" : "pane"}>
                  <div className="ph">
                    <b>2</b>
                    <span>{t("s2t")}</span>
                  </div>
                  <div className="pb">
                    <p>{t("pv2")}</p>
                    <div className="try">
                      <button
                        type="button"
                        className={who === "seller" ? "sel" : ""}
                        onClick={() => {
                          setWho("seller");
                          takeOver(1);
                        }}
                      >
                        {t("trySeller")}
                      </button>
                      <button
                        type="button"
                        className={who === "dev" ? "sel" : ""}
                        onClick={() => {
                          setWho("dev");
                          takeOver(1);
                        }}
                      >
                        {t("tryDev")}
                      </button>
                    </div>
                    <div className={who === "dev" ? "res yes" : "res no"}>
                      {who === "dev" ? t("resYes") : t("resNo")}
                    </div>
                  </div>
                </div>
                <div className={step === 2 ? "pane a-on" : "pane"}>
                  <div className="ph">
                    <b>3</b>
                    <span>{t("s3t")}</span>
                  </div>
                  <div className="pb">
                    <div className="a-swap">
                      <div>{t("sw1")}</div>
                      <span>⇄</span>
                      <div>{t("sw2")}</div>
                    </div>
                    <p style={{ marginTop: 14 }}>{t("pv3")}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pad" id="unidades">
        <div className="wrap">
          <div className="units-top reveal">
            <div>
              <span className="eyebrow">{t("e3")}</span>
              <h2 dangerouslySetInnerHTML={html("h2c")} />
            </div>
            <p>{t("unitsP")}</p>
          </div>
          <div className="ugrid">
            <article className="a-unit reveal">
              <div className="photo a">
                <em>{t("avail")}</em>
              </div>
              <div className="ub">
                <div className="nm">Rojas 1798</div>
                <div className="a-bar">Villa Crespo · Buenos Aires</div>
                <div className="price">
                  <small>USD</small>131.000
                </div>
                <div className="a-facts">
                  <span>{t("rooms")}</span>
                  <span>48 m²</span>
                  <span>{t("rojasD")}</span>
                </div>
                <a className="go" href="/app">
                  <span>{t("see")}</span> →
                </a>
              </div>
            </article>
            <article className="a-unit reveal">
              <div className="photo b">
                <em>{t("avail")}</em>
              </div>
              <div className="ub">
                <div className="nm">Besares 2300</div>
                <div className="a-bar">Núñez · Buenos Aires</div>
                <div className="price">
                  <small>USD</small>210.800
                </div>
                <div className="a-facts">
                  <span>{t("rooms")}</span>
                  <span>68 m²</span>
                  <span>{t("besD")}</span>
                </div>
                <a className="go" href="/app">
                  <span>{t("see")}</span> →
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="pad a-faq" id="preguntas">
        <div className="wrap faq-grid">
          <div className="reveal">
            <span className="eyebrow">{t("e4")}</span>
            <h2>{t("h2d")}</h2>
            <p className="hint">{t("faqHint")}</p>
          </div>
          <div className="reveal">
            <details open>
              <summary>{t("q1")}</summary>
              <p>{t("a1")}</p>
            </details>
            <details>
              <summary>{t("q2")}</summary>
              <p>{t("a2")}</p>
            </details>
            <details>
              <summary>{t("q3")}</summary>
              <p>{t("a3")}</p>
            </details>
          </div>
        </div>
      </section>

      <section className="close">
        <div className="wrap">
          <h2 className="reveal" dangerouslySetInnerHTML={html("closeH")} />
          <p className="reveal">{t("closeP")}</p>
          <a className="a-btn btn-light reveal" href="/app">
            <span>{t("enter")}</span>
            <span className="arr">→</span>
          </a>
          <div className="trust">{t("trust")}</div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <span>
            <img className="footmark" src="/andiamo-mark.png" alt="" width={256} height={256} aria-hidden="true" />
            © 2026 {BRAND}
          </span>
          <span>{t("foot")}</span>
        </div>
      </footer>
    </div>
  );
}
