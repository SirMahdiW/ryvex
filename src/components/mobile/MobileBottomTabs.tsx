import { Home, Library, Search, User } from "lucide-react";
import { useNav } from "../../context/NavContext";
import type { View } from "../../types";
import { tr } from "../../lib/i18n";

export type MobileTab = "home" | "search" | "library" | "profile";

function tabs(): Array<{ id: MobileTab; label: string; icon: typeof Home; views: View[] }> {
  return [
  { id: "home", label: tr("Home", "خانه"), icon: Home, views: ["home", "browse", "categories", "category", "artist", "album", "mixes", "mixer"] },
  { id: "search", label: tr("Search", "جستجو"), icon: Search, views: ["search"] },
  { id: "library", label: tr("Library", "کتابخانه"), icon: Library, views: ["library", "playlists", "playlist", "publicPlaylists", "publicPlaylist", "favorites", "downloads"] },
  {
    id: "profile",
    label: tr("You", "تو"),
    icon: User,
    views: ["profile", "settings", "equalizer", "premium", "notifications", "queue", "history"],
  },
  ];
}

export default function MobileBottomTabs() {
  const { view, navigate } = useNav();
  const active = tabs().find((tab) => tab.views.includes(view))?.id ?? "home";

  return (
    <nav className="mobile-tabbar" aria-label={tr("Main path", "مسیر اصلی")}>
      <div className="flex h-[58px] items-stretch">
        {tabs().map(({ id, label, icon: Icon }) => {
          const current = active === id;
          return (
            <button
              key={id}
              type="button"
              className={`mobile-touch relative flex flex-1 flex-col items-center justify-center gap-1 ${
                current ? "text-text-primary" : "text-text-muted"
              }`}
              onClick={() => navigate(id)}
              aria-current={current ? "page" : undefined}
            >
              <span className="relative flex h-6 items-center justify-center">
                <Icon size={20} strokeWidth={current ? 2 : 1.7} />
              </span>
              <span className={`text-[10px] leading-none ${current ? "font-semibold" : "font-medium"}`}>{label}</span>
              {current ? (
                <span className="absolute top-0 h-[2px] w-7 rounded-full bg-accent-hover" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
