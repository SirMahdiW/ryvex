import { Bell, Search, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import { gradientFor, initials } from "../../lib/format";
import type { View } from "../../types";

const LABELS: Partial<Record<View, string>> = {
  home: "Home",
  library: "Library",
  playlists: "Playlists",
  playlist: "Playlist",
  favorites: "Favorites",
  downloads: "Downloads",
  profile: "Profile",
  settings: "Settings",
  equalizer: "Equalizer",
  premium: "Premium",
  notifications: "Inbox",
  categories: "Genres",
  category: "Genre",
  artist: "Artist",
  album: "Release",
  queue: "Queue",
  history: "History",
  browse: "Browse",
};

export default function MobileHeader() {
  const { view, navigate, back, canBack } = useNav();
  const { unreadCount, profile } = useUser();
  const title = LABELS[view] ?? "SirW music";

  return (
    <header data-region="mobile-header" className="topbar sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-4">
      <div className="flex min-w-0 items-center gap-2">
        {canBack ? (
          <button type="button" className="icon-button mobile-touch -ml-2" onClick={back} aria-label="Back">
            <span className="text-[18px]">‹</span>
          </button>
        ) : (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
            style={{ background: "linear-gradient(145deg, var(--accent), var(--accent-2))" }}
          >
            <Sparkles size={15} />
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold tracking-[-0.02em]">{title}</p>
          <p className="truncate text-[9.5px] uppercase tracking-[0.16em] text-text-muted">SirW music</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className="icon-button mobile-touch" onClick={() => navigate("search")} aria-label="Search">
          <Search size={19} />
        </button>
        <button type="button" className="icon-button mobile-touch relative" onClick={() => navigate("notifications")} aria-label="Notifications">
          <Bell size={19} />
          {unreadCount > 0 ? (
            <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[8px] text-white">
              {unreadCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="mobile-touch flex w-9 items-center justify-center"
          onClick={() => navigate("profile")}
          aria-label="Profile"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white ring-1 ring-white/15"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
        </button>
      </div>
    </header>
  );
}
