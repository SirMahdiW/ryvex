import { useNav } from "../../context/NavContext";
import type { AppData } from "../../types";
import ScreenRouter from "../ScreenRouter";
import ErrorBanner from "../ErrorBanner";
import NowPlayingScreen from "../../screens/NowPlayingScreen";
import MobileHeader from "./MobileHeader";
import MobileBottomTabs from "./MobileBottomTabs";
import MobileMiniPlayer from "./MobileMiniPlayer";

/**
 * The phone application. Touch first: sticky header, scrolling content,
 * compact mini player, bottom tabs, and a full-screen Now Playing layer that
 * replaces the whole shell instead of sitting inside it.
 */
export default function MobileShell({ data }: { data: AppData }) {
  const { view, back } = useNav();
  const immersive = view === "nowplaying";

  if (immersive) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-ink-0">
        <NowPlayingScreen mobile onClose={back} />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink-0">
      <MobileHeader />
      <main className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="px-4 pb-8 pt-3">
          <ErrorBanner data={data} />
          <ScreenRouter data={data} />
        </div>
      </main>
      <MobileMiniPlayer />
      <MobileBottomTabs />
    </div>
  );
}
