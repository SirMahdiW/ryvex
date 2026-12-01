import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useIsMobile } from "../lib/useIsMobile";
import type { AppData } from "../types";
import NowPlayingPanel from "./NowPlayingPanel";
import PlayerBar from "./PlayerBar";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import MobileBottomTabs from "./mobile/MobileBottomTabs";
import MobileHeader from "./mobile/MobileHeader";
import MobileHome from "./mobile/MobileHome";
import MobileMiniPlayer from "./mobile/MobileMiniPlayer";
import MobileSearch from "./mobile/MobileSearch";
import { DownloadsScreen, FavoritesScreen } from "../screens/CollectionScreens";
import { AlbumScreen, ArtistScreen, BrowseScreen, CategoriesScreen, CategoryScreen } from "../screens/DiscoveryScreens";
import EqualizerScreen from "../screens/EqualizerScreen";
import HomeScreen from "../screens/HomeScreen";
import LibraryScreen from "../screens/LibraryScreen";
import NowPlayingScreen from "../screens/NowPlayingScreen";
import { PlaylistScreen, PlaylistsScreen } from "../screens/PlaylistScreens";
import { NotificationsScreen, PremiumScreen } from "../screens/PremiumScreens";
import { ProfileScreen, SettingsScreen } from "../screens/AccountScreens";
import QueueScreen from "../screens/QueueScreen";
import SearchScreen from "../screens/SearchScreen";

export default function Shell({ data }: { data: AppData }) {
  const isMobile = useIsMobile();
  return isMobile ? <MobileShell data={data} /> : <DesktopShell data={data} />;
}

function ErrorBanner({ data }: { data: AppData }) {
  if (!data.error) return null;
  return (
    <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-danger/40 bg-danger/10 p-4">
      <AlertCircle className="mt-0.5 shrink-0 text-danger" size={17} />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] text-text-primary">{data.error}</p>
        <button
          type="button"
          className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] text-accent-hover hover:underline"
          onClick={data.refresh}
        >
          <RefreshCw size={12} /> Try again
        </button>
      </div>
    </div>
  );
}

function ScreenRouter({ data, mobile }: { data: AppData; mobile: boolean }) {
  switch (data.view) {
    case "home":
      return <HomeScreen data={data} mobile={mobile} />;
    case "search":
      return <SearchScreen data={data} mobile={mobile} />;
    case "browse":
      return <BrowseScreen data={data} mobile={mobile} />;
    case "library":
      return <LibraryScreen data={data} mobile={mobile} />;
    case "playlists":
      return <PlaylistsScreen data={data} mobile={mobile} />;
    case "playlist":
      return <PlaylistScreen data={data} mobile={mobile} />;
    case "favorites":
      return <FavoritesScreen mobile={mobile} />;
    case "downloads":
      return <DownloadsScreen mobile={mobile} />;
    case "categories":
      return <CategoriesScreen data={data} mobile={mobile} />;
    case "category":
      return <CategoryScreen data={data} mobile={mobile} />;
    case "artist":
      return <ArtistScreen data={data} mobile={mobile} />;
    case "album":
      return <AlbumScreen mobile={mobile} />;
    case "profile":
      return <ProfileScreen mobile={mobile} />;
    case "settings":
      return <SettingsScreen />;
    case "equalizer":
      return <EqualizerScreen />;
    case "premium":
      return <PremiumScreen />;
    case "notifications":
      return <NotificationsScreen />;
    case "queue":
    case "history":
      return <QueueScreen />;
    case "nowplaying":
      return <NowPlayingScreen mobile={false} />;
    default:
      return <HomeScreen data={data} mobile={mobile} />;
  }
}

function useShortcuts() {
  const { toggle } = usePlayer();
  const { navigate, back } = useNav();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (typing) return;
      if (event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.key === "/") {
        event.preventDefault();
        navigate("search");
      } else if (event.key === "Escape") {
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, navigate, back]);
}

function DesktopShell({ data }: { data: AppData }) {
  const [panelOpen, setPanelOpen] = useState(false);
  useShortcuts();

  return (
    <div className="relative flex h-full w-full flex-col bg-bg-base">
      <div className="jalebi-aurora" />
      <div className="relative z-10 flex min-h-0 flex-1">
        <Sidebar data={data} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar data={data} />
          <main className="app-scroll min-h-0 flex-1 overflow-y-auto px-6 py-6 xl:px-9 xl:py-8">
            <div className="mx-auto w-full max-w-[1560px]">
              <ErrorBanner data={data} />
              <ScreenRouter data={data} mobile={false} />
            </div>
          </main>
        </div>
        {panelOpen && data.view !== "nowplaying" ? <NowPlayingPanel onClose={() => setPanelOpen(false)} /> : null}
      </div>
      {data.view === "nowplaying" ? null : (
        <PlayerBar panelOpen={panelOpen} onTogglePanel={() => setPanelOpen((open) => !open)} />
      )}
    </div>
  );
}

function MobileShell({ data }: { data: AppData }) {
  const { navigate, back, view } = useNav();
  useShortcuts();

  if (view === "nowplaying") {
    return <NowPlayingScreen mobile onClose={back} />;
  }

  return (
    <div className="relative min-h-screen w-full bg-bg-base pb-[132px]">
      <div className="jalebi-aurora" />
      <div className="relative z-10">
        {view === "search" ? (
          <div className="px-3 py-3">
            <MobileSearch data={data} />
          </div>
        ) : (
          <>
            <MobileHeader />
            <div className="px-4 pb-4 pt-5">
              <ErrorBanner data={data} />
              {view === "home" ? (
                <MobileHome data={data} />
              ) : (
                <ScreenRouter data={data} mobile />
              )}
            </div>
          </>
        )}
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-30">
        <MobileMiniPlayer />
        <MobileBottomTabs />
      </div>
      {view === "search" ? null : null}
      <span className="hidden" onClick={() => navigate("home")} />
    </div>
  );
}
