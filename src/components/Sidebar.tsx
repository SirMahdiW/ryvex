import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Compass, ExternalLink, Home, Library, ListMusic, Search, Settings2, Play, Music2 } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import { useIsTauri } from "../lib/useIsTauri";
import { APOLLO_STATION_URL, formatTime, trackCover } from "../types";
import type { AppData, Track } from "../types";

export default function Sidebar({ data }: { data: AppData }) {
  const [query, setQuery] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { queue, currentTrack, play } = usePlayer();
  const isTauri = useIsTauri();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) data.search(trimmed);
  };

  const openSearch = () => {
    if (query.trim()) data.search(query.trim());
    else inputRef.current?.focus();
  };

  const playHot = (track: Track) => play(track, data.hotTracks);

  return (
    <aside className="sidebar flex min-h-0 flex-col">
      <div className="px-4 pb-5 pt-5">
        <div className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]">
          <span>tapseda</span>
          <span className="sidebar-label h-[6px] w-[6px] rounded-full bg-accent shadow-glow" />
        </div>
        <form className="mt-4" onSubmit={submit}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={15} />
            <input
              ref={inputRef}
              className="search-pill w-full pl-9 text-[13px]"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search artists and tracks"
              aria-label="Search tracks"
            />
          </div>
        </form>
      </div>

      <nav className="flex flex-col gap-1 px-3">
        <button type="button" className="nav-row" data-active={data.section === "home"} onClick={data.goHome} title="Home">
          <Home size={17} />
          <span className="sidebar-label text-[13px]">Home</span>
        </button>
        <button type="button" className="nav-row" data-active={data.isSearch} onClick={openSearch} title="Search">
          <Search size={17} />
          <span className="sidebar-label text-[13px]">Search</span>
        </button>
        <button
          type="button"
          className="nav-row"
          data-active={data.section === "browse"}
          onClick={() => data.openBrowse()}
          title="Browse the full catalogue"
        >
          <Compass size={17} />
          <span className="sidebar-label text-[13px]">Browse all</span>
        </button>
        <button
          type="button"
          className="nav-row"
          data-active={data.section === "library"}
          onClick={data.openLibrary}
          title="Your Library"
        >
          <Library size={17} />
          <span className="sidebar-label text-[13px]">Your Library</span>
        </button>
        <button
          type="button"
          className="nav-row"
          data-active={showLibrary}
          onClick={() => setShowLibrary((value) => !value)}
          title="Session queue"
        >
          <ListMusic size={17} />
          <span className="sidebar-label text-[13px]">Queue</span>
        </button>
      </nav>

      {data.playlists.length > 0 ? (
        <div className="sidebar-label mx-3 mt-3 max-h-32 overflow-y-auto rounded-md border border-border-subtle bg-bg-surface p-2">
          <p className="px-1 pb-1 text-[11px] uppercase tracking-[0.08em] text-text-muted">Playlists</p>
          {data.playlists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              className="flex w-full items-center gap-2 rounded px-1 py-1.5 text-left text-[12px] hover:bg-bg-hover"
              onClick={() => data.openPlaylist(playlist.id)}
            >
              <Music2 size={12} className="shrink-0 text-text-muted" />
              <span className="truncate">{playlist.name}</span>
              <span className="ml-auto font-mono text-[10px] text-text-muted">{playlist.tracks.length}</span>
            </button>
          ))}
        </div>
      ) : null}

      {showLibrary ? (
        <div className="sidebar-label mx-3 mt-4 min-h-0 flex-1 overflow-y-auto rounded-md border border-border-subtle bg-bg-surface p-2">
          <p className="px-1 pb-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">Queue</p>
          {queue.length === 0 ? (
            <p className="px-1 text-[12px] text-text-secondary">Nothing queued yet.</p>
          ) : (
            queue.map((track, index) => (
              <button
                key={track.id}
                type="button"
                className="flex w-full items-center gap-2 rounded px-1 py-2 text-left hover:bg-bg-hover"
                onClick={() => play(track, queue)}
              >
                <span className="w-4 font-mono text-[10px] text-text-muted">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[12px]">{track.title}</span>
                {currentTrack?.id === track.id ? <span className="h-[6px] w-[6px] rounded-full bg-accent" /> : null}
              </button>
            ))
          )}
        </div>
      ) : null}

      <div className="sidebar-hot mt-6 min-h-0 flex-1 overflow-y-auto px-3">
        <p className="px-2 pb-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">Hot tracks</p>
        {data.hotTracks.slice(0, 12).map((track, index) => (
          <div key={track.id} className="group flex h-9 items-center gap-2 rounded px-2 hover:bg-bg-hover">
            <span className="w-4 font-mono text-[10px] text-text-muted">{index + 1}</span>
            <img
              src={trackCover(track, "thumbnail") ?? ""}
              alt=""
              className="h-6 w-6 rounded object-cover"
              onError={(event) => {
                event.currentTarget.style.visibility = "hidden";
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] text-text-primary">{track.title}</p>
              <p className="truncate text-[10px] text-text-secondary">{track.artist.name}</p>
            </div>
            <button
              type="button"
              className="icon-button h-6 w-6 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              onClick={() => playHot(track)}
              aria-label={`Play ${track.title}`}
            >
              <Play size={12} fill="currentColor" />
            </button>
          </div>
        ))}
      </div>

      <div className="border-t border-border-subtle px-4 py-3">
        {showSettings ? (
          <div className="sidebar-footer-label mb-3 rounded-md border border-border-subtle bg-bg-surface p-3 text-[11px] leading-relaxed text-text-secondary">
            <p className="pb-1 text-text-primary">{isTauri ? "Desktop bridge" : "Web proxy"}</p>
            <p>Transport: {isTauri ? "Rust scraper" : "VITE_API_BASE / /api"}</p>
            <p>Volume is saved locally.</p>
            <a
              className="mt-2 inline-flex items-center gap-1 text-accent hover:underline"
              href={APOLLO_STATION_URL}
              target="_blank"
              rel="noreferrer"
            >
              Discover Apollo Music <ExternalLink size={11} />
            </a>
          </div>
        ) : null}
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="icon-button"
            onClick={() => setShowSettings((value) => !value)}
            aria-label="Settings"
          >
            <Settings2 size={17} />
          </button>
          <div className="flex items-center gap-2">
            <span className="sidebar-footer-label text-[11px] text-text-muted">{queue.length} queued</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-bg-elevated text-text-secondary">
              <Music2 size={15} />
            </span>
          </div>
        </div>
        <p className="sidebar-footer-label mt-2 font-mono text-[10px] text-text-muted">
          {formatTime(data.hotTracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0))} in hot list
        </p>
      </div>
    </aside>
  );
}
