import { useState } from "react";
import { useIsMobile } from "../lib/useIsMobile";
import type { AppData } from "../types";
import BrowseView from "./BrowseView";
import LibraryView from "./LibraryView";
import MainContent from "./MainContent";
import NowPlayingPanel from "./NowPlayingPanel";
import PlayerBar from "./PlayerBar";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import MobileBottomTabs from "./mobile/MobileBottomTabs";
import type { MobileTab } from "./mobile/MobileBottomTabs";
import MobileFullPlayer from "./mobile/MobileFullPlayer";
import MobileHeader from "./mobile/MobileHeader";
import MobileHome from "./mobile/MobileHome";
import MobileMiniPlayer from "./mobile/MobileMiniPlayer";
import MobileSearch from "./mobile/MobileSearch";

export default function Shell({ data }: { data: AppData }) {
  const isMobile = useIsMobile();
  return isMobile ? <MobileShell data={data} /> : <DesktopShell data={data} />;
}

function DesktopShell({ data }: { data: AppData }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const togglePanel = () => setPanelOpen((open) => !open);

  return (
    <div className="relative flex h-full w-full flex-col bg-bg-base">
      <div className="jalebi-aurora" />
      <div className="relative z-10 flex min-h-0 flex-1">
        <Sidebar data={data} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar data={data} panelOpen={panelOpen} onTogglePanel={togglePanel} />
          <MainContent data={data} />
        </div>
        {panelOpen ? <NowPlayingPanel onClose={() => setPanelOpen(false)} /> : null}
      </div>
      <PlayerBar panelOpen={panelOpen} onTogglePanel={togglePanel} />
    </div>
  );
}

function MobileShell({ data }: { data: AppData }) {
  const [tab, setTab] = useState<MobileTab>("home");
  const [fullPlayer, setFullPlayer] = useState(false);

  const changeTab = (next: MobileTab) => {
    setTab(next);
    if (next === "browse" && data.section !== "browse") data.openBrowse();
    else if (next === "library") data.openLibrary();
    else if (next === "home" && data.section !== "home") data.goHome();
  };

  return (
    <div className="relative min-h-screen w-full bg-bg-base pb-[132px]">
      <div className="jalebi-aurora" />
      <div className="relative z-10">
        {tab === "search" ? (
          <MobileSearch data={data} onClose={() => setTab("home")} />
        ) : (
          <>
            <MobileHeader onSearch={() => setTab("search")} />
            <div className="px-4 py-5">
              {tab === "browse" ? (
                <BrowseView data={data} mobile />
              ) : tab === "library" ? (
                <LibraryView data={data} mobile />
              ) : (
                <MobileHome data={data} />
              )}
            </div>
          </>
        )}
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-30">
        <MobileMiniPlayer onExpand={() => setFullPlayer(true)} />
        <MobileBottomTabs tab={tab} onChange={changeTab} />
      </div>
      {fullPlayer ? <MobileFullPlayer onClose={() => setFullPlayer(false)} /> : null}
    </div>
  );
}
