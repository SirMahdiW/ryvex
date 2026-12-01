import { ArrowRight, AudioLines, CloudDownload, Heart, ListMusic, Play, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { useUser } from "../../context/UserContext";
import TrackCard from "../TrackCard";
import { Cover } from "../ui";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import { artistImage } from "../../types";
import { useHomeData } from "../../screens/home/useHomeData";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Still awake";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Phone home. One column, thumb-sized targets, horizontal shelves that hint at
 * more content, and no desktop-style dense tables.
 */
export default function MobileHome({ data }: { data: AppData }) {
  const { navigate } = useNav();
  const { favorites, downloads } = useUser();
  const { featured, featuredActive, isPlaying, currentTrack, trending, recent, historyTracks, playFeatured, playTrack } =
    useHomeData(data);

  const quick = [
    { icon: Heart, label: "Favorites", value: `${favorites.length} tracks`, view: "favorites" as const },
    { icon: CloudDownload, label: "Downloads", value: `${downloads.filter((item) => item.status === "done").length} offline`, view: "downloads" as const },
    { icon: ListMusic, label: "Playlists", value: `${data.playlists.length} saved`, view: "playlists" as const },
    { icon: AudioLines, label: "Equalizer", value: "10 bands", view: "equalizer" as const },
  ];

  return (
    <div className="screen-enter space-y-7">
      <header>
        <p className="text-[11px] uppercase tracking-[0.16em] text-text-muted">{greeting()}</p>
        <h1 className="mt-1 text-[27px] font-semibold leading-[1.06] tracking-[-0.04em]">Listen tonight</h1>
      </header>

      {featured ? (
        <section className="relative overflow-hidden rounded-[18px] border border-border-subtle bg-ink-2">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-60 blur-[64px]"
            style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 70%)" }}
            aria-hidden="true"
          />
          <div className="relative flex items-center gap-3.5 p-3.5">
            <button
              type="button"
              onClick={() => navigate("album", featured.slug)}
              aria-label={`Open ${featured.title}`}
              className="shrink-0"
            >
              <Cover track={featured} size="large" className="h-[92px] w-[92px]" rounded="rounded-[12px]" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-accent-hover">Featured</p>
              <p className="mt-1 truncate text-[15px] font-semibold leading-tight">{featured.title}</p>
              <p className="mt-0.5 truncate text-[12px] text-text-secondary">{featured.artist.name}</p>
              <button
                type="button"
                className="play-fab mt-2.5 h-9 gap-1.5 px-3.5 text-[12px] font-medium"
                onClick={playFeatured}
              >
                {featuredActive && isPlaying ? <AudioLines size={14} /> : <Play size={14} fill="currentColor" />}
                {featuredActive && isPlaying ? "Playing" : "Play now"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5">
        {quick.map(({ icon: Icon, label, value, view }) => (
          <button
            key={label}
            type="button"
            className="flex items-center gap-2.5 rounded-[12px] border border-border-subtle bg-ink-2 p-2.5 text-left active:bg-ink-3"
            onClick={() => navigate(view)}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-accent-soft text-accent-hover">
              <Icon size={17} strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium leading-tight">{label}</span>
              <span className="mt-0.5 block truncate text-[10px] leading-tight text-text-muted">{value}</span>
            </span>
          </button>
        ))}
      </section>

      {recent.length > 0 ? (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Jump back in</h2>
            <button type="button" className="text-[11.5px] text-text-muted" onClick={() => navigate("history")}>
              History
            </button>
          </div>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {recent.map((entry) => (
              <div key={`${entry.track.id}-${entry.at}`} className="w-[140px] shrink-0">
                <TrackCard
                  track={entry.track}
                  active={currentTrack?.id === entry.track.id}
                  playing={isPlaying}
                  onPlay={() => playTrack(entry.track, historyTracks)}
                  compact
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Trending now</h2>
          <button type="button" className="inline-flex items-center gap-1 text-[11.5px] text-text-muted" onClick={() => navigate("browse")}>
            See all <ArrowRight size={12} />
          </button>
        </div>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {data.hotTracks.slice(0, 10).map((track) => (
            <div key={track.id} className="w-[158px] shrink-0">
              <TrackCard
                track={track}
                active={currentTrack?.id === track.id}
                playing={isPlaying}
                onPlay={() => playTrack(track, data.hotTracks)}
              />
            </div>
          ))}
          {data.hotTracks.length === 0 && data.loading
            ? Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="w-[158px] shrink-0 space-y-2">
                  <div className="skeleton aspect-square w-full rounded-[14px]" />
                  <div className="skeleton h-3 w-3/4" />
                </div>
              ))
            : null}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Genres</h2>
          <button type="button" className="text-[11.5px] text-text-muted" onClick={() => navigate("categories")}>
            All
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {data.categories.slice(0, 4).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="relative h-[80px] overflow-hidden rounded-[12px] border border-white/[0.07] p-3 text-left"
              style={{ background: gradientFor(category.slug) }}
              onClick={() => navigate("category", category.slug)}
            >
              <span className="absolute inset-0 bg-black/25" aria-hidden="true" />
              <span className="relative block truncate text-[13.5px] font-semibold text-white">{category.name}</span>
              <span className="relative mt-0.5 block truncate text-[10.5px] text-white/75">{category.artist_count} artists</span>
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Artists</h2>
            <span className="inline-flex items-center gap-1 text-[11.5px] text-text-muted">
              <Sparkles size={11} /> Rising
            </span>
          </div>
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
            {trending.slice(0, 8).map((artist) => {
              const image = artistImage(artist, "medium");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="w-[84px] shrink-0 text-center"
                  onClick={() => navigate("artist", artist.slug)}
                >
                  <span className="block h-[84px] w-[84px] overflow-hidden rounded-full ring-1 ring-white/10">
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
                  <span className="mt-2 block truncate text-[11.5px] font-medium">{artist.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
