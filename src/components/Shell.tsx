import { useEffect, useRef, useState } from "react";
import { PlatformContext, detectPlatform } from "../platform";
import { useNav } from "../context/NavContext";
import type { AppData } from "../types";
import ScreenRouter from "./ScreenRouter";
import ErrorBanner from "./ErrorBanner";
import DesktopSidebar from "./desktop/DesktopSidebar";
import DesktopTopBar from "./desktop/DesktopTopBar";
import DesktopRail from "./desktop/DesktopRail";
import DesktopPlayer from "./desktop/DesktopPlayer";
import WebHeader from "./web/WebHeader";
import WebFooter from "./web/WebFooter";
import WebPlayer from "./web/WebPlayer";
import MobileShell from "./mobile/MobileShell";

export default function Shell({ data }: { data: AppData }) {
  const [platform] = useState(detectPlatform);
  return (
    <PlatformContext.Provider value={platform}>
      {platform === "desktop" ? <DesktopShell data={data} /> : platform === "mobile" ? <MobileShell data={data} /> : <WebShell data={data} />}
    </PlatformContext.Provider>
  );
}

/** Every screen starts at its own top, in every shell. */
function useResetScroll<T extends HTMLElement>() {
  const { route } = useNav();
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [route.view, route.param]);
  return ref;
}

function DesktopShell({ data }: { data: AppData }) {
  const mainRef = useResetScroll<HTMLElement>();
  const { view } = useNav();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => readDesktopPref("sidebar") === "collapsed" || (typeof window !== "undefined" && window.innerWidth < 1180),
  );
  const [railOpen, setRailOpen] = useState(() => {
    const saved = readDesktopPref("rail");
    if (saved) return saved === "open";
    return typeof window !== "undefined" ? window.innerWidth >= 1360 : true;
  });

  // Shrinking the window folds the library away so the canvas stays usable.
  // Widening never overrides the panel the listener chooses to keep.
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 1180px)");
    const fold = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) setSidebarCollapsed(true);
    };
    narrow.addEventListener("change", fold);
    return () => narrow.removeEventListener("change", fold);
  }, []);

  const toggleSidebar = () =>
    setSidebarCollapsed((current) => {
      const next = !current;
      writeDesktopPref("sidebar", next ? "collapsed" : "expanded");
      return next;
    });

  const toggleRail = () =>
    setRailOpen((current) => {
      const next = !current;
      writeDesktopPref("rail", next ? "open" : "closed");
      // A wide dock needs room: on narrow windows give it the space the
      // library panel was using instead of squeezing the content canvas.
      if (next && typeof window !== "undefined" && window.innerWidth < 1180) {
        setSidebarCollapsed(true);
        writeDesktopPref("sidebar", "collapsed");
      }
      return next;
    });

  return (
    <div className="desk-root">
      <DesktopTopBar data={data} railOpen={railOpen} onToggleRail={toggleRail} />
      <div className="desk-body">
        <DesktopSidebar data={data} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} />
        <div className="desk-canvas">
          <div className="desk-ambient" data-active={view === "nowplaying"} aria-hidden="true" />
          <main ref={mainRef} className="desk-main">
            <div className="desk-main-inner">
              <ErrorBanner data={data} />
              <ScreenRouter data={data} />
            </div>
          </main>
        </div>
        {railOpen ? <DesktopRail data={data} onClose={toggleRail} /> : null}
      </div>
      <DesktopPlayer />
    </div>
  );
}

/** Desktop panel widths survive restarts without touching the app settings. */
function readDesktopPref(key: string): string | null {
  try {
    return window.localStorage.getItem(`sirw-desk-${key}`);
  } catch {
    return null;
  }
}

function writeDesktopPref(key: string, value: string) {
  try {
    window.localStorage.setItem(`sirw-desk-${key}`, value);
  } catch {
    // Storage can be unavailable; the session still remembers the choice.
  }
}

function WebShell({ data }: { data: AppData }) {
  const scrollRef = useResetScroll<HTMLDivElement>();
  const { view } = useNav();
  return (
    <div ref={scrollRef} className="h-full overflow-y-auto bg-ink-0">
      <div className="ambient-glow" aria-hidden="true" />
      <div className="np-ambient" data-active={view === "nowplaying"} aria-hidden="true" />
      <div className="relative z-10">
        <WebHeader data={data} />
        <main className="web-wrap pb-8 pt-8 sm:pt-12">
          <ErrorBanner data={data} />
          <ScreenRouter data={data} />
        </main>
        <WebFooter />
        <div className="h-[calc(64px+env(safe-area-inset-bottom)+1.5rem)]" aria-hidden="true" />
        <WebPlayer />
      </div>
    </div>
  );
}
