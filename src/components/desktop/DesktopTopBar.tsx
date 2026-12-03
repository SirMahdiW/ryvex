import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bell, RefreshCw, Search, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import type { AppData } from "../../types";
import { gradientFor, initials } from "../../lib/format";

const titles: Record<string, string> = {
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

export default function DesktopTopBar({ data }: { data: AppData }) {
  const [term, setTerm] = useState("");
  const { navigate, back, forward, canBack, canForward, view } = useNav();
  const { unreadCount, profile } = useUser();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = term.trim();
    if (trimmed) data.search(trimmed);
    else navigate("search");
  };

  return (
    <header className="app-topbar">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-text-primary transition-colors hover:bg-black disabled:text-text-muted"
          onClick={back}
          disabled={!canBack}
          aria-label="Back"
        >
          <ArrowLeft size={17} />
        </button>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-text-primary transition-colors hover:bg-black disabled:text-text-muted"
          onClick={forward}
          disabled={!canForward}
          aria-label="Forward"
        >
          <ArrowRight size={17} />
        </button>
      </div>

      <form className="w-full max-w-[380px]" onSubmit={submit} role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
          <input
            className="search-pill w-full pl-10 pr-12 text-[13px]"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={`Search ${titles[view] ?? "music"}`}
            aria-label="Search tracks"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-[4px] border border-border-subtle px-1.5 py-0.5 font-mono text-[9.5px] text-text-muted">
            /
          </kbd>
        </div>
      </form>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" className="icon-button" onClick={data.refresh} aria-label="Refresh catalogue" title="Refresh">
          <RefreshCw size={16} />
        </button>
        <button type="button" className="btn hidden h-8 px-4 text-[12px] xl:inline-flex" onClick={() => navigate("premium")}>
          <Sparkles size={14} /> Explore Premium
        </button>
        <button
          type="button"
          className="icon-button relative"
          onClick={() => navigate("notifications")}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell size={17} />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-1 font-mono text-[8.5px] text-black">
              {unreadCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-black"
          style={{ background: gradientFor(profile.email) }}
          onClick={() => navigate("profile")}
          aria-label="Open profile"
        >
          {initials(profile.name)}
        </button>
      </div>
    </header>
  );
}
