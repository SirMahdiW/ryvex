import { useEffect, useState } from "react";
import { ArrowLeft, Clock3, ListMusic, Loader2, Pause, Play, Plus, Shuffle } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { getPublicPlaylist, getPublicPlaylists } from "../lib/dataClient";
import { gradientFor } from "../lib/format";
import type { AppData, PublicPlaylist, Track } from "../types";
import { formatLongTime } from "../types";
import { localized, num, tr } from "../lib/i18n";

/** Square artwork for a curated playlist, with a gradient fallback. */
export function PublicPlaylistArt({
  playlist,
  className = "",
  rounded = "rounded-md",
}: {
  playlist: PublicPlaylist;
  className?: string;
  rounded?: string;
}) {
  const [broken, setBroken] = useState(false);
  const source = playlist.cover_medium_url || playlist.cover_url || playlist.cover_thumbnail_url;
  if (source && !broken) {
    return (
      <div className={`art-frame overflow-hidden ${rounded} ${className}`}>
        <img
          src={source}
          alt={localized(playlist.name, playlist.farsi_name)}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      </div>
    );
  }
  return (
    <div
      className={`art-frame flex items-center justify-center ${rounded} ${className}`}
      style={{ background: gradientFor(playlist.slug || playlist.name) }}
    >
      <ListMusic className="text-white/70" size={36} strokeWidth={1.5} />
    </div>
  );
}

function songCount(count: number): string {
  return tr(`${num(count)} tracks`, `${num(count)} آهنگ`);
}

