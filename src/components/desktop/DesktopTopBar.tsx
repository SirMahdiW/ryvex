import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bell, RefreshCw, Search, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import type { AppData } from "../../types";
import { gradientFor, initials } from "../../lib/format";
import { tr } from "../../lib/i18n";

const titles: Record<string, string> = {
  home: tr("Home", "خانه"),
  search: tr("Search", "جستجو"),
  browse: tr("Browse", "کاوش"),
  library: tr("Library", "کتابخانه"),
  playlists: tr("Playlists", "پلی‌لیست‌ها"),
  playlist: tr("Playlist", "پلی‌لیست"),
  favorites: tr("Favorites", "موردعلاقه‌ها"),
  downloads: tr("Downloads", "دانلودها"),
  categories: tr("Genres", "ژانرها"),
  category: tr("Genre", "ژانر"),
  artist: tr("Artist", "هنرمند"),
  album: tr("Album", "آلبوم"),
  profile: tr("Profile", "پروفایل"),
  settings: tr("Settings", "تنظیمات"),
  equalizer: tr("Equalizer", "اکولایزر"),
  premium: tr("Premium", "پرمیوم"),
  notifications: tr("Notifications", "اعلان‌ها"),
  queue: tr("Queue", "صف پخش"),
  history: tr("History", "تاریخچه"),
  nowplaying: tr("Playing", "در حال پخش"),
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
          aria-label={tr("Back", "بازگشت")}
        >
          <ArrowLeft size={17} />
        </button>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-text-primary transition-colors hover:bg-black disabled:text-text-muted"
          onClick={forward}
          disabled={!canForward}
          aria-label={tr("Forward", "جلو")}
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
            placeholder={tr(`Search in ${titles[view] ?? "Music"}`, `جستجو در ${titles[view] ?? "موسیقی"}`)}
            aria-label={tr("Search tracks", "جستجوی آهنگ")}
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-[4px] border border-border-subtle px-1.5 py-0.5 font-mono text-[9.5px] text-text-muted">
            /
          </kbd>
        </div>
      </form>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" className="icon-button" onClick={data.refresh} aria-label={tr("Refresh catalogue", "به‌روزرسانی کاتالوگ")} title={tr("Refresh", "به‌روزرسانی")}>
          <RefreshCw size={16} />
        </button>
        <button type="button" className="btn hidden h-8 px-4 text-[12px] xl:inline-flex" onClick={() => navigate("premium")}>
          <Sparkles size={14} /> {tr("See Premium", "پرمیوم را ببین")}
        </button>
        <button
          type="button"
          className="icon-button relative"
          onClick={() => navigate("notifications")}
          aria-label={tr(`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`, `اعلان‌ها${unreadCount ? `، ${unreadCount} خوانده‌نشده` : ""}`)}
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
          aria-label={tr("Open profile", "باز کردن پروفایل")}
        >
          {initials(profile.name)}
        </button>
      </div>
    </header>
  );
}
