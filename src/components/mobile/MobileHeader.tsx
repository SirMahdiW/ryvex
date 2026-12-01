import { Bell, ChevronLeft, Search } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import { gradientFor, initials } from "../../lib/format";
import type { View } from "../../types";
import BrandMark from "../BrandMark";

const LABELS: Partial<Record<View, string>> = {
  home: "SirW music",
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
  search: "Search",
};

export default function MobileHeader() {
  const { view, navigate, back, canBack } = useNav();
  const { unreadCount, profile } = useUser();
  const title = LABELS[view] ?? "SirW music";
  const root = view === "home";

  return (
    <header className="mobile-header safe-top">
      <div className="flex h-14 items-center gap-1 px-2">
        {canBack && !root ? (
          <button
            type="button"
            className="icon-button mobile-touch -ml-1"
            onClick={back}
            aria-label="Back"
          >
            <ChevronLeft size={22} strokeWidth={1.9} />
          </button>
        ) : (
          <span className="ml-1 flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent text-white">
            <BrandMark size={19} />
          </span>
        )}

        <div className="min-w-0 flex-1 px-2">
          <p className="truncate text-[16px] font-semibold tracking-[-0.025em]">{title}</p>
          {root ? (
            <p className="truncate text-[10px] uppercase tracking-[0.16em] text-text-muted">
              Pocket player
            </p>
          ) : null}
        </div>

        <button
          type="button"
          className="icon-button mobile-touch"
          onClick={() => navigate("search")}
          aria-label="Search"
        >
          <Search size={19} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-button mobile-touch relative"
          onClick={() => navigate("notifications")}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell size={19} strokeWidth={1.8} />
          {unreadCount > 0 ? (
            <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-accent-2" />
          ) : null}
        </button>
        <button
          type="button"
          className="mobile-touch mr-1 flex w-10 items-center justify-center"
          onClick={() => navigate("profile")}
          aria-label="Profile"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-1 ring-white/15"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
        </button>
      </div>
    </header>
  );
}