/** tapseda.com/playlist — the curated, editor-made collections. */
export function PublicPlaylistsScreen({ mobile = false }: { mobile?: boolean }) {
  const { navigate } = useNav();
  const [items, setItems] = useState<PublicPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getPublicPlaylists(1, 40)
      .then((page) => {
        if (!alive) return;
        setItems(page.results);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : tr("Could not fetch the playlists.", "دریافت پلی‌لیست‌ها ناموفق بود."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("From TapSeda", "از تپ‌صدا")}
        title={tr("Featured playlists", "پلی‌لیست‌های منتخب")}
        subtitle={tr("Curated TapSeda collections; from rap and pop to remixes and instrumentals.", "مجموعه‌های دست‌چین‌شده‌ی تپ‌صدا؛ از رپ و پاپ تا ریمیکس و موسیقی بی‌کلام.")}
      />

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-[13px] text-text-secondary">
          <Loader2 size={16} className="animate-spin" /> {tr("Fetching playlists…", "در حال دریافت پلی‌لیست‌ها…")}
        </div>
      ) : error ? (
        <EmptyState
          icon={ListMusic}
          title={tr("Playlists could not be loaded", "پلی‌لیست‌ها بارگذاری نشد")}
          body={error}
          action={
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              {tr("Try again", "تلاش دوباره")}
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState icon={ListMusic} title={tr("No playlists found", "پلی‌لیستی پیدا نشد")} body={tr("No featured collections have been published yet.", "فعلاً مجموعه‌ی منتخبی منتشر نشده است.")} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((playlist) => (
            <div
              key={playlist.id}
              className="group relative min-w-0 rounded-md bg-ink-2 p-3 transition-colors duration-200 hover:bg-ink-4"
            >
              <div className="relative">
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-[4px] text-left shadow-[0_8px_24px_rgba(0,0,0,.5)]"
                  onClick={() => navigate("publicPlaylist", playlist.slug)}
                  aria-label={tr(`Open ${localized(playlist.name, playlist.farsi_name)}`, `باز کردن ${localized(playlist.name, playlist.farsi_name)}`)}
                >
                  <PublicPlaylistArt
                    playlist={playlist}
                    rounded="rounded-none"
                    className="aspect-square w-full"
                  />
                </button>
                <button
                  type="button"
                  className="play-fab absolute bottom-2 right-2 flex h-12 w-12 translate-y-2 items-center justify-center opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
                  onClick={() => navigate("publicPlaylist", playlist.slug)}
                  aria-label={tr(`Open ${localized(playlist.name, playlist.farsi_name)}`, `باز کردن ${localized(playlist.name, playlist.farsi_name)}`)}
                >
                  <Play size={18} fill="currentColor" className="translate-x-[1px]" />
                </button>
              </div>
              <div className="mt-3 min-w-0">
                <button
                  type="button"
                  className="block max-w-full truncate text-right text-[15px] font-bold text-text-primary hover:underline"
                  onClick={() => navigate("publicPlaylist", playlist.slug)}
                >
                  {localized(playlist.name, playlist.farsi_name)}
                </button>
                <p className="mt-1 truncate text-[12.5px] text-text-secondary">
                  {mobile ? songCount(playlist.items_count) : (playlist.description || songCount(playlist.items_count))}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** One curated playlist with its full track list. */
export function PublicPlaylistScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const { navigate } = useNav();
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const slug = data.route.param ?? "";
  const [playlist, setPlaylist] = useState<PublicPlaylist | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setPlaylist(null);
    setTracks([]);
    setPage(1);
    setSaved(false);
    getPublicPlaylist(slug, 1, 100)
      .then((detail) => {
        if (!alive) return;
        setPlaylist(detail.playlist);
        setTracks(detail.items.map((item) => item.track));
        setCount(detail.count);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : tr("Could not open this playlist.", "این پلی‌لیست باز نشد."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  const loadMore = () => {
    if (!playlist || loadingMore || tracks.length >= count) return;
    const next = page + 1;
    setLoadingMore(true);
    getPublicPlaylist(slug, next, 100)
      .then((detail) => {
        setPage(next);
        setTracks((current) => {
          const seen = new Set(current.map((track) => track.id));
          return [...current, ...detail.items.map((item) => item.track).filter((track) => !seen.has(track.id))];
        });
      })
      .catch(() => undefined)
      .finally(() => setLoadingMore(false));
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-[13px] text-text-secondary">
        <Loader2 size={16} className="animate-spin" /> {tr("Opening playlist…", "در حال باز کردن پلی‌لیست…")}
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="screen-enter space-y-6">
        <button type="button" className="btn" onClick={() => navigate("publicPlaylists")}>
          <ArrowLeft size={14} /> {tr("Featured playlists", "پلی‌لیست‌های منتخب")}
        </button>
        <EmptyState
          icon={ListMusic}
          title={tr("Playlist not found", "پلی‌لیست پیدا نشد")}
          body={error ?? tr("The playlist link may have changed.", "شاید آدرس پلی‌لیست عوض شده باشد.")}
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("publicPlaylists")}>
              {tr("All playlists", "همه‌ی پلی‌لیست‌ها")}
            </button>
          }
        />
      </div>
    );
  }

  const activeInPlaylist = currentTrack ? tracks.some((track) => track.id === currentTrack.id) : false;
  const totalSeconds = tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
  const title = localized(playlist.name, playlist.farsi_name);

  return (
    <div className="screen-enter">
      <section className="relative overflow-hidden rounded-lg" style={{ background: gradientFor(playlist.slug) }}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.55) 55%, #121212 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:gap-6 sm:p-7">
          <PublicPlaylistArt
            playlist={playlist}
            rounded="rounded-[4px]"
            className="h-[168px] w-[168px] shrink-0 shadow-[0_16px_40px_rgba(0,0,0,0.6)] sm:h-[196px] sm:w-[196px] lg:h-[232px] lg:w-[232px]"
          />

          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-white">{tr("Featured playlist", "پلی‌لیست منتخب")}</p>
            <h1 className="mt-2 break-words text-[clamp(28px,5vw,60px)] font-black leading-[0.98] tracking-[-0.035em] text-white lg:text-[clamp(36px,4.6vw,74px)]">
              {title}
            </h1>
            {playlist.description ? (
              <p className="mt-3 max-w-[640px] text-[13px] leading-relaxed text-white/80">{playlist.description}</p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white/85">
              <span className="font-bold text-white">{tr("TapSeda", "تپ‌صدا")}</span>
              <span aria-hidden="true">•</span>
              <span>{songCount(count || tracks.length)}</span>
              {totalSeconds > 0 ? (
                <>
                  <span aria-hidden="true">,</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={13} /> {formatLongTime(totalSeconds)}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-4 px-5 pb-5 pt-1 sm:px-7">
          <button
            type="button"
            className="play-fab flex h-14 w-14 items-center justify-center disabled:opacity-40 disabled:hover:scale-100"
            disabled={tracks.length === 0}
            onClick={() => {
              if (activeInPlaylist) toggle();
              else if (tracks.length > 0) play(tracks[0], tracks);
            }}
            aria-label={activeInPlaylist && isPlaying ? tr("Pause playlist", "توقف پلی‌لیست") : tr("Play playlist", "پخش پلی‌لیست")}
          >
            {activeInPlaylist && isPlaying ? (
              <Pause size={22} fill="currentColor" />
            ) : (
              <Play size={22} fill="currentColor" className="translate-x-[1px]" />
            )}
          </button>
          <button
            type="button"
            className="icon-button h-10 w-10 text-white/70 hover:text-white"
            data-active={shuffle}
            onClick={toggleShuffle}
            aria-label={tr("Shuffle", "پخش تصادفی")}
            aria-pressed={shuffle}
          >
            <Shuffle size={20} />
          </button>
          <button
            type="button"
            className="btn h-9 gap-1.5 border-white/25 bg-transparent px-3 text-[12px] text-white hover:border-white/60 hover:bg-white/10"
            disabled={saved || tracks.length === 0}
            onClick={() => {
              data.savePlaylist(title, tracks);
              setSaved(true);
            }}
          >
            <Plus size={14} /> {saved ? tr("Saved", "ذخیره شد") : tr("Save to library", "ذخیره در کتابخانه")}
          </button>
        </div>
      </section>

      <div className="mt-6">
        {mobile ? null : (
          <div className="track-table-head">
            <span className="text-right">#</span>
            <span aria-hidden="true" />
            <span>{tr("Title", "عنوان")}</span>
            <span className="hidden lg:block">{tr("Artist", "هنرمند")}</span>
            <span className="hidden xl:block">{tr("Release", "انتشار")}</span>
            <span className="flex justify-end pr-1">
              <Clock3 size={14} />
            </span>
          </div>
        )}

        <div>
          {tracks.map((track, index) => (
            <TrackRow
              key={`${track.id}-${index}`}
              track={track}
              index={index}
              queue={tracks}
              active={currentTrack?.id === track.id}
              onPlay={() => play(track, tracks)}
              mobile={mobile}
              table={!mobile}
            />
          ))}
        </div>

        {tracks.length < count ? (
          <div className="mt-5 flex justify-center">
            <button type="button" className="btn" disabled={loadingMore} onClick={loadMore}>
              {loadingMore ? <Loader2 size={14} className="animate-spin" /> : null}
              {tr("Show more tracks", "نمایش آهنگ‌های بیشتر")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
