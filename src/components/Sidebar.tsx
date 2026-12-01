import { useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Bell,
  CloudDownload,
  Compass,
  AudioLines,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  Plus,
  Search,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import { useNav } from "../context/NavContext";
import { useUser } from "../context/UserContext";
import { gradientFor, initials } from "../lib/format";
import type { AppData } from "../types";

const groups: Array<{
  title: string;
  items: Array<{ label: string; view: Parameters<AppData["navigate"]>[0]; icon: typeof Home }>;
}> = [
  {
    title: "Discover",
    items: [
      { label: "Home", view: "home", icon: Home },
      { label: "Search", view: "search", icon: Search },
      { label: "Browse all", view: "browse", icon: Compass },
      { label: "Genres", view: "categories", icon: Sparkles },
    ],
  },
  {
    title: "Your music",
    items: [
      { label: "Library", view: "library", icon: Library },
      { label: "Playlists", view: "playlists", icon: ListMusic },
      { label: "Favorites", view: "favorites", icon: Heart },
      { label: "Downloads", view: "downloads", icon: CloudDownload },
    ],
  },
  {
    title: "Audio",
    items: [
      { label: "Equalizer", view: "equalizer", icon: AudioLines },
      { label: "Queue", view: "queue", icon: ListMusic },
      { label: "History", view: "history", icon: History },
    ],
  },
];

export default function Sidebar({ data }: { data: AppData }) {
  const [term, setTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { navigate, view } = useNav();
  const { favorites, downloads, unreadCount, profile } = useUser();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = term.trim();
    if (trimmed) data.search(trimmed);
    else inputRef.current?.focus();
  };

  const counts: Partial<Record<string, number>> = {
    favorites: favorites.length,
    downloads: downloads.filter((entry) => entry.status === "done").length,
    notifications: unreadCount,
  };

  return (
    <aside className="sidebar flex min-h-0 flex-col" data-region="sidebar">
      <div className="relative z-10 px-4 pb-4 pt-5">
        <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => navigate("home")}>
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-lg"
            style={{ background: "linear-gradient(145deg, var(--accent), var(--accent-2))" }}
          >
            <Sparkles size={19} />
          </span>
          <span className="sidebar-label min-w-0">
            <span className="block truncate text-[15px] font-semibold tracking-[-0.02em]">SirW music</span>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-text-muted">Premium player</span>
          </span>
        </button>

        <form className="mt-4" onSubmit={submit}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={14} />
            <input
              ref={inputRef}
              className="search-pill h-9 w-full pl-9 text-[12px]"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search"
              aria-label="Search tracks"
            />
          </div>
        </form>
      </div>

      <nav className="relative z-10 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 pb-3">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="sidebar-section mb-1.5 px-3 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-text-muted">
              {group.title}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map(({ label, view: itemView, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  className="nav-row"
                  data-active={view === itemView}
                  onClick={() => navigate(itemView)}
                  title={label}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="sidebar-label flex-1 truncate">{label}</span>
                  {counts[itemView] ? (
                    <span className="sidebar-label rounded-full bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] text-text-secondary">
                      {counts[itemView]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        ))}

        {data.playlists.length > 0 ? (
          <div className="sidebar-section">
            <div className="mb-1.5 flex items-center justify-between px-3">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-text-muted">Playlists</p>
              <button type="button" className="text-text-muted hover:text-text-primary" onClick={() => navigate("playlists")} aria-label="New playlist">
                <Plus size={13} />
              </button>
            </div>
            <div className="flex flex-col gap-0.5">
              {data.playlists.slice(0, 5).map((playlist) => (
                <button
                  key={playlist.id}
                  type="button"
                  className="nav-row h-9"
                  data-active={data.route.param === playlist.id}
                  onClick={() => data.openPlaylist(playlist.id)}
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[8px] font-bold text-white"
                    style={{ background: gradientFor(playlist.id) }}
                  >
                    {playlist.tracks.length || "0"}
                  </span>
                  <span className="sidebar-label flex-1 truncate">{playlist.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </nav>

      <div className="relative z-10 border-t border-border-subtle px-3 py-3">
        <button
          type="button"
          className="nav-row"
          data-active={view === "notifications"}
          onClick={() => navigate("notifications")}
          title="Notifications"
        >
          <Bell size={16} />
          <span className="sidebar-label flex-1 truncate">Notifications</span>
          {unreadCount > 0 ? (
            <span className="sidebar-label flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] text-white">
              {unreadCount}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="nav-row"
          data-active={view === "settings"}
          onClick={() => navigate("settings")}
          title="Settings"
        >
          <Settings size={16} />
          <span className="sidebar-label flex-1 truncate">Settings</span>
        </button>

        <button
          type="button"
          className="mt-2 flex w-full items-center gap-2.5 rounded-xl border border-border-subtle bg-white/[0.035] p-2 text-left hover:border-border-strong"
          onClick={() => navigate("profile")}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
          <span className="sidebar-label min-w-0 flex-1">
            <span className="block truncate text-[12px] font-medium">{profile.name}</span>
            <span className="block text-[10px] text-text-muted">{profile.plan === "premium" ? "Premium" : "Free plan"}</span>
          </span>
          <User size={14} className="sidebar-label shrink-0 text-text-muted" />
        </button>
      </div>
    </aside>
  );
}
