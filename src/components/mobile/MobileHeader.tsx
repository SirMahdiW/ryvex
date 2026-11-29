import { Search } from "lucide-react";

export default function MobileHeader({ onSearch }: { onSearch: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-subtle bg-bg-base/95 px-4 backdrop-blur">
      <div className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em]">
        tapseda
        <span className="h-[6px] w-[6px] rounded-full bg-accent shadow-glow" />
      </div>
      <button type="button" className="icon-button mobile-touch" onClick={onSearch} aria-label="Open search">
        <Search size={20} />
      </button>
    </header>
  );
}
