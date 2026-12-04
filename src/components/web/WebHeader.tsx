import { useState } from "react";
import type { FormEvent } from "react";
import { Bell, Menu, Search, Sparkles, X } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import type { AppData } from "../../types";
import { gradientFor, initials } from "../../lib/format";
import BrandMark from "../BrandMark";
import { tr } from "../../lib/i18n";

const links: Array<{ label: string; view: Parameters<AppData["navigate"]>[0] }> = [
  { label: tr("Home", "خانه"), view: "home" },
  { label: tr("Browse", "کاوش"), view: "browse" },
  { label: tr("Genres", "ژانرها"), view: "categories" },
  { label: tr("Featured playlists", "پلی‌لیست‌های منتخب"), view: "publicPlaylists" },
  { label: tr("Mix", "میکس"), view: "mixes" },
  { label: tr("Library", "کتابخانه"), view: "library" },
  { label: tr("Playlists", "پلی‌لیست‌ها"), view: "playlists" },
];

export default function WebHeader({ data }: { data: AppData }) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const { navigate, view } = useNav();
  const { profile, unreadCount } = useUser();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = term.trim();
    if (trimmed) {
      data.search(trimmed);
      setOpen(false);
    }
  };

  return (
    <header className="web-header">
      <div className="web-wrap flex h-full items-center gap-6">
        <button type="button" className="flex shrink-0 items-center gap-2.5" onClick={() => navigate("home")} aria-label={tr("SirW music home", "صفحه‌ی اصلی SirW music")}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-black">
            <BrandMark size={19} />
          </span>
          <span className="text-[15px] font-extrabold tracking-[-0.02em]">SirW music</span>
        </button>

        <nav className="hidden items-center gap-5 lg:flex" aria-label={tr("Main path", "مسیر اصلی")}>
          {links.map((link) => (
            <button
              key={link.view}
              type="button"
              className={`text-[13px] font-bold transition-colors ${view === link.view ? "text-text-primary" : "text-text-secondary hover:text-text-primary"}`}
              onClick={() => navigate(link.view)}
              aria-current={view === link.view ? "page" : undefined}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <form className="ml-auto hidden w-full max-w-[300px] md:block" onSubmit={submit} role="search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={14} />
            <input
              className="search-pill w-full pl-9 text-[12.5px]"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={tr("Search music", "جستجوی موسیقی")}
              aria-label={tr("Search music", "جستجوی موسیقی")}
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button type="button" className="btn hidden h-9 px-4 text-[12.5px] sm:inline-flex" onClick={() => navigate("premium")}>
            <Sparkles size={14} /> {tr("Get Premium", "پرمیوم بگیر")}
          </button>
          <button
            type="button"
            className="icon-button relative"
            onClick={() => navigate("notifications")}
            aria-label={tr(`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`, `اعلان‌ها${unreadCount ? `، ${unreadCount} خوانده‌نشده` : ""}`)}
          >
            <Bell size={16} />
            {unreadCount > 0 ? <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" /> : null}
          </button>
          <button
            type="button"
            className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-black"
            style={{ background: gradientFor(profile.email) }}
            onClick={() => navigate("profile")}
            aria-label={tr("Open profile", "باز کردن پروفایل")}
          >
            {initials(profile.name)}
          </button>
          <button type="button" className="icon-button lg:hidden" onClick={() => setOpen((value) => !value)} aria-label={tr("Menu", "منو")} aria-expanded={open}>
            {open ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-border-subtle bg-ink-1 lg:hidden">
          <div className="web-wrap flex flex-col py-3">
            {links.map((link) => (
              <button
                key={link.view}
                type="button"
                className="flex h-10 items-center text-left text-[13px] text-text-secondary"
                onClick={() => {
                  navigate(link.view);
                  setOpen(false);
                }}
              >
                {link.label}
              </button>
            ))}
            <form className="mt-2 md:hidden" onSubmit={submit}>
              <input
                className="search-pill w-full text-[12.5px]"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder={tr("Search music", "جستجوی موسیقی")}
                aria-label={tr("Search music", "جستجوی موسیقی")}
              />
            </form>
          </div>
        </div>
      ) : null}
    </header>
  );
}
