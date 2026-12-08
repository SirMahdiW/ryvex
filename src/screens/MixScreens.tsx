import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Clock3, Disc3, Loader2, Pause, Play, Shuffle } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { buildTasteMixes } from "../lib/taste";
import { getRemixers, getRemixTracks } from "../lib/dataClient";
import { gradientFor } from "../lib/format";
import type { AppData, Remixer, Track } from "../types";
import { formatLongTime } from "../types";
import { localized, num, tr } from "../lib/i18n";

/** Round portrait for a DJ / remixer, with a gradient fallback. */
export function RemixerAvatar({
  remixer,
  className = "",
  size = 30,
}: {
  remixer: Pick<Remixer, "slug" | "name" | "farsi_name" | "cover">;
  className?: string;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  const source = remixer.cover?.medium || remixer.cover?.thumbnail || remixer.cover?.large;
  if (source && !broken) {
    return (
      <div className={`art-frame overflow-hidden rounded-full ${className}`}>
        <img
          src={source}
          alt={localized(remixer.name, remixer.farsi_name)}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      </div>
    );
  }
  return (
    <div
      className={`art-frame flex items-center justify-center rounded-full ${className}`}
      style={{ background: gradientFor(remixer.slug || remixer.name) }}
    >
      <Disc3 className="text-white/70" size={size} strokeWidth={1.5} />
    </div>
  );
}

/** tapseda.com/mix — the DJ / remixer hub. */
export function MixersScreen({ data, mobile = false }: { data?: AppData; mobile?: boolean }) {
  const { navigate } = useNav();
  const { play, currentTrack, isPlaying, toggle } = usePlayer();
  const { history, favorites } = useUser();
  const [items, setItems] = useState<Remixer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const yourMixes = useMemo(
    () =>
      buildTasteMixes(
        { history, favorites, catalogue: data?.hotTracks ?? [] },
        {
          "right-now": { name: tr("Right now", "همین حالا"), blurb: tr("Fresh from what you have been playing.", "تازه از چیزهایی که تازه پخش می‌کنی.") },
          "your-mix": { name: tr("Your mix", "میکس تو"), blurb: tr("Picked from what you already love.", "برگزیده از چیزهایی که دوست داری.") },
          discovery: { name: tr("Discovery", "کشف"), blurb: tr("Tracks you have not heard yet.", "آهنگ‌هایی که هنوز نشنیده‌ای.") },
          favorites: { name: tr("Favorites", "علاقه‌مندی‌ها"), blurb: tr("Everything you marked as a favorite.", "هر آنچه علاقه‌دارم.") },
        },
      ),
    [history, favorites, data],
  );

  const openMix = (tracks: Track[]) => {
    const first = tracks[0];
    if (!first) return;
    if (currentTrack && tracks.some((track) => track.id === currentTrack.id)) toggle();
    else play(first, tracks);
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getRemixers(1)
      .then((body) => {
        if (!alive) return;
        setItems(body.results);
        setCount(body.count);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : tr("Could not fetch the remixers.", "دریافت ریمیکس‌کننده‌ها ناموفق بود."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const loadMore = () => {
    if (loadingMore || items.length >= count) return;
    const next = page + 1;
    setLoadingMore(true);
    getRemixers(next)
      .then((body) => {
        setPage(next);
        setItems((current) => {
          const seen = new Set(current.map((item) => item.id));
          return [...current, ...body.results.filter((item) => !seen.has(item.id))];
        });
      })
      .catch(() => undefined)
      .finally(() => setLoadingMore(false));
  };

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("From TapSeda", "از تپ‌صدا")}
        title={tr("Mixes & remixes", "میکس و ریمیکس")}
        subtitle={tr("TapSeda DJs and remixers; fresh takes on tracks you love.", "دی‌جی‌ها و ریمیکس‌کننده‌های تپ‌صدا؛ نسخه‌های تازه از آهنگ‌هایی که دوست داری.")}
      />

      {yourMixes.length > 0 ? (
        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{tr("Made for you", "ساخته‌شده برای تو")}</p>
            <h2 className="mt-1 text-[20px] font-black tracking-[-0.02em] text-text-primary">{tr("Your mixes", "میکس‌های تو")}</h2>
            <p className="mt-1 text-[12.5px] text-text-secondary">{tr("Personal mixes built from what you played, liked and searched.", "میکس‌هایی که از آهنگ‌هایی که پخش/خوشدید/جستجو کردی ساخته شد.")}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {yourMixes.map((mix) => (
              <button
                key={mix.id}
                type="button"
                className="group flex items-center gap-3 rounded-md border border-border-subtle p-[13px] text-left transition-colors hover:border-border-strong"
                style={{ background: gradientFor(mix.id) }}
                onClick={() => openMix(mix.tracks)}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[9px] bg-accent/15 text-accent">
                  <Disc3 size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-text-primary">{mix.name}</span>
                  <span className="block truncate text-[10.5px] text-text-muted">{mix.blurb}</span>
                  <span className="block truncate text-[10.5px] text-text-muted">{tr(`${num(mix.tracks.length)} tracks`, `${num(mix.tracks.length)} قطعه`)}</span>
                </span>
                <span className="play-fab h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100">
                  {currentTrack && mix.tracks.some((track) => track.id === currentTrack.id) && isPlaying ? (
                    <Pause size={12} fill="currentColor" />
                  ) : (
                    <Play size={12} fill="currentColor" />
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-[13px] text-text-secondary">
          <Loader2 size={16} className="animate-spin" /> {tr("Fetching mixes…", "در حال دریافت میکس‌ها…")}
        </div>
      ) : error ? (
        <EmptyState
          icon={Disc3}
          title={tr("Mixes could not be loaded", "میکس‌ها بارگذاری نشد")}
          body={error}
          action={
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              {tr("Try again", "تلاش دوباره")}
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState icon={Disc3} title={tr("No mixes found", "میکسی پیدا نشد")} body={tr("No remixes are available in this section yet.", "فعلاً ریمیکسی از این بخش در دسترس نیست.")} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
            {items.map((remixer) => (
              <button
                key={remixer.id}
                type="button"
                className="group flex min-w-0 flex-col items-center gap-3 rounded-md bg-ink-2 p-3 text-center transition-colors duration-200 hover:bg-ink-4"
                onClick={() => navigate("mixer", remixer.slug)}
              >
                <RemixerAvatar
                  remixer={remixer}
                  size={mobile ? 26 : 34}
                  className="aspect-square w-full shadow-[0_8px_24px_rgba(0,0,0,.5)]"
                />
                <span className="w-full min-w-0">
                  <span className="flex items-center justify-center gap-1 truncate text-[13px] font-bold text-text-primary">
                    <span className="truncate">{localized(remixer.name, remixer.farsi_name)}</span>
                    {remixer.is_verified ? <BadgeCheck size={13} className="shrink-0 text-accent" /> : null}
                  </span>
                  <span className="mt-1 block truncate text-[11.5px] text-text-secondary">
                    {tr(`${num(remixer.track_count)} tracks`, `${num(remixer.track_count)} آهنگ`)}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {items.length < count ? (
            <div className="flex justify-center">
              <button type="button" className="btn" disabled={loadingMore} onClick={loadMore}>
                {loadingMore ? <Loader2 size={14} className="animate-spin" /> : null}
                {tr("Show more", "نمایش بیشتر")}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/** All playable tracks by one remixer. */
export function MixerScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const { navigate } = useNav();
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const slug = data.route.param ?? "";
  const [remixer, setRemixer] = useState<Remixer | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setTracks([]);
    setRemixer(null);
    void (async () => {
      try {
        // The remixer metadata is not exposed by slug, so resolve it from the list.
        const body = await getRemixers(1, undefined, 100);
        if (!alive) return;
        const match = body.results.find((item) => item.slug === slug) ?? null;
        setRemixer(match);
        const name = match?.name || slug;
        const result = await getRemixTracks(name);
        if (!alive) return;
        setTracks(result.results);
        setError(null);
      } catch (cause) {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : tr("Could not open this mix.", "این میکس باز نشد."));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-[13px] text-text-secondary">
        <Loader2 size={16} className="animate-spin" /> {tr("Opening mix…", "در حال باز کردن میکس…")}
      </div>
    );
  }

  const title = localized(remixer?.name, remixer?.farsi_name) || slug;
  const activeInMix = currentTrack ? tracks.some((track) => track.id === currentTrack.id) : false;
  const totalSeconds = tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);

  return (
    <div className="screen-enter">
      <section className="relative overflow-hidden rounded-lg" style={{ background: gradientFor(slug) }}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.58) 55%, #121212 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:gap-6 sm:p-7">
          {remixer ? (
            <RemixerAvatar
              remixer={remixer}
              size={64}
              className="h-[160px] w-[160px] shrink-0 shadow-[0_16px_40px_rgba(0,0,0,0.6)] sm:h-[188px] sm:w-[188px] lg:h-[216px] lg:w-[216px]"
            />
          ) : (
            <div
              className="flex h-[160px] w-[160px] shrink-0 items-center justify-center rounded-full sm:h-[188px] sm:w-[188px]"
              style={{ background: gradientFor(slug) }}
            >
              <Disc3 size={56} className="text-white/70" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-white">{tr("Remixer", "ریمیکس‌کننده")}</p>
            <h1 className="mt-2 flex flex-wrap items-center gap-2 break-words text-[clamp(28px,5vw,60px)] font-black leading-[0.98] tracking-[-0.035em] text-white">
              <span className="break-words">{title}</span>
              {remixer?.is_verified ? <BadgeCheck size={22} className="text-accent" /> : null}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white/85">
              <span>{tr(`${num(tracks.length)} tracks`, `${num(tracks.length)} آهنگ`)}</span>
              {totalSeconds > 0 ? (
                <>
                  <span aria-hidden="true">•</span>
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
              if (activeInMix) toggle();
              else if (tracks.length > 0) play(tracks[0], tracks);
            }}
            aria-label={activeInMix && isPlaying ? tr("Pause mix", "توقف میکس") : tr("Play mix", "پخش میکس")}
          >
            {activeInMix && isPlaying ? (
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
            className="btn h-9 border-white/25 bg-transparent px-3 text-[12px] text-white hover:border-white/60 hover:bg-white/10"
            onClick={() => navigate("mixes")}
          >
            {tr("All mixes", "همه‌ی میکس‌ها")}
          </button>
        </div>
      </section>

      {error ? (
        <div className="mt-8">
          <EmptyState icon={Disc3} title={tr("Mix could not be opened", "میکس باز نشد")} body={error} />
        </div>
      ) : tracks.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Disc3}
            title={tr("No tracks found for this mix", "ترکی برای این میکس پیدا نشد")}
            body={tr("This remixer has no tracks in the public catalogue yet.", "این ریمیکس‌کننده هنوز آهنگی در کاتالوگ عمومی ندارد.")}
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate("mixes")}>
                {tr("Back to mixes", "بازگشت به میکس‌ها")}
              </button>
            }
          />
        </div>
      ) : (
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
        </div>
      )}
    </div>
  );
}
