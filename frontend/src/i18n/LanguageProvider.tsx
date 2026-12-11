import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { formatMessage, MESSAGES, type Locale, type MessageKey } from "./messages";

const STORAGE_KEY = "cedo.locale";

type I18n = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<I18n | null>(null);

function readLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "es" || stored === "en" || stored === "pt") return stored;
  } catch {
    // Private mode can block storage. Spanish remains the product default.
  }
  return "es";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale);

  const setLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The switcher still updates this tab when storage is blocked.
    }
    setLocaleState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => formatMessage(MESSAGES[locale][key], vars),
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useI18n tiene que usarse dentro de LanguageProvider");
  return value;
}
