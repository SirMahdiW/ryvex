import { Compass, Home, Library, Search } from "lucide-react";

export type MobileTab = "home" | "browse" | "search" | "library";

interface MobileBottomTabsProps {
  tab: MobileTab;
  onChange: (tab: MobileTab) => void;
}

const tabs: Array<{ id: MobileTab; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "browse", label: "Browse", icon: Compass },
  { id: "search", label: "Search", icon: Search },
  { id: "library", label: "Library", icon: Library },
];

export default function MobileBottomTabs({ tab, onChange }: MobileBottomTabsProps) {
  return (
    <nav className="flex h-[60px] items-stretch justify-around border-t border-border-subtle bg-bg-base">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`mobile-touch flex flex-1 flex-col items-center justify-center gap-1 ${tab === id ? "text-accent" : "text-text-muted"}`}
          onClick={() => onChange(id)}
          aria-current={tab === id ? "page" : undefined}
        >
          <Icon size={19} />
          <span className="text-[10px]">{label}</span>
        </button>
      ))}
    </nav>
  );
}
