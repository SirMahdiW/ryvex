import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, Bell, PanelRight, RefreshCw, Search, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import type { AppData } from "../../types";
import { gradientFor, initials } from "../../lib/format";
import { num, tr } from "../../lib/i18n";

const titles: Record<string, string> = {
  home: tr("Home", "خانه"),
  search: tr("Search", "جست‌وجو"),
  browse: tr("Browse", "گشتن"),
  library: tr("Library", "کتابخانه"),
  playlists: tr("Playlists", "پلی‌لیست‌ها"),
  playlist: tr("Playlist", "پلی‌لیست"),
  favorites: tr("Favorites", "موردعلاقه‌ها"),
  downloads: tr("Downloads", "دانلودها"),
  categories: tr("Genres", "سبک‌ها"),
  category: tr("Genre", "سبک"),
  artist: tr("Artist", "هنرمند"),
  album: tr("Album", "آلبوم"),
  profile: tr("Profile", "پروفایل"),
  settings: tr("Settings", "تنظیمات"),
  equalizer: tr("Equalizer", "اکولایزر"),
  premium: tr("Premium", "پریمیوم"),
  notifications: tr("Notifications", "اعلان‌ها"),
  queue: tr("Queue", "صف پخش"),
  history: tr("History", "تاریخچه"),
  nowplaying: tr("Now playing", "در حال پخش"),
  lyrics: tr("Lyrics", "متن آهنگ"),
  mixes: tr("Mixes & remixes", "میکس و ریمیکس"),
  mixer: tr("Remixer", "ریمیکسر"),
  publicPlaylists: tr("Featured playlists", "پلی‌لیست‌های منتخب"),
  publicPlaylist: tr("Playlist", "پلی‌لیست"),
};

export default function DesktopTopBar({
  data,
  railOpen,
  onToggleRail,
}: {
  data: AppData;
  railOpen: boolean;
  onToggleRail: () => void;
}) {
  const [term, setTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { navigate, back, forward, canBack, canForward, view } = useNav();
  const { unreadCount, profile } = useUser();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = term.trim();
    if (trimmed) data.search(trimmed);
    else navigate("search");
  };

  const section = titles[view] ?? tr("Music", "موسیقی");

  return (
    <header className="desk-topbar">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="desk-nav-btn"
          onClick={back}
          disabled={!canBack}
          aria-label={tr("Back", "بازگشت")}
          title={tr("Back", "بازگشت")}
        >
          <ArrowLeft size={16} />
        </button>
        <button
          type="button"
          className="desk-nav-btn"
          onClick={forward}
          disabled={!canForward}
          aria-label={tr("Forward", "جلو")}
          title={tr("Forward", "جلو")}
        >
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="desk-crumb hidden md:flex">
        <span>{tr("SirW music", "SirW music")}</span>
        <span aria-hidden="true">/</span>
        <b className="truncate">{section}</b>
      </div>

      <form className="desk-search mx-auto" onSubmit={submit} role="search">
        <Search className="desk-search-icon" size={15} />
        <input
          ref={inputRef}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={tr("Search tracks, artists and albums", "جست‌وجوی آهنگ، هنرمند و آلبوم")}
          aria-label={tr("Search the catalogue", "جست‌وجو در کاتالوگ")}
          spellCheck={false}
        />
        <kbd className="desk-kbd">Ctrl K</kbd>
      </form>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="desk-icon-btn"
          onClick={data.refresh}
          aria-label={tr("Refresh the catalogue", "به‌روزرسانی کاتالوگ")}
          title={tr("Refresh", "به‌روزرسانی")}
        >
          <RefreshCw size={16} />
        </button>
        <button type="button" className="desk-chip-btn" onClick={() => navigate("premium")}>
          <Sparkles size={13} className="text-accent" />
          {tr("Premium", "پریمیوم")}
        </button>
        <button
          type="button"
          className="desk-icon-btn relative"
          onClick={() => navigate("notifications")}
          aria-label={tr(`Notifications${unreadCount ? `, ${num(unreadCount)} unread` : ""}`, `اعلان‌ها${unreadCount ? `، ${num(unreadCount)} خوانده‌نشده` : ""}`)}
          title={tr("Notifications", "اعلان‌ها")}
        >
          <Bell size={17} />
          {unreadCount > 0 ? (
            <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-1 font-mono text-[8.5px] text-black">
              {num(unreadCount)}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="desk-icon-btn"
          data-active={railOpen}
          onClick={onToggleRail}
          aria-label={railOpen ? tr("Hide the now-playing panel", "بستن پنل در حال پخش") : tr("Show the now-playing panel", "نمایش پنل در حال پخش")}
          aria-pressed={railOpen}
          title={tr("Now playing panel", "پنل در حال پخش")}
        >
          <PanelRight size={17} />
        </button>
        <span className="desk-player-sep mx-1" aria-hidden="true" />
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-black"
          style={{ background: gradientFor(profile.email) }}
          onClick={() => navigate("profile")}
          aria-label={tr("Open profile", "باز کردن پروفایل")}
          title={profile.name}
        >
          {initials(profile.name)}
        </button>
      </div>
    </header>
  );
}
