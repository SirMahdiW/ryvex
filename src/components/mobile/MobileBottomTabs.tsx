import { Home, Library, Search, User } from "lucide-react";
import { useNav } from "../../context/NavContext";
import type { View } from "../../types";

export type MobileTab = "home" | "search" | "library" | "profile";

const TABS: Array<{ id: MobileTab; label: string; icon: typeof Home; views: View[] }> = [
  { id: "home", label: "Home", icon: Home, views: ["home", "browse", "categories", "category", "artist", "album"] },
  { id: "search", label: "Search", icon: Search, views: ["search"] },
  { id: "library", label: "Library", icon: Library, views: ["library", "playlists", "playlist", "favorites", "downloads"] },
  { id: "profile", label: "Profile", icon: User, views: ["profile", "settings", "equalizer", "premium", "notifications", "queue", "history"] },
];

export default function MobileBottomTabs() {
  const { view, navigate } = useNav();
  const active = TABS.find((tab) => tab.views.includes(view))?.id ?? "home";

  return (
    <nav data-region="mobile-tabs" className="relative z-20 flex h-[62px] items-stretch justify-around border-t border-border-subtle bg-bg-base">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`mobile-touch flex flex-1 flex-col items-center justify-center gap-1 ${
            active === id ? "text-accent-hover" : "text-text-muted"
          }`}
          onClick={() => navigate(id)}
          aria-current={active === id ? "page" : undefined}
        >
          <span className={`relative flex h-7 w-10 items-center justify-center rounded-full ${active === id ? "bg-accent-soft" : ""}`}>
            <Icon size={18} />
            {active === id ? <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-accent" /> : null}
          </span>
          <span className="text-[9.5px] font-medium">{label}</span>
        </button>
      ))}
    </nav>
  );
}
