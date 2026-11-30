import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import { useDebounce } from "../../lib/useDebounce";
import { usePlayer } from "../../context/PlayerContext";
import type { AppData } from "../../types";
import TrackRow from "../TrackRow";

export default function MobileSearch({ data, onClose }: { data: AppData; onClose: () => void }) {
  const [term, setTerm] = useState(data.query);
  const debounced = useDebounce(term, 300);
  const searchRef = useRef(data.search);
  searchRef.current = data.search;
  const { currentTrack, play } = usePlayer();

  useEffect(() => {
    const trimmed = debounced.trim();
    if (trimmed) searchRef.current(trimmed);
  }, [debounced]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg-base">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border-subtle px-3">
        <button
          type="button"
          className="icon-button mobile-touch"
          onClick={() => {
            data.goHome();
            onClose();
          }}
          aria-label="Close search"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
          <input
            className="search-pill w-full pl-9 pr-9 text-[13px]"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search tracks"
            aria-label="Search tracks"
            autoFocus
          />
          {term ? (
            <button
              type="button"
              className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center justify-center text-text-muted mobile-touch"
              onClick={() => setTerm("")}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        {data.error ? <p role="alert" className="mb-4 text-[12px] text-danger">{data.error}</p> : null}
        {data.loading ? <p className="text-[12px] text-text-secondary">Searching…</p> : null}
        {term.trim() ? (
          <>
            <p className="mb-3 text-[12px] text-text-secondary">Results for “{term.trim()}”</p>
            <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
              {data.results.map((track, index) => (
                <TrackRow
                  key={`${track.source}-${track.id}-${index}`}
                  track={track}
                  index={index}
                  queue={data.results}
                  active={currentTrack?.id === track.id}
                  onPlay={() => play(track, data.results)}
                  mobile
                />
              ))}
            </div>
            {!data.loading && data.results.length === 0 && !data.error ? (
              <p className="mt-5 text-[13px] text-text-secondary">No TapSeda results found.</p>
            ) : null}
            {data.freeResults.length > 0 ? (
              <div className="mt-7">
                <p className="mb-3 text-[12px] text-text-secondary">
                  Free API previews (Deezer / iTunes), about 30 seconds each
                </p>
                <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
                  {data.freeResults.map((track, index) => (
                    <TrackRow
                      key={`${track.source}-${track.id}-${index}`}
                      track={track}
                      index={index}
                      queue={data.freeResults}
                      active={currentTrack?.id === track.id}
                      onPlay={() => play(track, data.freeResults)}
                      mobile
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="mb-3 text-[12px] text-text-secondary">Popular right now</p>
            <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
              {data.hotTracks.slice(0, 10).map((track, index) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={index}
                  queue={data.hotTracks}
                  active={currentTrack?.id === track.id}
                  onPlay={() => play(track, data.hotTracks)}
                  mobile
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
