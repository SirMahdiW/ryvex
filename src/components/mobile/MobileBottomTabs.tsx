import { Home, Library, Search, User } from "lucide-react";
import { useNav } from "../../context/NavContext";
import type { View } from "../../types";

export type MobileTab = "home" | "search" | "library" | "profile";

const TABS: Array<{ id: MobileTab; label: string; icon: typeof Home; views: View[] }> = [
  { id: "home", label: "Home", icon: Home, views: ["home", "browse", "categories", "category", "artist", "album"] },
  { id: "search", label: "Search", icon: Search, views: ["search"] },
  { id: "library", label: "Library", icon: Library, views: ["library", "playlists", "playlist", "favorites", "downloads"] },
  {
    id: "profile",
    label: "You",
    icon: User,
    views: ["profile", "settings", "equalizer", "premium", "notifications", "queue", "history"],
  },
];

export default function MobileBottomTabs() {
  const { view, navigate } = useNav();
  const active = TABS.find((tab) => tab.views.includes(view))?.id ?? "home";

  return (
    <nav className="mobile-tabbar" aria-label="Primary">
      <div className="flex h-[58px] items-stretch">
        {TABS.map(({ id, label, icon: Icon }) => {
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
