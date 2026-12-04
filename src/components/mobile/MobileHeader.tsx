import { Bell, ChevronLeft, Search } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import { gradientFor, initials } from "../../lib/format";
import type { View } from "../../types";
import BrandMark from "../BrandMark";
import { tr } from "../../lib/i18n";

function labels(): Partial<Record<View, string>> {
  return {
  home: "SirW music",
  library: tr("Library", "کتابخانه"),
  playlists: tr("Playlists", "پلی‌لیست‌ها"),
  playlist: tr("Playlist", "پلی‌لیست"),
  favorites: tr("Favorites", "موردعلاقه‌ها"),
  downloads: tr("Downloads", "دانلودها"),
  profile: tr("Profile", "پروفایل"),
  settings: tr("Settings", "تنظیمات"),
  equalizer: tr("Equalizer", "اکولایزر"),
  premium: tr("Premium", "پرمیوم"),
  notifications: tr("Inbox", "صندوق پیام"),
  categories: tr("Genres", "ژانرها"),
  category: tr("Genre", "ژانر"),
  artist: tr("Artist", "هنرمند"),
  album: tr("Album", "آلبوم"),
  queue: tr("Queue", "صف پخش"),
  history: tr("History", "تاریخچه"),
  browse: tr("Browse", "کاوش"),
  search: tr("Search", "جستجو"),
  publicPlaylists: tr("Featured playlists", "پلی‌لیست‌های منتخب"),
  publicPlaylist: tr("Playlist", "پلی‌لیست"),
  mixes: tr("Mixes & remixes", "میکس و ریمیکس"),
  mixer: tr("Remixer", "ریمیکس‌کننده"),
  };
}

export default function MobileHeader() {
  const { view, navigate, back, canBack } = useNav();
  const { unreadCount, profile } = useUser();
  const title = labels()[view] ?? "SirW music";

  return (
    <header className="mobile-header safe-top">
      <div className="flex h-14 items-center gap-1 px-2">
        {canBack ? (
          <button
            type="button"
            className="icon-button mobile-touch -ml-1"
            onClick={back}
            aria-label={tr("Back", "بازگشت")}
          >
            <ChevronLeft size={22} strokeWidth={1.9} />
          </button>
        ) : (
          <span className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-black">
            <BrandMark size={19} />
          </span>
        )}

        <div className="min-w-0 flex-1 px-2">
          <p className="truncate text-[20px] font-extrabold tracking-[-0.02em]">{title}</p>
        </div>

        <button
          type="button"
          className="icon-button mobile-touch"
          onClick={() => navigate("search")}
          aria-label={tr("Search", "جستجو")}
        >
          <Search size={19} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-button mobile-touch relative"
          onClick={() => navigate("notifications")}
          aria-label={tr(`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`, `اعلان‌ها${unreadCount ? `، ${unreadCount} خوانده‌نشده` : ""}`)}
        >
          <Bell size={19} strokeWidth={1.8} />
          {unreadCount > 0 ? (
            <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-accent" />
          ) : null}
        </button>
        <button
          type="button"
          className="mobile-touch mr-1 flex w-10 items-center justify-center"
          onClick={() => navigate("profile")}
          aria-label={tr("Profile", "پروفایل")}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-black"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
        </button>
      </div>
    </header>
  );
}
