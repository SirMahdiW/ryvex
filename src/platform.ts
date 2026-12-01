import { createContext, useContext } from "react";

/**
 * The three products share data, playback and state, but not layout.
 *
 * - `desktop` — the Windows application (Tauri shell, mouse + keyboard).
 * - `web`     — the GitHub Pages website (browser, responsive down to phones).
 * - `mobile`  — the Android/iOS application (Tauri mobile, touch, safe areas).
 */
export type Platform = "desktop" | "web" | "mobile";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function isHandheld(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && typeof navigator.maxTouchPoints === "number" && navigator.maxTouchPoints > 1;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || touchMac;
}

/**
 * `?platform=` exists so each presentation layer can be reviewed in a plain
 * browser during development; it is ignored in production builds unless the
 * value is one of the three known ids.
 */
export function detectPlatform(): Platform {
  if (typeof window !== "undefined") {
    const override = new URLSearchParams(window.location.search).get("platform");
    if (override === "desktop" || override === "web" || override === "mobile") return override;
  }
  if (isTauri()) return isHandheld() ? "mobile" : "desktop";
  return "web";
}

export const PlatformContext = createContext<Platform>("web");

export function usePlatform(): Platform {
  return useContext(PlatformContext);
}

/** Copy that changes with the surface, kept in one place. */
export const platformCopy: Record<Platform, { name: string; tagline: string }> = {
  desktop: { name: "SirW music", tagline: "Desktop player" },
  web: { name: "SirW music", tagline: "Listen everywhere" },
  mobile: { name: "SirW music", tagline: "Pocket player" },
};
