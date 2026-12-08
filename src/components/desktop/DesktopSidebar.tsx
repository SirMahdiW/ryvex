import {
  AudioLines,
  Bell,
  CloudDownload,
  Compass,
  Disc3,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  PanelLeftClose,
  PanelLeftOpen,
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
import { num, tr } from "../../lib/i18n";

type View = Parameters<AppData["navigate"]>[0];

const primary: Array<{ label: string; view: View; icon: typeof Home }> = [
  { label: tr("Home", "خانه"), view: "home", icon: Home },
  { label: tr("Search", "جست‌وجو"), view: "search", icon: Search },
  { label: tr("Browse", "گشتن"), view: "browse", icon: Compass },
];

const groups: Array<{
  title: string;
  items: Array<{ label: string; view: View; icon: typeof Home }>;
}> = [
  {
    title: tr("Library", "کتابخانه"),
    items: [
      { label: tr("Songs", "آهنگ‌ها"), view: "library", icon: Library },
      { label: tr("Playlists", "پلی‌لیست‌ها"), view: "playlists", icon: ListMusic },
      { label: tr("Favorites", "موردعلاقه‌ها"), view: "favorites", icon: Heart },
      { label: tr("Downloads", "دانلودها"), view: "downloads", icon: CloudDownload },
    ],
  },
  {
    title: tr("Discover", "کشف"),
    items: [
      { label: tr("Genres", "سبک‌ها"), view: "categories", icon: Sparkles },
      { label: tr("Featured playlists", "پلی‌لیست‌های منتخب"), view: "publicPlaylists", icon: ListMusic },
      { label: tr("Mixes & remixes", "میکس و ریمیکس"), view: "mixes", icon: Disc3 },
    ],
  },
  {
    title: tr("Playback", "پخش"),
    items: [
      { label: tr("Queue", "صف پخش"), view: "queue", icon: ListMusic },
      { label: tr("History", "تاریخچه"), view: "history", icon: History },
      { label: tr("Equalizer", "اکولایزر"), view: "equalizer", icon: AudioLines },
    ],
  },
];

export default function DesktopSidebar({
  data,
  collapsed,
  onToggleCollapsed,
}: {
  data: AppData;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const { navigate, view } = useNav();
  const { favorites, downloads, unreadCount, profile } = useUser();

  const counts: Partial<Record<string, number>> = {
    favorites: favorites.length,
    downloads: downloads.filter((entry) => entry.status === "done").length,
  };

  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside className="desk-sidebar" data-collapsed={collapsed}>
      <div className="desk-side-brand">
        <button
          type="button"
          className="flex min-w-0 items-center gap-2.5"
          onClick={() => navigate("home")}
          aria-label={tr("SirW music home", "خانه‌ی SirW music")}
          title={tr("SirW music", "SirW music")}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-accent text-black">
            <BrandMark size={18} />
          </span>
          <span className="desk-side-brand-text min-w-0">
            <span className="block truncate text-[14px] font-extrabold tracking-[-0.02em]">SirW music</span>
            <span className="block truncate text-[10px] uppercase tracking-[0.16em] text-text-muted">
              {tr("Windows", "ویندوز")}
            </span>
          </span>
        </button>
      </div>

      <div className="desk-side-scroll">
        <nav aria-label={tr("Main navigation", "ناوبری اصلی")}>
          {primary.map(({ label, view: itemView, icon: Icon }) => (
            <button
              key={itemView}
              type="button"
              className="desk-side-link"
              data-active={view === itemView}
              onClick={() => navigate(itemView)}
              aria-current={view === itemView ? "page" : undefined}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} strokeWidth={1.9} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </nav>

        {groups.map((group) => (
          <div key={group.title} className="desk-side-group" data-hide-collapsed="true">
            <p className="desk-side-label">{group.title}</p>
            {group.items.map(({ label, view: itemView, icon: Icon }) => (
              <button
                key={itemView}
                type="button"
                className="desk-side-link"
                data-active={view === itemView}
                onClick={() => navigate(itemView)}
                aria-current={view === itemView ? "page" : undefined}
                title={collapsed ? label : undefined}
              >
                <Icon size={18} strokeWidth={1.9} className="shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {counts[itemView] ? (
                  <span className="font-mono text-[10px] tabular-nums text-text-muted">{num(counts[itemView] ?? 0)}</span>
                ) : null}
              </button>
            ))}
          </div>
        ))}

        <div className="desk-side-group" data-hide-collapsed="true">
          <div className="mb-1 flex items-center justify-between px-2.5">
            <p className="desk-side-label !p-0">{tr("Playlists", "پلی‌لیست‌ها")}</p>
            <button
              type="button"
              className="desk-nav-btn !h-6 !w-6"
              onClick={() => navigate("playlists")}
              aria-label={tr("Create a playlist", "ساختن پلی‌لیست")}
              title={tr("Create a playlist", "ساختن پلی‌لیست")}
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="desk-side-playlists">
            {data.playlists.slice(0, 7).map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                className="desk-side-playlist"
                data-active={data.route.param === playlist.id}
                onClick={() => data.openPlaylist(playlist.id)}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[10px] font-bold text-white"
                  style={{ background: gradientFor(playlist.id) }}
                >
                  {num(playlist.tracks.length)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium text-text-primary">{playlist.name}</span>
                  <span className="block truncate text-[10.5px] text-text-muted">
                    {tr(`${num(playlist.tracks.length)} tracks`, `${num(playlist.tracks.length)} آهنگ`)}
                  </span>
                </span>
              </button>
            ))}
            {data.playlists.length === 0 ? (
              <button
                type="button"
                className="desk-side-link !h-auto !items-start !py-2.5 text-[12px]"
                onClick={() => navigate("library")}
              >
                <Plus size={16} className="mt-0.5 shrink-0" />
                <span className="whitespace-normal text-start leading-snug">
                  {tr("Create your first playlist", "اولین پلی‌لیستت را بساز")}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="desk-side-footer">
        <button
          type="button"
          className="desk-icon-btn"
          data-active={view === "notifications"}
          onClick={() => navigate("notifications")}
          aria-label={tr(`Notifications${unreadCount ? `, ${num(unreadCount)} unread` : ""}`, `اعلان‌ها${unreadCount ? `، ${num(unreadCount)} خوانده‌نشده` : ""}`)}
          title={tr("Notifications", "اعلان‌ها")}
        >
          <span className="relative">
            <Bell size={17} />
            {unreadCount > 0 ? <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent" /> : null}
          </span>
        </button>
        <button
          type="button"
          className="desk-icon-btn"
          data-active={view === "settings"}
          onClick={() => navigate("settings")}
          aria-label={tr("Settings", "تنظیمات")}
          title={tr("Settings", "تنظیمات")}
        >
          <Settings size={17} />
        </button>
        <button
          type="button"
          className="desk-icon-btn"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? tr("Expand the library panel", "باز کردن پنل کتابخانه") : tr("Collapse the library panel", "جمع کردن پنل کتابخانه")}
          title={collapsed ? tr("Expand", "باز کردن") : tr("Collapse", "جمع کردن")}
        >
          <CollapseIcon size={17} />
        </button>
        <button
          type="button"
          className="desk-side-user flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-left transition-colors hover:bg-white/[0.08]"
          onClick={() => navigate("profile")}
          aria-label={tr("Open profile", "باز کردن پروفایل")}
          title={profile.name}
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-black"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
          <span className="desk-profile-text max-w-[92px] truncate text-[12px] font-semibold">{profile.name}</span>
        </button>
      </div>
    </aside>
  );
}
