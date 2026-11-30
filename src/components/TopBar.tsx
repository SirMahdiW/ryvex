import { ChevronLeft, ChevronRight, Flame, RefreshCw, PanelRight } from "lucide-react";
import { useIsTauri } from "../lib/useIsTauri";
import type { AppData } from "../types";

interface TopBarProps {
  data: AppData;
  panelOpen: boolean;
  onTogglePanel: () => void;
}

export default function TopBar({ data, panelOpen, onTogglePanel }: TopBarProps) {
  const isTauri = useIsTauri();
  const label = data.section === "browse" ? "Browse" : data.section === "library" ? "Library" : data.isSearch ? "Search" : "Home";

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-border-subtle bg-bg-base/95 px-6 backdrop-blur">
      <div className="flex items-center gap-3">
        <button type="button" className="icon-button" disabled={!data.canBack} onClick={data.back} aria-label="Back">
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          disabled={!data.canForward}
          onClick={data.forward}
          aria-label="Forward"
        >
          <ChevronRight size={18} />
        </button>
        <div className="ml-2 truncate text-[13px] text-text-secondary">
          <span className="text-text-muted">{label}</span>
          {data.isSearch ? <span> / {data.query}</span> : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="hidden rounded border border-border-subtle px-2 py-1 font-mono text-[10px] uppercase text-text-muted lg:inline">
          {isTauri ? "desktop" : "web"}
        </span>
        <button type="button" className="chip" onClick={data.goHome} title="Show hot tracks">
          <Flame size={13} /> Hot
        </button>
        <button type="button" className="icon-button" onClick={data.refresh} aria-label="Refresh" title="Refresh">
          <RefreshCw size={16} />
        </button>
        <button
          type="button"
          className={`icon-button max-[999px]:hidden ${panelOpen ? "text-accent" : ""}`}
          onClick={onTogglePanel}
          aria-label="Toggle now playing panel"
          title="Now playing"
        >
          <PanelRight size={16} />
        </button>
      </div>
    </header>
  );
}
