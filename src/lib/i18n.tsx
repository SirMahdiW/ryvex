import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";

/**
 * Two-language UI. The app ships English by default and Persian on request.
 *
 * Every user-facing string is written as `tr("English", "Persian")` so both
 * languages live next to each other and neither can drift away unnoticed.
 * Language is a module-level value so plain helpers (formatters, data
 * clients) can translate too; components that render the toggle read the
 * context and a keyed Fragment remounts the shell when the language flips.
 */
export type Lang = "en" | "fa";

const STORAGE_KEY = "sirw-language";

function readLang(): Lang {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "fa" ? "fa" : "en";
  } catch {
    return "en";
  }
}

let active: Lang = readLang();

export function getLang(): Lang {
  return active;
}

export function isPersian(): boolean {
  return active === "fa";
}

/** English by default, Persian when the listener picked it. */
export function tr(english: string, persian: string): string {
  return active === "fa" ? persian : english;
}

/** Same choice for values that are not strings (arrays, configs, icons). */
export function pick<T>(english: T, persian: T): T {
  return active === "fa" ? persian : english;
}

/**
 * Pick the name in the active language and fall back to the other one when the
 * catalogue entry has no translation. Keeping the fallback here means English
 * never renders a Persian title while a track has an English one, and vice
 * versa, without dropping entries that only exist in one language.
 */
export function localized(latin?: string | null, persian?: string | null): string {
  const primary = active === "fa" ? persian : latin;
  const fallback = active === "fa" ? latin : persian;
  return (primary ?? "").trim() || (fallback ?? "").trim();
}

/**
 * The same name in the language that is *not* active, for the optional second
 * line under a title. Returns null when there is nothing extra to show.
 */
export function alternateName(latin?: string | null, persian?: string | null): string | null {
  const primary = active === "fa" ? persian : latin;
  const other = active === "fa" ? latin : persian;
  const text = (other ?? "").trim();
  if (!text || text === (primary ?? "").trim()) return null;
  return text;
}

/** Locale-aware numbers: Latin digits in English, Persian digits in Persian. */
export function num(value: number, options?: Intl.NumberFormatOptions): string {
  return value.toLocaleString(active === "fa" ? "fa-IR" : "en-US", options);
}

export function dirFor(lang: Lang): "rtl" | "ltr" {
  return lang === "fa" ? "rtl" : "ltr";
}

type LanguageValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
};

const LanguageContext = createContext<LanguageValue>({
  lang: active,
  setLang: () => undefined,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(active);

  const apply = useCallback((next: Lang) => {
    active = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable; the session still switches.
    }
    document.documentElement.lang = next;
    document.documentElement.dir = dirFor(next);
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirFor(lang);
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang: apply }), [lang, apply]);

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageValue {
  return useContext(LanguageContext);
}
