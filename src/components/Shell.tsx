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
  return (
    <div className="flex h-full flex-col bg-ink-0">
      <div className="flex min-h-0 flex-1">
        <DesktopSidebar data={data} />
        <div className="flex min-w-0 flex-1 flex-col">
          <DesktopTopBar data={data} />
          <div className="flex min-h-0 flex-1">
            <main ref={mainRef} className="app-scroll min-w-0 flex-1 overflow-y-auto rounded-lg bg-ink-1 px-6 py-6 xl:px-8">
              <div className="mx-auto w-full max-w-[1180px]">
                <ErrorBanner data={data} />
                <ScreenRouter data={data} />
              </div>
            </main>
            <div className="hidden min-[1320px]:flex">
              <DesktopRail data={data} />
            </div>
          </div>
        </div>
      </div>
      <DesktopPlayer />
    </div>
  );
}

function WebShell({ data }: { data: AppData }) {
  const scrollRef = useResetScroll<HTMLDivElement>();
  return (
    <div ref={scrollRef} className="h-full overflow-y-auto bg-ink-0">
      <div className="ambient-glow" aria-hidden="true" />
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
