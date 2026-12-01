import { ArrowRight, AudioLines, Compass, Pause, Play, TrendingUp } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import TrackCard from "../../components/TrackCard";
import TrackRow from "../../components/TrackRow";
import { Cover, SectionHeading } from "../../components/ui";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import { artistImage, formatTime } from "../../types";
import { useHomeData } from "./useHomeData";

/**
 * Windows desktop Home.
 *
 * Reads like an application workspace rather than a landing page: one strong
 * editorial feature, a dense two-column continue list, then browsable grids.
 * The persistent rail on the right owns "now playing", so this column never
 * duplicates it.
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
    playFeatured,
    playTrack,
  } = useHomeData(data);

  return (
    <div className="screen-enter space-y-11">
      <section className="relative overflow-hidden rounded-[20px] border border-border-subtle bg-ink-2">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-[340px] w-[340px] rounded-full opacity-50 blur-[90px]"
          style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="relative grid gap-8 p-7 xl:grid-cols-[minmax(0,1fr)_260px] xl:items-center xl:p-8">
          <div className="min-w-0">
            <p className="kicker">Featured this week</p>
            <h1 className="mt-3 text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] xl:text-[46px]">
              {featured ? featured.title : "Your catalogue, in focus"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-text-secondary">
              {featured ? (
                <>
                  <button
                    type="button"
                    className="font-medium text-text-primary transition-colors hover:text-accent-hover"
                    onClick={() => navigate("artist", featured.artist.slug)}
                  >
                    {featured.artist.name}
                  </button>
                  <span className="h-1 w-1 rounded-full bg-text-muted" aria-hidden="true" />
                  <span className="font-mono text-[11.5px]">{formatTime(featured.duration_seconds ?? 0)}</span>
                  <span className="h-1 w-1 rounded-full bg-text-muted" aria-hidden="true" />
                  <span>{featured.is_preview ? "Preview stream" : "Full stream"}</span>
                </>
              ) : (
                <span>Loading the catalogue…</span>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button type="button" className="btn btn-primary btn-lg" onClick={playFeatured} disabled={!featured}>
                {featuredActive && isPlaying ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
                {featuredActive && isPlaying ? "Pause" : "Play"}
              </button>
              <button type="button" className="btn btn-lg" onClick={() => navigate("browse")}>
                <Compass size={15} /> Browse catalogue
              </button>
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => navigate("equalizer")}>
                <AudioLines size={15} /> Equalizer
              </button>
            </div>

            <dl className="mt-8 flex flex-wrap gap-x-9 gap-y-4">
              {[
                { label: "Hot tracks", value: data.hotTracks.length.toLocaleString() },
                { label: "Genres", value: String(data.categories.length) },
                { label: "Favorites", value: String(favorites.length) },
                { label: "Offline", value: String(downloads.filter((item) => item.status === "done").length) },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-text-muted">{stat.label}</dt>
                  <dd className="mt-1 font-mono text-[15px] tabular-nums text-text-primary">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {featured ? (
            <div className="relative hidden justify-self-end xl:block">
              <div
                className="absolute -inset-6 rounded-[30px] opacity-60 blur-[46px]"
                style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 72%)" }}
                aria-hidden="true"
              />
              <button
                type="button"
                className="relative block"
                onClick={() => navigate("album", featured.slug)}
                aria-label={`Open ${featured.title}`}
              >
                <Cover
                  track={featured}
                  size="large"
                  className="h-[248px] w-[248px]"
                  rounded="rounded-[16px]"
                  alt={`${featured.title} artwork`}
                />
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {recent.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("history")}>
                History <ArrowRight size={13} />
              </button>
            }
          >
            Continue listening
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

      <section>
        <SectionHeading
          hint="Ranked by plays across the catalogue"
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("browse")}>
              See all <ArrowRight size={13} />
            </button>
          }
        >
          Trending now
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
              All genres <ArrowRight size={13} />
            </button>
          }
        >
          Genres
        </SectionHeading>
        <div className="grid grid-cols-3 gap-2.5 xl:grid-cols-4">
          {data.categories.slice(0, 8).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="group flex items-center gap-3 rounded-[12px] border border-border-subtle bg-ink-2 p-2.5 text-left transition-colors duration-150 hover:border-border-strong hover:bg-ink-3"
              onClick={() => navigate("category", category.slug)}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] text-[13px] font-semibold text-white"
                style={{ background: gradientFor(category.slug) }}
              >
                {initials(category.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-text-primary">{category.name}</span>
                <span className="block truncate text-[10.5px] text-text-muted">{category.artist_count} artists</span>
              </span>
              <ArrowRight size={14} className="shrink-0 text-text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section>
          <SectionHeading
            action={
              <span className="inline-flex items-center gap-1.5 text-[11px] text-text-muted">
                <TrendingUp size={12} /> Rising this month
              </span>
            }
          >
            Artists to know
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
                      <img src={image} alt={artist.name} className="h-full w-full object-cover" loading="lazy" />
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
                    <span className="block truncate text-[12px] font-medium text-text-primary">{artist.name}</span>
                    <span className="block truncate text-[10px] text-text-muted">
                      {artist.is_verified ? "Verified artist" : "Artist"}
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
