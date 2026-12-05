import { ArrowRight, Pause, Play, Sparkles } from "lucide-react";
import { useNav } from "../../context/NavContext";
import TrackCard from "../../components/TrackCard";
import TrackRow from "../../components/TrackRow";
import { Cover, SectionHeading } from "../../components/ui";
import { gradientFor, initials } from "../../lib/format";
import type { AppData } from "../../types";
import { artistImage, formatTime } from "../../types";
import { useHomeData } from "./useHomeData";

/**
 * GitHub Pages home.
 *
 * A public-facing listening site: generous type, full-width bands, a chart
 * section and horizontal shelves. No desktop chrome — the browser is the
 * frame, and the fixed web player owns playback.
 */
export default function WebHome({ data }: { data: AppData }) {
  const { navigate } = useNav();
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

  const chart = data.hotTracks.slice(0, 8);
  const second = data.hotTracks[1] ?? null;
  const third = data.hotTracks[2] ?? null;

  return (
    <div className="screen-enter">
      <section
        className="relative pb-14 pt-8 sm:pb-20 sm:pt-14"
        style={{ background: "radial-gradient(120% 68% at 50% 0%, rgba(var(--accent-rgb), 0.14), transparent 68%)" }}
      >
        <div className="relative grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="min-w-0">
            <p className="kicker">TapSeda catalogue · full-length streams</p>
            <h1 className="display-xl mt-4">
              Music that
              <br />
              holds the room.
            </h1>
            <p className="mt-5 max-w-[520px] text-[14px] leading-[1.65] text-text-secondary sm:text-[15px]">
              A focused player for Persian music. Browse the catalogue, keep a library, shape the sound with a ten-band
              equalizer, and take tracks offline — all in the browser.
            </p>
            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                className="btn btn-primary btn-lg w-full sm:w-auto"
                onClick={playFeatured}
                disabled={!featured}
              >
                {featuredActive && isPlaying ? (
                  <Pause size={16} fill="currentColor" />
                ) : (
                  <Play size={16} fill="currentColor" />
                )}
                {featuredActive && isPlaying ? "Pause featured" : "Start listening"}
              </button>
              <button type="button" className="btn btn-lg w-full sm:w-auto" onClick={() => navigate("browse")}>
                Browse the catalogue <ArrowRight size={15} />
              </button>
            </div>
            <p className="mt-6 text-[11.5px] text-text-muted">
              No account required · {data.hotTracks.length.toLocaleString()} tracks loaded · nothing leaves your browser
            </p>

            {featured ? (
              <div className="mt-7 flex items-center gap-3 rounded-[14px] border border-border-subtle bg-ink-2 p-3 sm:hidden">
                <Cover track={featured} size="thumbnail" className="h-14 w-14 shrink-0" rounded="rounded-[9px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{featured.title}</p>
                  <p className="mt-0.5 truncate text-[11.5px] text-text-secondary">{featured.artist.name}</p>
                </div>
                <button type="button" className="play-fab h-9 w-9 shrink-0" onClick={playFeatured} aria-label="Play featured track">
                  <Play size={14} fill="currentColor" className="translate-x-[1px]" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="relative mx-auto hidden h-[400px] w-full max-w-[440px] sm:block">
            {featured ? (
              <button
                type="button"
                className="absolute right-2 top-0 block w-[290px] text-left"
                onClick={() => navigate("album", featured.slug)}
                aria-label={`Open ${featured.title}`}
              >
                <span
                  className="absolute -inset-5 rounded-[30px] opacity-50 blur-[52px]"
                  style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 72%)" }}
                  aria-hidden="true"
                />
                <Cover
                  track={featured}
                  size="large"
                  className="relative h-[290px] w-[290px]"
                  rounded="rounded-[18px]"
                  alt={`${featured.title} artwork`}
                />
                <span className="relative mt-4 block">
                  <span className="block truncate text-[14px] font-semibold text-text-primary">{featured.title}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-text-secondary">
                    {featured.artist.name} · {formatTime(featured.duration_seconds ?? 0)}
                  </span>
                </span>
              </button>
            ) : null}

            <div className="absolute bottom-6 left-0 flex items-end gap-3">
              {[second, third].map(
                (track) =>
                  track && (
                    <button
                      key={track.id}
                      type="button"
                      className="block w-[104px] text-left"
                      onClick={() => playTrack(track, data.hotTracks)}
                      aria-label={`Play ${track.title}`}
                      title={track.title}
                    >
                      <Cover track={track} size="medium" className="h-[104px] w-[104px]" rounded="rounded-[11px]" />
                    </button>
                  ),
              )}
            </div>
          </div>
        </div>
      </section>

      {madeForYou.length > 0 ? (
        <section className="mt-4 sm:mt-8">
          <SectionHeading
            hint="Generated from what the catalogue plays most"
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("playlists")}>
                Your playlists <ArrowRight size={13} />
              </button>
            }
          >
            Made for you
          </SectionHeading>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {madeForYou.map((mix) => {
              const lead = mix.tracks[0];
              return (
                <button
                  key={mix.id}
                  type="button"
                  className="group flex flex-col rounded-[16px] border border-border-subtle bg-ink-2 p-3 text-left transition-colors duration-150 hover:border-border-strong hover:bg-ink-3"
                  onClick={() => playTrack(lead, mix.tracks)}
                >
                  <div className="flex items-center gap-3">
                    <span className="relative h-[68px] w-[68px] shrink-0">
                      <Cover track={lead} size="thumbnail" className="h-[68px] w-[68px]" rounded="rounded-[10px]" />
                      <span className="play-fab absolute -bottom-1.5 -right-1.5 h-7 w-7 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        <Play size={12} fill="currentColor" className="translate-x-[1px]" />
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-text-primary">{mix.name}</span>
                      <span className="mt-0.5 block text-[11.5px] text-text-muted">{mix.tracks.length} tracks</span>
                    </span>
                  </div>
                  <ol className="mt-3 space-y-1">
                    {mix.tracks.slice(0, 3).map((track, index) => (
                      <li key={track.id} className="flex items-baseline gap-2 text-[11.5px] text-text-secondary">
                        <span className="w-3 shrink-0 font-mono text-[10px] text-text-muted">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{track.title}</span>
                        <span className="shrink-0 truncate text-[10.5px] text-text-muted">{track.artist.name}</span>
                      </li>
                    ))}
                  </ol>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className="mt-14">
          <SectionHeading
            action={
              <button type="button" className="btn btn-ghost" onClick={() => navigate("history")}>
                Full history <ArrowRight size={13} />
              </button>
            }
          >
            Recently played
          </SectionHeading>
          <div className="shelf">
            {recent.map((entry) => (
              <TrackCard
                key={`${entry.track.id}-${entry.at}`}
                track={entry.track}
                active={currentTrack?.id === entry.track.id}
                playing={isPlaying}
                onPlay={() => playTrack(entry.track, historyTracks)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-14">
        <SectionHeading
          hint="Updated with every catalogue refresh"
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("browse")}>
              All tracks <ArrowRight size={13} />
            </button>
          }
        >
          The chart
        </SectionHeading>
        <div className="grid gap-x-8 lg:grid-cols-2">
          {chart.map((track, index) => (
            <div key={track.id} className="border-b border-border-subtle">
              <TrackRow
                track={track}
                index={index}
                queue={data.hotTracks}
                active={currentTrack?.id === track.id}
                onPlay={() => playTrack(track, data.hotTracks)}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14">
        <SectionHeading
          action={
            <button type="button" className="btn btn-ghost" onClick={() => navigate("categories")}>
              All genres <ArrowRight size={13} />
            </button>
          }
        >
          Browse by genre
        </SectionHeading>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.categories.slice(0, 8).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="group relative h-[104px] overflow-hidden rounded-[14px] border border-white/[0.07] p-4 text-left"
              style={{ background: gradientFor(category.slug) }}
              onClick={() => navigate("category", category.slug)}
            >
              <span className="absolute inset-0 bg-black/25 transition-colors duration-150 group-hover:bg-black/15" />
              <span className="relative block truncate text-[15px] font-semibold text-white">{category.name}</span>
              <span className="relative mt-0.5 block truncate text-[11px] text-white/75">
                {category.artist_count} artists
              </span>
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section className="mt-14">
          <SectionHeading>Artists on the rise</SectionHeading>
          <div className="shelf">
            {trending.slice(0, 8).map((artist) => {
              const image = artistImage(artist, "medium");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="group flex flex-col items-center gap-2.5 text-center"
                  onClick={() => navigate("artist", artist.slug)}
                >
                  <span className="relative h-[132px] w-[132px] overflow-hidden rounded-full ring-1 ring-white/10">
                    {image ? (
                      <img
                        src={image}
                        alt={artist.name}
                        className="h-full w-full object-cover transition-transform duration-[420ms] ease-out group-hover:scale-[1.05]"
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="flex h-full w-full items-center justify-center text-[24px] font-semibold text-white/90"
                        style={{ background: gradientFor(artist.slug) }}
                      >
                        {initials(artist.name)}
                      </span>
                    )}
                  </span>
                  <span className="w-full">
                    <span className="block truncate text-[12.5px] font-medium text-text-primary">{artist.name}</span>
                    <span className="block truncate text-[10.5px] text-text-muted">
                      {artist.is_verified ? "Verified" : "Artist"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[18px] border border-border-subtle bg-ink-2 p-7 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-accent-soft text-accent-hover">
            <Sparkles size={19} />
          </span>
          <div>
            <p className="text-[15px] font-semibold">Go premium on this device</p>
            <p className="mt-1 text-[12.5px] text-text-secondary">
              Offline downloads, the full equalizer and unlimited full-length streams.
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => navigate("premium")}>
          See plans <ArrowRight size={14} />
        </button>
      </section>
    </div>
  );
}
