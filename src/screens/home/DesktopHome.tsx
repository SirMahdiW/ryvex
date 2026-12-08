import { ArrowRight, AudioLines, Disc3, ListMusic, Pause, Play, Sparkles, TrendingUp } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import TrackRow from "../../components/TrackRow";
import SuggestedShelf from "../../components/SuggestedShelf";
import { Cover, SectionHeading } from "../../components/ui";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import { artistImage, formatTime, trackTitle } from "../../types";
import { useHomeData } from "./useHomeData";
import { localized, num, tr } from "../../lib/i18n";

/**
 * Windows desktop Home.
 *
 * A PC dashboard rather than a vertical feed: one editorial hero, a row of
 * jump-back-in tiles, a dense chart table and wide shelves. The now-playing
 * dock owns the artwork and transport, so this canvas stays about discovery.
 */
export default function DesktopHome({ data }: { data: AppData }) {
  const { navigate } = useNav();
  const { favorites, downloads } = useUser();
  const {
    featured,
    featuredActive,
    isPlaying,
    currentTrack,
    trending,
    recent,
    historyTracks,
    madeForYou,
    playFeatured,
    playTrack,
  } = useHomeData(data);

  const quickTracks = [featured, ...data.hotTracks]
    .filter((track): track is NonNullable<typeof featured> => Boolean(track))
    .slice(0, 8);

  const chart = data.hotTracks.slice(0, 10);
  const heroPlaying = featuredActive && isPlaying;

  return (
    <div className="screen-enter space-y-11">
      {/* ---------- editorial hero ---------- */}
      {featured ? (
        <section className="desk-hero">
          <div className="relative z-10 flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
              <Sparkles size={11} /> {tr("Featured today", "منتخب امروز")}
            </span>
            <h1>{trackTitle(featured)}</h1>
            <button
              type="button"
              className="mt-3 w-fit text-[13.5px] text-text-secondary transition-colors hover:text-text-primary"
              onClick={() => navigate("artist", featured.artist.slug)}
            >
              {localized(featured.artist.name, featured.artist.farsi_name)}
            </button>
            <p className="mt-4 max-w-[46ch] text-[12.5px] leading-relaxed text-text-muted">
              {tr(
                `From the live TapSeda catalogue · ${num(data.hotTracks.length)} tracks ready to stream, no account needed.`,
                `از کاتالوگ زنده‌ی تپ‌صدا · ${num(data.hotTracks.length)} آهنگ آماده‌ی پخش، بدون نیاز به حساب.`,
              )}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button type="button" className="btn btn-primary h-10 px-5" onClick={playFeatured}>
                {heroPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                {heroPlaying ? tr("Pause", "توقف") : tr("Play now", "پخش کن")}
              </button>
              <button type="button" className="btn h-10 px-5" onClick={() => navigate("browse")}>
                {tr("Browse catalogue", "گشتن در کاتالوگ")} <ArrowRight size={14} />
              </button>
              <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-text-muted">
                <AudioLines size={13} /> {formatTime(featured.duration_seconds ?? 0)}
              </span>
            </div>

            <dl className="mt-7 flex flex-wrap gap-x-9 gap-y-3 border-t border-white/10 pt-4">
              {[
                { label: tr("Hot tracks", "آهنگ‌های داغ"), value: num(data.hotTracks.length) },
                { label: tr("Genres", "سبک‌ها"), value: num(data.categories.length) },
                { label: tr("Favorites", "موردعلاقه‌ها"), value: num(favorites.length) },
                { label: tr("Offline", "آفلاین"), value: num(downloads.filter((item) => item.status === "done").length) },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-text-muted">{stat.label}</dt>
                  <dd className="mt-1 font-mono text-[15px] tabular-nums text-text-primary">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <button
            type="button"
            className="desk-hero-art"
            onClick={playFeatured}
            aria-label={heroPlaying ? tr(`Pause ${trackTitle(featured)}`, `توقف ${trackTitle(featured)}`) : tr(`Play ${trackTitle(featured)}`, `پخش ${trackTitle(featured)}`)}
          >
            <Cover
              track={featured}
              size="large"
              className="h-full w-full"
              rounded="rounded-[12px]"
              alt={tr(`${trackTitle(featured)} artwork`, `کاور ${trackTitle(featured)}`)}
            />
            <span className="play-fab absolute bottom-4 end-4 flex h-12 w-12 items-center justify-center">
              {heroPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="translate-x-[1px]" />}
            </span>
          </button>
        </section>
      ) : null}

      {/* ---------- jump back in ---------- */}
      {quickTracks.length > 0 ? (
        <section>
          <SectionHeading
            hint={tr("One click from the catalogue to the transport deck", "با یک کلیک از کاتالوگ به نوار پخش")}
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("browse")}>
                {tr("See all", "دیدن همه")} <ArrowRight size={13} />
              </button>
            }
          >
            {tr("Jump back in", "سریع شروع کن")}
          </SectionHeading>
          <div className="desk-quick-grid">
            {quickTracks.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              const playingNow = isCurrent && isPlaying;
              return (
                <button
                  key={track.id}
                  type="button"
                  data-playing={isCurrent}
                  className="desk-quick"
                  onClick={() => (track.id === featured?.id ? playFeatured() : playTrack(track, quickTracks))}
                >
                  <Cover
                    track={track}
                    size="thumbnail"
                    className="h-[52px] w-[52px] shrink-0"
                    rounded="rounded-none border-0"
                    alt={tr(`${trackTitle(track)} artwork`, `کاور ${trackTitle(track)}`)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-text-primary">{trackTitle(track)}</span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-text-muted">
                      {localized(track.artist.name, track.artist.farsi_name)}
                    </span>
                  </span>
                  <span className="play-fab flex shrink-0 items-center justify-center" aria-hidden="true">
                    {playingNow ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="translate-x-[1px]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* ---------- keep listening ---------- */}
      {recent.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("history")}>
                {tr("Full history", "تاریخچه‌ی کامل")} <ArrowRight size={13} />
              </button>
            }
          >
            {tr("Keep listening", "ادامه‌ی شنیدن")}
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

      {/* ---------- chart table ---------- */}
      <section>
        <SectionHeading
          hint={tr("Ranked by plays across the live catalogue", "بر اساس تعداد پخش در کاتالوگ زنده")}
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("browse")}>
              {tr("All tracks", "همه‌ی آهنگ‌ها")} <ArrowRight size={13} />
            </button>
          }
        >
          {tr("The chart", "جدول برترین‌ها")}
        </SectionHeading>

        <div className="desk-chart">
          <div className="desk-chart-head" aria-hidden="true">
            <span>#</span>
            <span>{tr("Title", "عنوان")}</span>
            <span className="hidden lg:block">{tr("Artist", "هنرمند")}</span>
            <span className="text-right">{tr("Plays", "پخش")}</span>
            <span className="text-right">{tr("Time", "زمان")}</span>
          </div>
          {chart.map((track, index) => {
            const isCurrent = currentTrack?.id === track.id;
            const playingNow = isCurrent && isPlaying;
            return (
              <button
                key={track.id}
                type="button"
                className="desk-chart-row group w-full text-left"
                data-active={isCurrent}
                onClick={() => playTrack(track, chart)}
              >
                <span className="flex items-center gap-2 font-mono text-[12px] tabular-nums text-text-muted">
                  <span className="w-4 text-right">{num(index + 1)}</span>
                  {isCurrent ? (
                    playingNow ? <Pause size={12} className="text-accent" fill="currentColor" /> : <Play size={12} className="text-accent" fill="currentColor" />
                  ) : (
                    <Play size={12} className="opacity-0 transition-opacity group-hover:opacity-100" />
                  )}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <Cover track={track} size="thumbnail" className="h-9 w-9 shrink-0" rounded="rounded-[5px]" />
                  <span className="min-w-0">
                    <span className="desk-chart-title block truncate text-[12.5px] font-semibold text-text-primary">
                      {trackTitle(track)}
                    </span>
                    <span className="block truncate text-[10.5px] text-text-muted lg:hidden">
                      {localized(track.artist.name, track.artist.farsi_name)}
                    </span>
                  </span>
                </span>
                <span className="hidden truncate text-[11.5px] text-text-secondary lg:block">
                  {localized(track.artist.name, track.artist.farsi_name)}
                </span>
                <span className="text-right font-mono text-[11px] tabular-nums text-text-muted">
                  {track.play_count != null ? num(track.play_count) : "—"}
                </span>
                <span className="text-right font-mono text-[11px] tabular-nums text-text-muted">
                  {formatTime(track.duration_seconds ?? 0)}
                </span>
              </button>
            );
          })}
          {chart.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12.5px] text-text-muted">
              {tr("The chart is loading from the catalogue…", "جدول در حال بارگذاری از کاتالوگ است…")}
            </p>
          ) : null}
        </div>
      </section>

      {/* ---------- made for you ---------- */}
      {madeForYou.length > 0 ? (
        <section>
          <SectionHeading
            hint={tr("Built from your listening", "بر اساس شنیدن تو")}
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("playlists")}>
                {tr("Your playlists", "پلی‌لیست‌های تو")} <ArrowRight size={13} />
              </button>
            }
          >
            {tr("Made for you", "ساخته‌شده برای تو")}
          </SectionHeading>
          <div className="grid gap-3 md:grid-cols-3">
            {madeForYou.map((mix) => (
              <button
                key={mix.id}
                type="button"
                className="group flex items-center gap-3 rounded-[10px] border border-border-subtle p-[13px] text-left transition-colors hover:border-border-strong"
                style={{ background: gradientFor(mix.id) }}
                onClick={() => playTrack(mix.tracks[0], mix.tracks)}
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
                  <Play size={12} fill="currentColor" />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <SuggestedShelf seed={currentTrack ?? featured} title={tr("Suggested for you", "پیشنهادها برای تو")} />

      {/* ---------- genres ---------- */}
      <section>
        <SectionHeading
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("categories")}>
              {tr("All genres", "همه‌ی سبک‌ها")} <ArrowRight size={13} />
            </button>
          }
        >
          {tr("Genres", "سبک‌ها")}
        </SectionHeading>
        <div className="desk-genre-grid">
          {data.categories.slice(0, 8).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="desk-genre"
              onClick={() => navigate("category", category.slug)}
            >
              <span className="desk-genre-swatch" style={{ background: gradientFor(category.slug) }}>
                {initials(category.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold text-text-primary">
                  {localized(category.name, category.farsi_name)}
                </span>
                <span className="block truncate text-[10.5px] text-text-muted">
                  {tr(`${num(category.artist_count)} artists`, `${num(category.artist_count)} هنرمند`)}
                </span>
              </span>
              <ArrowRight size={14} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* ---------- artists ---------- */}
      {trending.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <span className="inline-flex items-center gap-1.5 text-[11px] text-text-muted">
                <TrendingUp size={12} /> {tr("Rising this month", "در حال رشد این ماه")}
              </span>
            }
          >
            {tr("Artists you should know", "هنرمندهایی که باید بشناسی")}
          </SectionHeading>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {trending.slice(0, 6).map((artist) => {
              const image = artistImage(artist, "medium");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="group flex flex-col items-center gap-2.5 rounded-[12px] border border-transparent px-2 py-3 text-center transition-colors hover:border-border-subtle hover:bg-white/[0.04]"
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
                    <span className="block truncate text-[12px] font-semibold text-text-primary">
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

      <section className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          className="group flex items-center gap-4 rounded-[10px] border border-border-subtle bg-ink-2 p-4 text-left transition-colors hover:border-border-strong hover:bg-ink-3"
          onClick={() => navigate("publicPlaylists")}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-accent text-black">
            <ListMusic size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold">{tr("Featured playlists", "پلی‌لیست‌های منتخب")}</span>
            <span className="mt-0.5 block truncate text-[11.5px] text-text-secondary">
              {tr("Curated TapSeda collections", "مجموعه‌های منتخب تپ‌صدا")}
            </span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" />
        </button>
        <button
          type="button"
          className="group flex items-center gap-4 rounded-[10px] border border-border-subtle bg-ink-2 p-4 text-left transition-colors hover:border-border-strong hover:bg-ink-3"
          onClick={() => navigate("mixes")}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-white/10">
            <Disc3 size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold">{tr("Mixes & remixes", "میکس و ریمیکس")}</span>
            <span className="mt-0.5 block truncate text-[11.5px] text-text-secondary">
              {tr("DJs and fresh versions", "دی‌جی‌ها و نسخه‌های تازه")}
            </span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" />
        </button>
      </section>
    </div>
  );
}
