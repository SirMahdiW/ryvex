import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, Search, Sparkles, X } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { ArtistAvatar, EmptyState, Cover } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { searchArtists } from "../lib/dataClient";
import { useDebounce } from "../lib/useDebounce";
import type { AppData, Artist } from "../types";
import { artistName, trackTitle } from "../types";
import { localized, num, tr } from "../lib/i18n";

function suggestions() {
  return [tr("Shadmehr", "شادمهر"), tr("Rap", "رپ"), tr("Remix", "ریمیکس"), tr("Piano", "پیانو"), tr("Sad", "غمگین"), tr("Traditional", "سنتی")];
}

const fa = num;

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
  const { play, currentTrack } = usePlayer();
  const { history } = useUser();
  const [term, setTerm] = useState(data.query);
  const debounced = useDebounce(term, 320);
  const searchRef = useRef(data.search);
  searchRef.current = data.search;
  const lastTerm = useRef(data.query);
  const [artists, setArtists] = useState<Artist[]>([]);
  // Built once per history change instead of once per rendered row: the old
  // code rebuilt this 120-entry array inside every one of 120 rows.
  const historyTracks = useMemo(() => history.map((entry) => entry.track), [history]);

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

  useEffect(() => {
    const trimmed = data.query.trim();
    if (!trimmed) {
      setArtists([]);
      return;
    }
    let alive = true;
    searchArtists(trimmed)
      .then((hits) => {
        if (alive) setArtists(hits);
      })
      .catch(() => {
        if (alive) setArtists([]);
      });
    return () => {
      alive = false;
    };
  }, [data.query]);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    lastTerm.current = trimmed;
    data.search(trimmed);
  };

  const top = data.results[0] ?? null;
  const rest = data.results.slice(1);
  const total = data.results.length + data.freeResults.length;

  return (
    <div className={`screen-enter ${mobile ? "" : "space-y-8"}`}>
      <div className={mobile ? "mb-5" : "mb-2"}>
        <div className="flex items-center gap-2">
          {onClose ? (
            <button type="button" className="icon-button mobile-touch" onClick={onClose} aria-label={tr("Close search", "بستن جستجو")}>
              <ArrowLeft size={20} />
            </button>
          ) : null}
          <form
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              submit(term);
            }}
            role="search"
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
            <input
              className="search-pill w-full pl-11 pr-11 text-[13.5px]"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={tr("Track, artist or mood…", "آهنگ، هنرمند یا حال‌وهوا…")}
              aria-label={tr("Search tracks and artists", "جستجوی آهنگ و هنرمند")}
              autoFocus={autoFocus}
              enterKeyHint="search"
            />
            {term ? (
              <button
                type="button"
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-white/10 hover:text-text-primary"
                onClick={() => {
                  setTerm("");
                  lastTerm.current = "";
                }}
                aria-label={tr("Clear search", "پاک کردن جستجو")}
              >
                <X size={15} />
              </button>
            ) : null}
          </form>
        </div>

        {!mobile ? (
          <div className="mt-5">
            <p className="eyebrow mb-2.5">{tr("Try a search", "یک جستجو را امتحان کن")}</p>
            <div className="flex flex-wrap gap-2">
              {suggestions().map((suggestion) => (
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
      ) : term.trim() ? (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow mb-1.5">{tr("Results", "نتیجه‌ها")}</p>
              <h2 className="text-[24px] font-semibold tracking-[-0.03em]">
                {tr(`${fa(total)} results for “${data.query}”`, `${fa(total)} نتیجه برای «${data.query}»`)}
              </h2>
            </div>
            <span className="text-[11.5px] text-text-muted">
              {tr(`${fa(data.results.length)} full · ${fa(data.freeResults.length)} previews`, `${fa(data.results.length)} کامل · ${fa(data.freeResults.length)} پیش‌نمایش`)}
            </span>
          </div>

          {artists.length > 0 ? (
            <section className="mb-6">
              <p className="eyebrow mb-2.5">{tr("Artists", "هنرمندها")}</p>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {artists.slice(0, 8).map((artist) => (
                  <button
                    key={artist.id || artist.slug}
                    type="button"
                    className="w-[104px] shrink-0 rounded-md bg-ink-2 p-2.5 text-center transition-colors hover:bg-ink-4"
                    onClick={() => navigate("artist", artist.slug)}
                  >
                    <ArtistAvatar artist={artist} size="medium" className="mx-auto aspect-square w-full" />
                    <span className="mt-2 block truncate text-[12px] font-semibold">
                      {localized(artist.name, artist.farsi_name)}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] text-text-muted">{tr("Artist", "هنرمند")}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {top ? (
            <div className="glass-panel mb-6 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
              <Cover track={top} size="large" className="h-[112px] w-[112px] shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="badge">{tr("Top result", "بهترین نتیجه")}</span>
                <h3 className="mt-2 truncate text-[22px] font-semibold tracking-[-0.02em]">
                  {trackTitle(top)}
                </h3>
                <p className="truncate text-[12.5px] text-text-secondary">{artistName(top)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => play(top, data.results)}>
                    {tr("Play now", "همین حالا پخش کن")}
                  </button>
                  {top.artist?.slug ? (
                    <button type="button" className="btn" onClick={() => navigate("artist", top.artist.slug)}>
                      {tr("Artist page", "صفحه‌ی هنرمند")}
                    </button>
                  ) : null}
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
              title={tr("Nothing found in the catalogue", "چیزی در کاتالوگ پیدا نشد")}
              body={tr("Try a shorter word, a Persian title or one of the suggested searches. 30-second previews are searchable too.", "یک کلمه‌ی کوتاه‌تر، عنوان فارسی یا یکی از جستجوهای پیشنهادی را امتحان کن. پیش‌نمایش‌های ۳۰ ثانیه‌ای هم جستجو می‌شوند.")}
            />
          ) : null}

          {data.freeResults.length > 0 ? (
            <div className="mt-8">
              <div className="mb-3">
                <p className="eyebrow mb-1.5">{tr("Free preview", "پیش‌نمایش رایگان")}</p>
                <h3 className="text-[17px] font-semibold">{tr("Deezer & iTunes", "دیزر و آیتیونز")}</h3>
                <p className="text-[12px] text-text-secondary">{tr("About 30 seconds of any track, no account needed.", "حدود ۳۰ ثانیه از هر آهنگ، بدون نیاز به حساب.")}</p>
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
              <h2 className="text-[15px] font-semibold">{tr("Recently played", "اخیراً گوش دادی")}</h2>
            </div>
            {history.length === 0 ? (
              <p className="text-[12.5px] text-text-secondary">{tr("You haven't played anything yet. Search for an artist.", "هنوز چیزی پخش نکردی. اسم یک هنرمند را جستجو کن.")}</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.025]">
                {history.slice(0, 5).map((entry, index) => (
                  <TrackRow
                    key={`${entry.track.id}-${entry.at}`}
                    track={entry.track}
                    index={index}
                    queue={historyTracks}
                    active={currentTrack?.id === entry.track.id}
                    onPlay={() => play(entry.track, historyTracks)}
                    mobile={mobile}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={15} className="text-accent-hover" />
              <h2 className="text-[15px] font-semibold">{tr("Browse by mood", "مرور بر اساس حال‌وهوا")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {data.categories.slice(0, 8).map((category) => (
                <button
                  key={category.slug}
                  type="button"
                  className="glass-soft flex items-center justify-between px-4 py-3 text-right text-[12.5px] font-medium hover:border-border-strong"
                  onClick={() => navigate("category", category.slug)}
                >
                  <span className="truncate">{localized(category.name, category.farsi_name)}</span>
                  <span className="mr-2 text-[10px] text-text-muted">{fa(category.artist_count)}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
