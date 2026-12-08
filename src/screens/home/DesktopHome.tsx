import { ArrowRight, Disc3, ListMusic, Pause, Play, TrendingUp } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import TrackCard from "../../components/TrackCard";
import TrackRow from "../../components/TrackRow";
import SuggestedShelf from "../../components/SuggestedShelf";
import { Cover, SectionHeading } from "../../components/ui";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import { artistImage, trackTitle } from "../../types";
import { useHomeData } from "./useHomeData";
import { localized, num, tr } from "../../lib/i18n";

/**
 * Windows desktop Home.
 *
 * Spotify-shaped: a greeting with a six-tile shortcut grid, then dense shelves
 * of artwork cards. The persistent rail on the right owns "now playing", so this
 * column never duplicates it.
 */
export default function DesktopHome({ data }: { data: AppData }) {
  const { navigate } = useNav();
  const { favorites, downloads } = useUser();
  const {
    featured,
    isPlaying,
    currentTrack,
    trending,
    recent,
    historyTracks,
    playFeatured,
    playTrack,
  } = useHomeData(data);

  const quickTracks = [featured, ...data.hotTracks]
    .filter((track): track is NonNullable<typeof featured> => Boolean(track))
    .slice(0, 6);

  return (
    <div className="screen-enter space-y-11">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[30px] font-extrabold leading-none tracking-[-0.03em]">{tr("Hi", "سلام")}</h1>
          <button
            type="button"
            className="text-[12px] font-bold text-text-secondary transition-colors hover:text-text-primary"
            onClick={() => navigate("browse")}
          >
            {tr("Explore everything", "کاوش در همه")}
          </button>
        </div>

        {quickTracks.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {quickTracks.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              const playingNow = isCurrent && isPlaying;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => (track.id === featured?.id ? playFeatured() : playTrack(track, quickTracks))}
                  className="group relative flex items-center gap-4 overflow-hidden rounded-[4px] bg-white/[0.07] pr-3 text-left transition-colors duration-150 hover:bg-white/[0.14]"
                >
                  <Cover
                    track={track}
                    size="medium"
                    className="h-[76px] w-[76px] shrink-0"
                    rounded="rounded-none"
                    alt={tr(`${trackTitle(track)} artwork`, `کاور ${trackTitle(track)}`)}
                  />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-text-primary">
                    {trackTitle(track)}
                  </span>
                  <span
                    className={`play-fab flex h-10 w-10 shrink-0 items-center justify-center shadow-lg transition-all duration-150 ${
                      isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    }`}
                    aria-hidden="true"
                  >
                    {playingNow ? (
                      <Pause size={16} fill="currentColor" />
                    ) : (
                      <Play size={16} fill="currentColor" className="translate-x-[1px]" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-5 text-[13px] text-text-secondary">{tr("Loading the catalogue…", "در حال بارگذاری کاتالوگ…")}</p>
        )}

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-t border-border-subtle pt-4">
          {[
            { label: tr("Hot track", "آهنگ داغ"), value: num(data.hotTracks.length) },
            { label: tr("Genre", "ژانر"), value: num(data.categories.length) },
            { label: tr("Favorites", "موردعلاقه"), value: num(favorites.length) },
            { label: tr("Offline", "آفلاین"), value: num(downloads.filter((item) => item.status === "done").length) },
          ].map((stat) => (
            <div key={stat.label}>
              <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-text-muted">{stat.label}</dt>
              <dd className="mt-1 font-mono text-[14px] tabular-nums text-text-primary">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          className="group flex items-center gap-4 rounded-lg bg-ink-2 p-4 text-right transition-colors hover:bg-ink-4"
          onClick={() => navigate("publicPlaylists")}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-accent text-black">
            <ListMusic size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold">{tr("Featured playlists", "پلی‌لیست‌های منتخب")}</span>
            <span className="mt-0.5 block truncate text-[12px] text-text-secondary">{tr("Curated TapSeda collections", "مجموعه‌های دست‌چین‌شده‌ی تپ‌صدا")}</span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-text-muted transition-transform group-hover:-translate-x-0.5" />
        </button>
        <button
          type="button"
          className="group flex items-center gap-4 rounded-lg bg-ink-2 p-4 text-right transition-colors hover:bg-ink-4"
          onClick={() => navigate("mixes")}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
            <Disc3 size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold">{tr("Mixes & remixes", "میکس و ریمیکس")}</span>
            <span className="mt-0.5 block truncate text-[12px] text-text-secondary">{tr("DJs and fresh versions", "دی‌جی‌ها و نسخه‌های تازه")}</span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-text-muted transition-transform group-hover:-translate-x-0.5" />
        </button>
      </section>

      {recent.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("history")}>
                {tr("History", "تاریخچه")} <ArrowRight size={13} />
              </button>
            }
          >
            {tr("Keep listening", "ادامه‌ی گوش دادن")}
          </SectionHeading>
          <div className="grid gap-x-6 gap-y-0.5 lg:grid-cols-2">
            {recent.slice(0, 6).map((entry, index) => (
              <TrackRow
                key={`${entry.track.id}-${entry.at}`}
                track={entry.track}
                index={index}
                queue={historyTracks}
                active={currentTrack?.id === entry.track.id}
                onPlay={() => playTrack(entry.track, historyTracks)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <SuggestedShelf seed={currentTrack ?? featured} title={tr("Suggested for you", "پیشنهاد برای تو")} />

      <section>
        <SectionHeading
          hint={tr("Ranked by plays across the catalogue", "بر اساس تعداد پخش در کل کاتالوگ")}
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("browse")}>
              {tr("See all", "دیدن همه")} <ArrowRight size={13} />
            </button>
          }
        >
          {tr("Trending today", "پرطرفدارهای امروز")}
        </SectionHeading>
        <div className="grid grid-cols-3 gap-x-4 gap-y-7 xl:grid-cols-5">
          {data.hotTracks.slice(0, 10).map((track) => (
            <TrackCard
              key={track.id}
              track={track}
              active={currentTrack?.id === track.id}
              playing={isPlaying}
              onPlay={() => playTrack(track, data.hotTracks)}
            />
          ))}
          {data.hotTracks.length === 0 && data.loading
            ? Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <div className="skeleton aspect-square w-full rounded-[14px]" />
                  <div className="skeleton h-3 w-3/4" />
                  <div className="skeleton h-2.5 w-1/2" />
                </div>
              ))
            : null}
        </div>
      </section>

      <section>
        <SectionHeading
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("categories")}>
              {tr("All genres", "همه‌ی ژانرها")} <ArrowRight size={13} />
            </button>
          }
        >
          {tr("Genres", "ژانرها")}
        </SectionHeading>
        <div className="grid grid-cols-3 gap-2.5 xl:grid-cols-4">
          {data.categories.slice(0, 8).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="group flex items-center gap-3 rounded-[12px] border border-border-subtle bg-ink-2 p-2.5 text-right transition-colors duration-150 hover:border-border-strong hover:bg-ink-3"
              onClick={() => navigate("category", category.slug)}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] text-[13px] font-semibold text-white"
                style={{ background: gradientFor(category.slug) }}
              >
                {initials(category.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-text-primary">{localized(category.name, category.farsi_name)}</span>
                <span className="block truncate text-[10.5px] text-text-muted">
                  {tr(`${num(category.artist_count)} artists`, `${num(category.artist_count)} هنرمند`)}
                </span>
              </span>
              <ArrowRight size={14} className="shrink-0 rotate-180 text-text-muted transition-transform duration-150 group-hover:-translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <span className="inline-flex items-center gap-1.5 text-[11px] text-text-muted">
                <TrendingUp size={12} /> {tr("Rising this month", "صعودی این ماه")}
              </span>
            }
          >
            {tr("Artists you should know", "هنرمندهایی که باید بشناسی")}
          </SectionHeading>
          <div className="grid grid-cols-6 gap-3">
            {trending.slice(0, 6).map((artist) => {
              const image = artistImage(artist, "medium");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="group flex flex-col items-center gap-2.5 rounded-[12px] px-2 py-3 text-center transition-colors duration-150 hover:bg-white/[0.04]"
                  onClick={() => navigate("artist", artist.slug)}
                >
                  <span className="relative h-[84px] w-[84px] overflow-hidden rounded-full ring-1 ring-white/10">
                    {image ? (
                      <img src={image} alt={localized(artist.name, artist.farsi_name)} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span
                        className="flex h-full w-full items-center justify-center text-[18px] font-semibold text-white/90"
                        style={{ background: gradientFor(artist.slug) }}
                      >
                        {initials(artist.name)}
                      </span>
                    )}
                  </span>
                  <span className="w-full">
                    <span className="block truncate text-[12px] font-medium text-text-primary">
                      {localized(artist.name, artist.farsi_name)}
                    </span>
                    <span className="block truncate text-[10px] text-text-muted">
                      {artist.is_verified ? tr("Verified artist", "هنرمند تأییدشده") : tr("Artist", "هنرمند")}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
