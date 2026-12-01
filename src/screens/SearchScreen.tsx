import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock3, Search, Sparkles, X } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, Cover } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { useDebounce } from "../lib/useDebounce";
import type { AppData } from "../types";
import { artistName } from "../types";

const SUGGESTIONS = ["Khodafez", "Samilone", "Shadmehr", "Piano", "Remix", "Sad"];

export default function SearchScreen({
  data,
  mobile = false,
  autoFocus = false,
  onClose,
}: {
  data: AppData;
  mobile?: boolean;
  autoFocus?: boolean;
  onClose?: () => void;
}) {
  const { navigate } = useNav();
  const { play, currentTrack, isPlaying } = usePlayer();
  const { history, favorites } = useUser();
  const [term, setTerm] = useState(data.query);
  const debounced = useDebounce(term, 320);
  const searchRef = useRef(data.search);
  searchRef.current = data.search;
  const lastTerm = useRef(data.query);

  useEffect(() => {
    const trimmed = debounced.trim();
    if (trimmed && trimmed !== lastTerm.current) {
      lastTerm.current = trimmed;
      searchRef.current(trimmed);
    }
  }, [debounced]);

  useEffect(() => {
    setTerm(data.query);
    lastTerm.current = data.query;
  }, [data.query]);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    lastTerm.current = trimmed;
    data.search(trimmed);
  };

  const top = data.results[0] ?? null;
  const rest = data.results.slice(1);

  return (
    <div className={`screen-enter ${mobile ? "" : "space-y-8"}`}>
      <div className={mobile ? "mb-5" : "mb-2"}>
        <div className="flex items-center gap-2">
          {onClose ? (
            <button type="button" className="icon-button mobile-touch" onClick={onClose} aria-label="Close search">
              <ArrowLeft size={20} />
            </button>
          ) : null}
          <form
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              submit(term);
            }}
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
            <input
              className="search-pill w-full pl-11 pr-11 text-[13.5px]"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search tracks, artists, moods"
              aria-label="Search tracks"
              autoFocus={autoFocus}
            />
            {term ? (
              <button
                type="button"
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-white/10 hover:text-text-primary"
                onClick={() => {
                  setTerm("");
                  lastTerm.current = "";
                }}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            ) : null}
          </form>
        </div>

        {!mobile ? (
          <div className="mt-5">
            <p className="eyebrow mb-2.5">Try a search</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="chip"
                  data-active={data.query.toLowerCase() === suggestion.toLowerCase()}
                  onClick={() => {
                    setTerm(suggestion);
                    submit(suggestion);
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {data.error ? (
        <div role="alert" className="mb-5 rounded-xl border border-danger/40 bg-danger/10 p-4 text-[12.5px]">
          {data.error}
        </div>
      ) : null}

      {data.loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-[58px] w-full" />
          ))}
        </div>
      ) : data.query ? (
        <>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="eyebrow mb-1.5">Results</p>
              <h2 className="text-[24px] font-semibold tracking-[-0.03em]">
                {data.results.length + data.freeResults.length} matches for “{data.query}”
              </h2>
            </div>
            <span className="text-[11.5px] text-text-muted">{data.results.length} full · {data.freeResults.length} previews</span>
          </div>

          {top ? (
            <div className="glass-panel mb-6 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
              <Cover track={top} size="large" className="h-[112px] w-[112px] shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="badge">Top result</span>
                <h3 className="mt-2 truncate text-[22px] font-semibold tracking-[-0.02em]">{top.title}</h3>
                <p className="truncate text-[12.5px] text-text-secondary">{artistName(top)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => play(top, data.results)}>
                    Play now
                  </button>
                  <button type="button" className="btn" onClick={() => navigate("artist", top.artist.slug)}>
                    Artist
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {rest.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.025]">
              {rest.map((track, index) => (
                <TrackRow
                  key={`${track.source}-${track.id}-${index}`}
                  track={track}
                  index={index + 1}
                  queue={data.results}
                  active={currentTrack?.id === track.id}
                  onPlay={() => play(track, data.results)}
                  mobile={mobile}
                />
              ))}
            </div>
          ) : null}

          {!data.loading && data.results.length === 0 && !data.error ? (
            <EmptyState
              icon={Search}
              title="Nothing on TapSeda for that"
              body="Try a shorter word, a Farsi title, or one of the suggested searches. Free 30-second previews from Deezer and iTunes are searched too."
            />
          ) : null}

          {data.freeResults.length > 0 ? (
            <div className="mt-8">
              <div className="mb-3">
                <p className="eyebrow mb-1.5">Free previews</p>
                <h3 className="text-[17px] font-semibold">Deezer and iTunes</h3>
                <p className="text-[12px] text-text-secondary">Around 30 seconds each, no account needed.</p>
              </div>
              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.025]">
                {data.freeResults.map((track, index) => (
                  <TrackRow
                    key={`${track.source}-${track.id}-${index}`}
                    track={track}
                    index={index}
                    queue={data.freeResults}
                    active={currentTrack?.id === track.id}
                    onPlay={() => play(track, data.freeResults)}
                    mobile={mobile}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className={mobile ? "space-y-6" : "grid gap-6 lg:grid-cols-2"}>
          <section>
            <div className="mb-3 flex items-center gap-2">
              <Clock3 size={15} className="text-text-muted" />
              <h2 className="text-[15px] font-semibold">Recent searches</h2>
            </div>
            {history.length === 0 ? (
              <p className="text-[12.5px] text-text-secondary">Nothing played yet. Search for an artist to begin.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.025]">
                {history.slice(0, 5).map((entry, index) => (
                  <TrackRow
                    key={`${entry.track.id}-${entry.at}`}
                    track={entry.track}
                    index={index}
                    queue={history.map((item) => item.track)}
                    active={currentTrack?.id === entry.track.id}
                    onPlay={() => play(entry.track, history.map((item) => item.track))}
                    mobile={mobile}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={15} className="text-accent-hover" />
              <h2 className="text-[15px] font-semibold">Discover by mood</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {data.categories.slice(0, 8).map((category) => (
                <button
                  key={category.slug}
                  type="button"
                  className="glass-soft flex items-center justify-between px-4 py-3 text-left text-[12.5px] font-medium hover:border-border-strong"
                  onClick={() => navigate("category", category.slug)}
                >
                  <span className="truncate">{category.name}</span>
                  <span className="ml-2 text-[10px] text-text-muted">{category.artist_count}</span>
                </button>
              ))}
            </div>
            {favorites.length > 0 ? (
              <p className="mt-4 text-[11.5px] text-text-muted">
                {favorites.length} favorites · {isPlaying ? "playing now" : "paused"}
              </p>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
