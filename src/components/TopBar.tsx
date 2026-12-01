import { Bell, ChevronLeft, ChevronRight, Flame, RefreshCw, Search, Sparkles } from "lucide-react";
import { useNav } from "../context/NavContext";
import { useUser } from "../context/UserContext";
import { gradientFor, initials } from "../lib/format";
import type { AppData, View } from "../types";

const LABELS: Record<View, string> = {
  home: "Home",
  search: "Search",
  browse: "Browse",
  library: "Library",
  playlists: "Playlists",
  playlist: "Playlist",
  favorites: "Favorites",
  downloads: "Downloads",
  categories: "Genres",
  category: "Genre",
  artist: "Artist",
  album: "Release",
  profile: "Profile",
  settings: "Settings",
  equalizer: "Equalizer",
  premium: "Premium",
  notifications: "Notifications",
  queue: "Queue",
  history: "History",
  nowplaying: "Now playing",
};

export default function TopBar({ data }: { data: AppData; panelOpen?: boolean; onTogglePanel?: () => void }) {
  const { back, forward, canBack, canForward, navigate, view } = useNav();
  const { unreadCount, profile, settings } = useUser();
  const prettyParam = data.route.param ? decodeURIComponent(data.route.param).replace(/-/g, " ") : null;

  return (
    <header data-region="topbar" className="topbar sticky top-0 z-30 flex h-[64px] shrink-0 items-center justify-between gap-4 px-5">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" className="icon-button" disabled={!canBack} onClick={back} aria-label="Back">
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="icon-button" disabled={!canForward} onClick={forward} aria-label="Forward">
          <ChevronRight size={18} />
        </button>
        <div className="ml-1 min-w-0 truncate text-[12.5px]">
          <span className="text-text-muted">{LABELS[view]}</span>
          {prettyParam ? (
            <>
              <span className="px-1.5 text-text-muted">/</span>
              <span className="capitalize text-text-secondary">{prettyParam}</span>
            </>
          ) : data.query && view === "search" ? (
            <>
              <span className="px-1.5 text-text-muted">/</span>
              <span className="text-text-secondary">{data.query}</span>
            </>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        className="hidden h-10 max-w-[360px] flex-1 items-center gap-2 rounded-xl border border-border-subtle bg-white/[0.035] px-3 text-left text-[12px] text-text-muted transition-colors hover:border-border-strong md:flex"
        onClick={() => navigate("search")}
      >
        <Search size={14} />
        <span className="flex-1 truncate">{data.query || "Search tracks, artists, genres"}</span>
        <kbd className="rounded border border-border-subtle px-1.5 py-0.5 font-mono text-[9px] text-text-muted">/</kbd>
      </button>

      <div className="flex items-center gap-1">
        <button type="button" className="chip hidden xl:inline-flex" onClick={() => navigate("browse")}>
          <Flame size={12} /> Hot
        </button>
        <button type="button" className="icon-button" onClick={data.refresh} aria-label="Refresh" title="Refresh">
          <RefreshCw size={16} />
        </button>
        <button
          type="button"
          className="icon-button relative"
          onClick={() => navigate("notifications")}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell size={17} />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] text-white">
              {unreadCount}
            </span>
          ) : null}
        </button>
        <button type="button" className="chip hidden lg:inline-flex" onClick={() => navigate("premium")}>
          <Sparkles size={12} /> {profile.plan === "premium" ? "Premium" : "Upgrade"}
        </button>
        <button
          type="button"
          className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold text-white ring-1 ring-white/15"
          style={{ background: gradientFor(profile.email) }}
          onClick={() => navigate("profile")}
          aria-label="Open profile"
        >
          {initials(profile.name)}
        </button>
      </div>
      {settings.reduceMotion ? <span className="sr-only">Reduced motion is on</span> : null}
    </header>
  );
}
