import {
  AudioLines,
  Bell,
  CloudDownload,
  Compass,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  Plus,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import BrandMark from "../BrandMark";

const groups: Array<{
  title: string;
  items: Array<{ label: string; view: Parameters<AppData["navigate"]>[0]; icon: typeof Home }>;
}> = [
  {
    title: "Discover",
    items: [
      { label: "Home", view: "home", icon: Home },
      { label: "Search", view: "search", icon: Search },
      { label: "Browse", view: "browse", icon: Compass },
      { label: "Genres", view: "categories", icon: Sparkles },
    ],
  },
  {
    title: "Collection",
    items: [
      { label: "Library", view: "library", icon: Library },
      { label: "Playlists", view: "playlists", icon: ListMusic },
      { label: "Favorites", view: "favorites", icon: Heart },
      { label: "Downloads", view: "downloads", icon: CloudDownload },
    ],
  },
  {
    title: "Playback",
    items: [
      { label: "Queue", view: "queue", icon: ListMusic },
      { label: "History", view: "history", icon: History },
      { label: "Equalizer", view: "equalizer", icon: AudioLines },
    ],
  },
];

export default function DesktopSidebar({ data }: { data: AppData }) {
  const { navigate, view } = useNav();
  const { favorites, downloads, unreadCount, profile } = useUser();

  const counts: Partial<Record<string, number>> = {
    favorites: favorites.length,
    downloads: downloads.filter((entry) => entry.status === "done").length,
  };

  return (
    <aside className="app-sidebar">
      <div className="flex h-16 items-center gap-2.5 border-b border-border-subtle px-4">
        <button type="button" className="flex min-w-0 items-center gap-2.5" onClick={() => navigate("home")} aria-label="SirW music home">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-accent text-white shadow-[0_8px_20px_-10px_var(--accent-glow)]">
            <BrandMark size={19} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold tracking-[-0.02em]">SirW music</span>
          </span>
        </button>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 pb-4 pt-5">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-text-muted">{group.title}</p>
            <div className="flex flex-col gap-0.5">
              {group.items.map(({ label, view: itemView, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  className="nav-row"
                  data-active={view === itemView}
                  onClick={() => navigate(itemView)}
                  aria-current={view === itemView ? "page" : undefined}
                >
                  <Icon size={16} strokeWidth={1.8} className="shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  {counts[itemView] ? (
                    <span className="rounded-[5px] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-text-secondary">
                      {counts[itemView]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-text-muted">Playlists</p>
            <button
              type="button"
              className="text-text-muted transition-colors hover:text-text-primary"
              onClick={() => navigate("playlists")}
              aria-label="Open playlists"
            >
              <Plus size={13} />
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {data.playlists.slice(0, 6).map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                className="nav-row h-9"
                data-active={data.route.param === playlist.id}
                onClick={() => data.openPlaylist(playlist.id)}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[8px] font-semibold text-white"
                  style={{ background: gradientFor(playlist.id) }}
                >
                  {playlist.tracks.length}
                </span>
                <span className="flex-1 truncate text-[12.5px]">{playlist.name}</span>
              </button>
            ))}
            {data.playlists.length === 0 ? (
              <button type="button" className="nav-row h-9 text-[12px] text-text-muted" onClick={() => navigate("library")}>
                <Plus size={14} />
                <span>Create your first playlist</span>
              </button>
            ) : null}
          </div>
        </div>
      </nav>

      <div className="border-t border-border-subtle px-3 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="icon-button"
            data-active={view === "notifications"}
            onClick={() => navigate("notifications")}
            aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
          >
            <span className="relative">
              <Bell size={16} />
              {unreadCount > 0 ? <span className="absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent-2" /> : null}
            </span>
          </button>
          <button
            type="button"
            className="icon-button"
            data-active={view === "settings"}
            onClick={() => navigate("settings")}
            aria-label="Settings"
          >
            <Settings size={16} />
          </button>
          <button
            type="button"
            className="ml-auto flex items-center gap-2 rounded-[9px] px-1.5 py-1 text-left transition-colors hover:bg-white/[0.05]"
            onClick={() => navigate("profile")}
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white"
              style={{ background: gradientFor(profile.email) }}
            >
              {initials(profile.name)}
            </span>
            <span className="max-w-[92px]">
              <span className="block truncate text-[11.5px] font-medium">{profile.name}</span>
              <span className="block text-[9.5px] text-text-muted">{profile.plan === "premium" ? "Premium" : "Free"}</span>
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
