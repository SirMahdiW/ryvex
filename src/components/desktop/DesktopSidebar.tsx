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

const primary: Array<{ label: string; view: Parameters<AppData["navigate"]>[0]; icon: typeof Home }> = [
  { label: "Home", view: "home", icon: Home },
  { label: "Search", view: "search", icon: Search },
];

const groups: Array<{
  title: string;
  items: Array<{ label: string; view: Parameters<AppData["navigate"]>[0]; icon: typeof Home }>;
}> = [
  {
    title: "Browse",
    items: [
      { label: "Browse", view: "browse", icon: Compass },
      { label: "Genres", view: "categories", icon: Sparkles },
    ],
  },
  {
    title: "Your collection",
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
      <div className="flex items-center px-5 pb-2 pt-5">
        <button
          type="button"
          className="flex min-w-0 items-center gap-2.5"
          onClick={() => navigate("home")}
          aria-label="SirW music home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-black">
            <BrandMark size={18} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold tracking-[-0.02em]">SirW music</span>
          </span>
        </button>
      </div>

      <nav className="px-3 pb-1 pt-2" aria-label="Primary">
        {primary.map(({ label, view: itemView, icon: Icon }) => (
          <button
            key={label}
            type="button"
            className={`flex h-11 w-full items-center gap-5 rounded-[4px] px-3 text-[15px] font-bold transition-colors ${
              view === itemView ? "text-text-primary" : "text-text-secondary hover:text-text-primary"
            }`}
            onClick={() => navigate(itemView)}
            aria-current={view === itemView ? "page" : undefined}
          >
            <Icon size={24} strokeWidth={view === itemView ? 2.2 : 1.9} className="shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </nav>

      <div className="mx-2 mt-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-ink-1">
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <button
            type="button"
            className="flex items-center gap-2.5 text-[15px] font-bold text-text-secondary transition-colors hover:text-text-primary"
            onClick={() => navigate("library")}
          >
            <Library size={22} strokeWidth={1.9} />
            Your Library
          </button>
          <button
            type="button"
            className="icon-button h-8 w-8"
            onClick={() => navigate("playlists")}
            aria-label="Create a playlist"
          >
            <Plus size={18} />
          </button>
        </div>

        <nav className="app-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 pb-3" aria-label="Collection">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.06em] text-text-muted">{group.title}</p>
              <div className="flex flex-col">
                {group.items.map(({ label, view: itemView, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    className="nav-row h-9 text-[13.5px] font-medium"
                    data-active={view === itemView}
                    onClick={() => navigate(itemView)}
                    aria-current={view === itemView ? "page" : undefined}
                  >
                    <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                    <span className="flex-1 truncate">{label}</span>
                    {counts[itemView] ? (
                      <span className="font-mono text-[10px] text-text-muted">{counts[itemView]}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div>
            <div className="mb-1 flex items-center justify-between px-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-text-muted">Playlists</p>
            </div>
            <div className="flex flex-col">
              {data.playlists.slice(0, 8).map((playlist) => (
                <button
                  key={playlist.id}
                  type="button"
                  className="nav-row h-10 text-[13px] font-normal"
                  data-active={data.route.param === playlist.id}
                  onClick={() => data.openPlaylist(playlist.id)}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-[9px] font-semibold text-white"
                    style={{ background: gradientFor(playlist.id) }}
                  >
                    {playlist.tracks.length}
                  </span>
                  <span className="flex-1 truncate">
                    <span className="block truncate">{playlist.name}</span>
                    <span className="block truncate text-[11px] text-text-muted">
                      Playlist · {playlist.tracks.length} tracks
                    </span>
                  </span>
                </button>
              ))}
              {data.playlists.length === 0 ? (
                <button type="button" className="nav-row h-10 text-[12.5px] text-text-muted" onClick={() => navigate("library")}>
                  <Plus size={16} />
                  <span>Create your first playlist</span>
                </button>
              ) : null}
            </div>
          </div>
        </nav>
      </div>

      <div className="flex items-center gap-1 px-4 py-3">
        <button
          type="button"
          className="icon-button"
          data-active={view === "notifications"}
          onClick={() => navigate("notifications")}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <span className="relative">
            <Bell size={17} />
            {unreadCount > 0 ? <span className="absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent" /> : null}
          </span>
        </button>
        <button
          type="button"
          className="icon-button"
          data-active={view === "settings"}
          onClick={() => navigate("settings")}
          aria-label="Settings"
        >
          <Settings size={17} />
        </button>
        <button
          type="button"
          className="ml-auto flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-left transition-colors hover:bg-white/[0.08]"
          onClick={() => navigate("profile")}
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-black"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
          <span className="max-w-[96px]">
            <span className="block truncate text-[12px] font-bold">{profile.name}</span>
          </span>
        </button>
      </div>
    </aside>
  );
}
