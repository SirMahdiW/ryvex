import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  Disc3,
  Loader2,
  Play,
  Search as SearchIcon,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  UserCheck,
} from "lucide-react";
import TrackCard from "../components/TrackCard";
import TrackRow from "../components/TrackRow";
import { Cover, EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { getArtistTracks, getCategoryArtists, getTrack, DataError } from "../lib/dataClient";
import { gradientFor, initials } from "../lib/format";
import type { AppData, Artist, Track } from "../types";
import { albumTitle, artistImage, artistName, formatLongTime, trackTitle } from "../types";
import { localized, alternateName, num, tr } from "../lib/i18n";

function orders() {
  return [
  { value: "-play_count", label: tr("Most played", "پرشنیده‌ترین") },
  { value: "-release_date", label: tr("Newest", "جدیدترین") },
  { value: "-like_count", label: tr("Most popular", "محبوب‌ترین") },
  { value: "title", label: tr("Title (A–Z)", "عنوان (الف تا ی)") },
  ];
}

export function BrowseScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const { play, currentTrack } = usePlayer();
  const { navigate } = useNav();
  const [term, setTerm] = useState("");
  const visible = term
    ? data.browseTracks.filter((track) =>
        `${track.title} ${track.farsi_title ?? ""} ${artistName(track)} ${track.artist.farsi_name ?? ""}`.toLowerCase().includes(term.toLowerCase()),
      )
    : data.browseTracks;

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow={tr("Browse", "کاوش")}
        title={tr("Browse the catalogue", "مرور کاتالوگ")}
        subtitle={tr(`${num(data.browseCount)} tracks in the live TapSeda catalogue. Sort, filter by genre and keep exploring.`, `${num(data.browseCount)} قطعه در کاتالوگ زندهٔ TapSeda. مرتب کن، بر اساس سبک فیلتر کن و کاوش را ادامه بده.`)}
        actions={
          <label className="relative">
            <span className="sr-only">{tr("Sort catalogue", "مرتب‌سازی کاتالوگ")}</span>
            <select
              className="search-pill h-9 appearance-none py-0 pl-3 pr-9 text-[12px]"
              value={data.browseOrder}
              onChange={(event) => data.setBrowseOrder(event.target.value)}
            >
              {orders().map((order) => (
                <option key={order.value} value={order.value} className="bg-bg-elevated">
                  {order.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted" size={13} />
          </label>
        }
      />

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={15} />
        <input
          className="search-pill w-full pl-10 text-[12.5px]"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={tr("Filter uploaded tracks", "فیلتر قطعه‌های بارگذاری‌شده")}
          aria-label={tr("Filter uploaded tracks", "فیلتر قطعه‌های بارگذاری‌شده")}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="chip" data-active={data.browseFilter.kind === "all"} onClick={() => data.openBrowse()}>
          {tr("All tracks", "همهٔ قطعه‌ها")}
        </button>
        {data.categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            className="chip"
            data-active={data.browseFilter.kind === "category" && data.browseFilter.slug === category.slug}
            onClick={() => navigate("category", category.slug)}
          >
            {localized(category.name, category.farsi_name)}
          </button>
        ))}
      </div>

      {visible.length > 0 ? (
        <div className="border-t border-border-subtle">
          {visible.map((track, index) => (
            <div key={`${track.id}-${index}`} className="border-b border-border-subtle">
              <TrackRow
                track={track}
                index={index}
                queue={visible}
                active={currentTrack?.id === track.id}
                onPlay={() => play(track, visible)}
                mobile={mobile}
              />
            </div>
          ))}
        </div>
      ) : data.loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="skeleton h-[56px] w-full" />
          ))}
        </div>
      ) : data.error ? (
        <EmptyState
          icon={Disc3}
          title={tr("The catalogue did not load", "کاتالوگ بارگذاری نشد")}
          body={data.error}
          action={
            <button type="button" className="btn btn-primary" onClick={data.refresh}>
              {tr("Try again", "تلاش دوباره")}
            </button>
          }
        />
      ) : (
        <EmptyState icon={Disc3} title={tr("Nothing on this page", "چیزی در این صفحه نیست")} body={tr("Try another genre, clear the filter or load more results.", "سبک دیگری را امتحان کن، فیلتر را پاک کن یا نتایج بیشتری بارگذاری کن.")} />
      )}

      {data.browseFilter.kind !== "category" && data.browseTracks.length < data.browseCount ? (
        <button type="button" className="btn" onClick={data.loadMoreBrowse} disabled={data.loading}>
          {data.loading ? <Loader2 size={14} className="animate-spin" /> : null} {tr("Load more", "بارگذاری بیشتر")}
        </button>
      ) : null}

      {!mobile && data.trends.length > 0 ? (
        <section className="pt-2">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">{tr("Trending artists", "هنرمندان پرطرفدار")}</h2>
            <span className="text-[11px] text-text-muted">{tr("Rising this month", "در حال اوج گرفتن این ماه")}</span>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-1">
            {data.trends.slice(0, 8).map((artist) => {
              const image = artistImage(artist, "thumbnail");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="w-[76px] shrink-0 text-center"
                  onClick={() => navigate("artist", artist.slug)}
                >
                  <span className="block h-[76px] w-[76px] overflow-hidden rounded-full ring-1 ring-white/10">
                    {image ? (
                      <img src={image} alt={localized(artist.name, artist.farsi_name)} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span
                        className="flex h-full w-full items-center justify-center text-[15px] font-semibold text-white"
                        style={{ background: gradientFor(artist.slug) }}
                      >
                        {initials(artist.name)}
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block truncate text-[11px] text-text-secondary">{localized(artist.name, artist.farsi_name)}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function CategoriesScreen({ data }: { data: AppData; mobile?: boolean }) {
  const { navigate } = useNav();
  const [term, setTerm] = useState("");
  const shown = data.categories.filter((category) =>
    `${localized(category.name, category.farsi_name)} ${category.farsi_name ?? ""}`.toLowerCase().includes(term.toLowerCase()),
  );

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("Genres and moods", "سبک‌ها و حال‌وهوا")}
        title={tr("Categories", "دسته‌بندی‌ها")}
        subtitle={tr("Every genre TapSeda publishes, with the artists in each one.", "همهٔ سبک‌هایی که TapSeda منتشر می‌کند، همراه با هنرمندان هر کدام.")}
        actions={
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={14} />
            <input
              className="search-pill h-10 w-full pl-10 text-[12px] sm:w-64"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={tr("Filter genres", "فیلتر سبک‌ها")}
              aria-label={tr("Filter genres", "فیلتر سبک‌ها")}
            />
          </div>
        }
      />
      {shown.length === 0 ? (
        <EmptyState icon={Disc3} title={tr("No matching genre", "سبکی یافت نشد")} body={tr("Clear the filter to see all categories.", "فیلتر را پاک کن تا همهٔ دسته‌بندی‌ها را ببینی.")} />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((category) => (
            <button
              key={category.slug}
              type="button"
              className="group relative aspect-[1.25/1] overflow-hidden rounded-2xl border border-white/10 p-5 text-left"
              style={{ background: gradientFor(category.slug) }}
              onClick={() => navigate("category", category.slug)}
            >
              <span className="absolute inset-0 bg-black/20 transition-colors group-hover:bg-black/5" />
              <span className="relative z-10 flex h-full flex-col justify-between">
                <Sparkles size={18} className="text-white/70" />
                <span>
                  <span className="block truncate text-[16px] font-semibold text-white">{localized(category.name, category.farsi_name)}</span>
                  {alternateName(category.name, category.farsi_name) ? (
                    <span className="block truncate text-[11px] text-white/70">{alternateName(category.name, category.farsi_name)}</span>
                  ) : null}
                  <span className="mt-1 block text-[10.5px] text-white/60">{tr(`${num(category.artist_count)} artists`, `${num(category.artist_count)} هنرمند`)}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CategoryScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const slug = data.route.param ?? "";
  const category = data.categories.find((item) => item.slug === slug);
  const { navigate } = useNav();
  const [artists, setArtists] = useState<Artist[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getCategoryArtists(slug, 1)
      .then((body) => {
        if (!alive) return;
        setArtists(body.results);
        setCount(body.count);
        setPage(1);
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof DataError ? cause.message : tr("Could not load this genre.", "این سبک بارگذاری نشد."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  const loadMore = () => {
    setLoading(true);
    getCategoryArtists(slug, page + 1)
      .then((body) => {
        setArtists((current) => [...current, ...body.results]);
        setPage((current) => current + 1);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : tr("Could not load more artists.", "هنرمندان بیشتری بارگذاری نشد.")))
      .finally(() => setLoading(false));
  };

  return (
    <div className="screen-enter space-y-6">
      <button type="button" className="btn" onClick={() => navigate("categories")}>
        <ArrowLeft size={14} /> {tr("Categories", "دسته‌بندی‌ها")}
      </button>
      <div className="hero">
        <div className="relative z-10 flex flex-col justify-between gap-6 p-7 sm:flex-row sm:items-end sm:p-9">
          <div>
            <p className="eyebrow mb-2">{tr("Genre", "سبک")}</p>
            <h1 className="text-[36px] font-semibold leading-none tracking-[-0.04em]">{category?.name ?? slug}</h1>
            <p className="mt-2 max-w-[520px] text-[12.5px] text-white/70">
              {category?.description || tr("Artists published by TapSeda in this genre.", "هنرمندانی که TapSeda در این سبک منتشر کرده است.")}
            </p>
            <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-white/45">{tr(`${num(count ?? category?.artist_count ?? 0)} artists`, `${num(count ?? category?.artist_count ?? 0)} هنرمند`)}</p>
          </div>
          <button type="button" className="btn btn-primary btn-lg self-start" onClick={() => navigate("browse")}>
            <Play size={15} fill="currentColor" /> {tr("Browse catalogue", "مرور کاتالوگ")}
          </button>
        </div>
      </div>

      {error ? <p role="alert" className="text-[12.5px] text-danger">{error}</p> : null}

      {artists.length === 0 && loading ? (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <div className="skeleton aspect-square rounded-full" />
              <div className="skeleton h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : artists.length === 0 ? (
        <EmptyState icon={Disc3} title={tr("No artists in this genre", "هیچ هنرمندی در این سبک نیست")} body={tr("The genre exists but has no published artists right now.", "این سبک وجود دارد اما در حال حاضر هنرمند منتشرشده‌ای ندارد.")} />
      ) : (
        <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {artists.map((artist) => (
            <button
              key={artist.slug}
              type="button"
              className="group flex flex-col items-center gap-2.5 text-center"
              onClick={() => navigate("artist", artist.slug)}
            >
              <span
                className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-full text-[22px] font-semibold text-white shadow-lg ring-1 ring-white/10"
                style={{ background: gradientFor(artist.slug) }}
              >
                {artistImage(artist, "medium") ? (
                  <img src={artistImage(artist, "medium") ?? ""} alt={localized(artist.name, artist.farsi_name)} className="h-full w-full object-cover" />
                ) : (
                  initials(artist.name)
                )}
              </span>
              <span className="max-w-full truncate text-[12px] font-medium">{localized(artist.name, artist.farsi_name)}</span>
            </button>
          ))}
        </div>
      )}

      {artists.length < count ? (
        <button type="button" className="btn" onClick={loadMore} disabled={loading}>
          {loading ? <Loader2 size={14} className="animate-spin" /> : null} {tr("Load more", "بارگذاری بیشتر")}
        </button>
      ) : null}
      {mobile ? <p className="text-[11px] text-text-muted">{tr(`${artists.length} artists loaded`, `${artists.length} هنرمند بارگذاری شد`)}</p> : null}
    </div>
  );
}

export function ArtistScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const slug = data.route.param ?? "";
  const { navigate } = useNav();
  const { play, currentTrack, isPlaying, toggle } = usePlayer();
  const { isFollowing, toggleFollow } = useUser();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setTracks([]);
    getArtistTracks(slug, 1)
      .then((body) => {
        if (!alive) return;
        setTracks(body.results);
        setCount(body.count);
        setPage(1);
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof DataError ? cause.message : tr("Could not load this artist.", "این هنرمند بارگذاری نشد."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  const artist = tracks[0]?.artist ?? data.trends.find((item) => item.slug === slug) ?? data.browseArtists.find((item) => item.slug === slug);
  const image = artist ? artistImage(artist, "large") : null;
  const albums = useMemo(() => {
    const groups = new Map<string, Track>();
    tracks.forEach((track) => {
      const key = albumTitle(track);
      if (!groups.has(key) || (groups.get(key)?.play_count ?? 0) < track.play_count) groups.set(key, track);
    });
    return Array.from(groups.entries()).slice(0, 5);
  }, [tracks]);
  const totalPlays = tracks.reduce((sum, track) => sum + track.play_count, 0);
  const followed = isFollowing(slug);

  return (
    <div className="screen-enter space-y-7">
      <button type="button" className="btn" onClick={() => navigate("browse")}>
        <ArrowLeft size={14} /> {tr("Back", "بازگشت")}
      </button>

      <div className="glass-panel relative overflow-hidden">
        {image ? (
          <div className="absolute inset-0 opacity-30">
            <img src={image} alt="" className="h-full w-full object-cover blur-2xl" />
            <div className="absolute inset-0 bg-gradient-to-t from-bg-base via-bg-base/70 to-transparent" />
          </div>
        ) : (
          <div className="absolute inset-0" style={{ background: gradientFor(slug) }} />
        )}
        <div className="relative z-10 flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
          <span className="h-[144px] w-[144px] shrink-0 overflow-hidden rounded-full border border-white/15 shadow-2xl">
            {image ? (
              <img src={image} alt={localized(artist?.name, artist?.farsi_name) || slug} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-black/30 text-[36px] font-semibold text-white">
                {initials(artist?.name ?? slug)}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow mb-2">{tr("Artist", "هنرمند")}</p>
            <h1 className="flex flex-wrap items-center gap-2 text-[34px] font-semibold leading-tight tracking-[-0.04em] sm:text-[42px]">
              {localized(artist?.name, artist?.farsi_name) || slug}
              {artist?.is_verified ? <BadgeCheck size={22} className="text-accent-hover" aria-label={tr("Verified artist", "هنرمند تأییدشده")} /> : null}
            </h1>
            {alternateName(artist?.name, artist?.farsi_name) ? (
              <p className="text-[13px] text-text-secondary">{alternateName(artist?.name, artist?.farsi_name)}</p>
            ) : null}
            <p className="mt-2 text-[12px] text-text-secondary">
              {tr(`${num(count || tracks.length)} tracks · ${num(totalPlays)} plays · ${num(albums.length)} releases`, `${num(count || tracks.length)} قطعه · ${num(totalPlays)} پخش · ${num(albums.length)} اثر`)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={tracks.length === 0}
                onClick={() => (currentTrack && tracks.some((track) => track.id === currentTrack.id) ? toggle() : play(tracks[0], tracks))}
              >
                <Play size={15} fill="currentColor" /> {currentTrack && tracks.some((track) => track.id === currentTrack.id) && isPlaying ? tr("Playing", "در حال پخش") : tr("Play top track", "پخش برترین قطعه")}
              </button>
              <button type="button" className={`btn ${followed ? "border-accent/50 text-accent-hover" : ""}`} onClick={() => toggleFollow(slug)}>
                {followed ? <UserCheck size={14} /> : <UserPlus size={14} />} {followed ? tr("Following", "دنبال می‌کنی") : tr("Follow", "دنبال کردن")}
              </button>
            </div>
          </div>
        </div>
      </div>

      {error ? <p role="alert" className="text-[12.5px] text-danger">{error}</p> : null}

      {loading && tracks.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton h-[58px]" />
          ))}
        </div>
      ) : tracks.length === 0 && !error ? (
        <EmptyState icon={Disc3} title={tr("No tracks for this artist", "قطعه‌ای برای این هنرمند نیست")} body={tr("TapSeda has no playable tracks listed for this artist yet.", "TapSeda هنوز قطعهٔ قابل‌پخشی برای این هنرمند ثبت نکرده است.")} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <div>
            <div className="mb-3 flex items-end justify-between">
              <h2 className="text-[18px] font-semibold">{tr("Popular tracks", "قطعه‌های محبوب")}</h2>
              <span className="text-[11px] text-text-muted">{tr("Page", "صفحهٔ")} {page}</span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
              {tracks.map((track, index) => (
                <TrackRow
                  key={`${track.id}-${index}`}
                  track={track}
                  index={index}
                  queue={tracks}
                  active={currentTrack?.id === track.id}
                  onPlay={() => play(track, tracks)}
                  mobile={mobile}
                />
              ))}
            </div>
            {tracks.length < count ? (
              <button
                type="button"
                className="btn mt-4"
                onClick={() => {
                  setLoading(true);
                  getArtistTracks(slug, page + 1)
                    .then((body) => {
                      setTracks((current) => [...current, ...body.results]);
                      setPage((current) => current + 1);
                    })
                    .catch((cause) => setError(cause instanceof Error ? cause.message : tr("Could not load more.", "بارگذاری بیشتر ممکن نشد.")))
                    .finally(() => setLoading(false));
                }}
                disabled={loading}
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : null} {tr("Load more", "بارگذاری بیشتر")}
              </button>
            ) : null}
          </div>

          <aside className="space-y-4">
            {albums.length > 0 ? (
              <div className="glass-panel p-5">
                <p className="eyebrow mb-3">{tr("Releases", "آثار")}</p>
                <div className="space-y-2">
                  {albums.map(([title, track]) => (
                    <button
                      key={title}
                      type="button"
                      className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-white/[0.05]"
                      onClick={() => navigate("album", track.slug)}
                    >
                      <Cover track={track} size="thumbnail" className="h-11 w-11 shrink-0" rounded="rounded-lg" />
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-medium">{title}</span>
                        <span className="block text-[10.5px] text-text-muted">{tr(`${num(track.play_count)} plays`, `${num(track.play_count)} پخش`)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="glass-panel p-5">
              <p className="eyebrow mb-2">{tr("About", "درباره")}</p>
              <p className="text-[12px] leading-relaxed text-text-secondary">
                {tr(`${localized(artist?.name, artist?.farsi_name) || slug} publishes on TapSeda. Play counts and releases below come from the public JSON catalogue, not a separate biography API.`, `${localized(artist?.name, artist?.farsi_name) || slug} در TapSeda منتشر می‌کند. آمار پخش و آثار زیر از کاتالوگ عمومی JSON می‌آید، نه از یک API جداگانهٔ زندگی‌نامه.`)}
              </p>
              <p className="mt-3 text-[11px] text-text-muted">{tr("Verified:", "تأییدشده:")} {artist?.is_verified ? tr("Yes", "بله") : tr("No", "خیر")}</p>
            </div>

            {data.trends.filter((item) => item.slug !== slug).length > 0 ? (
              <div className="glass-panel p-5">
                <p className="eyebrow mb-3">{tr("More artists", "هنرمندان بیشتر")}</p>
                <div className="flex flex-wrap gap-2">
                  {data.trends
                    .filter((item) => item.slug !== slug)
                    .slice(0, 6)
                    .map((item) => (
                      <button key={item.slug} type="button" className="chip" onClick={() => navigate("artist", item.slug)}>
                        {localized(item.name, item.farsi_name)}
                      </button>
                    ))}
                </div>
              </div>
            ) : null}
            <div className="glass-soft p-4 text-[11px] text-text-muted">
              {tr("Listening time for this artist:", "زمان شنیدن این هنرمند:")} {formatLongTime(tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0))}
            </div>
          </aside>
        </div>
      )}

      {!mobile && albums.length > 0 ? (
        <section>
          <h2 className="mb-3 text-[17px] font-semibold">{tr("Appears on", "حضور در آثار دیگران")}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {tracks.slice(0, 8).map((track) => (
              <TrackCard key={track.id} track={track} active={currentTrack?.id === track.id} playing={isPlaying} onPlay={() => play(track, tracks)} compact />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function AlbumScreen({ mobile = false }: { mobile?: boolean }) {
  const { route, navigate } = useNav();
  const { play, currentTrack } = usePlayer();
  const slug = route.param ?? "";
  const [track, setTrack] = useState<Track | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setTrack(null);
    getTrack(slug)
      .then(async (detail) => {
        if (!alive) return;
        setTrack(detail);
        const body = await getArtistTracks(detail.artist.slug, 1);
        if (!alive) return;
        const key = albumTitle(detail);
        const sameRelease = body.results.filter((item) => albumTitle(item) === key);
        setTracks(sameRelease.length > 0 ? sameRelease : [detail]);
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof DataError ? cause.message : tr("Could not load this release.", "این اثر بارگذاری نشد."));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="screen-enter space-y-4">
        <div className="skeleton h-[260px] w-full rounded-3xl" />
        <div className="skeleton h-[58px] w-full" />
      </div>
    );
  }

  if (error || !track) {
    return (
      <div className="screen-enter space-y-5">
        <button type="button" className="btn" onClick={() => navigate("browse")}>
          <ArrowLeft size={14} /> {tr("Browse", "مرور")}
        </button>
        <EmptyState icon={Disc3} title={tr("Release not available", "اثر در دسترس نیست")} body={error ?? tr("This track could not be loaded from TapSeda.", "این قطعه از TapSeda بارگذاری نشد.")} />
      </div>
    );
  }

  const total = tracks.reduce((sum, item) => sum + (item.duration_seconds ?? 0), 0);

  return (
    <div className="screen-enter space-y-7">
      <button type="button" className="btn" onClick={() => navigate("artist", track.artist.slug)}>
        <ArrowLeft size={14} /> {artistName(track)}
      </button>

      <div className="glass-panel flex flex-col gap-6 p-6 sm:flex-row sm:items-end">
        <Cover track={track} size="large" className="h-[176px] w-[176px] shrink-0" rounded="rounded-2xl" />
        <div className="min-w-0">
          <p className="eyebrow mb-2">{tr("Release", "اثر")} · {albumTitle(track)}</p>
          <h1 className="truncate text-[30px] font-semibold tracking-[-0.04em] sm:text-[38px]">{trackTitle(track)}</h1>
          <button
            type="button"
            className="mt-1 text-[13px] text-text-secondary hover:text-accent-hover hover:underline"
            onClick={() => navigate("artist", track.artist.slug)}
          >
            {artistName(track)}
          </button>
          <p className="mt-2 text-[11.5px] text-text-muted">
            {tr(`${num(tracks.length)} tracks · ${formatLongTime(total)} · ${num(track.play_count)} plays`, `${num(tracks.length)} قطعه · ${formatLongTime(total)} · ${num(track.play_count)} پخش`)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => play(tracks[0], tracks)}>
              <Play size={15} fill="currentColor" /> {tr("Play release", "پخش اثر")}
            </button>
            <button type="button" className="btn" onClick={() => navigate("queue")}>
              <SlidersHorizontal size={14} /> {tr("Queue", "صف پخش")}
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
        {tracks.map((item, index) => (
          <TrackRow
            key={item.id}
            track={item}
            index={index}
            queue={tracks}
            active={currentTrack?.id === item.id}
            onPlay={() => play(item, tracks)}
            mobile={mobile}
          />
        ))}
      </div>
    </div>
  );
}
