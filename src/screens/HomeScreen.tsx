import { useState } from "react";
import {
  ArrowRight,
  CloudDownload,
  Compass,
  AudioLines,
  Heart,
  ListMusic,
  Pause,
  Play,
  Sparkles,
  TrendingUp,
  User,
} from "lucide-react";
import TrackCard from "../components/TrackCard";
import { Cover, StatTile } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { gradientFor, initials } from "../lib/format";
import type { AppData } from "../types";
import { formatLongTime, formatTime } from "../types";
import { artistImage } from "../types";

export default function HomeScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const { play, currentTrack, isPlaying } = usePlayer();
  const { history, favorites, downloads, profile } = useUser();
  const { navigate } = useNav();
  const [moreTrending, setMoreTrending] = useState(false);
  const featured = data.hotTracks[0] ?? null;
  const featuredActive = featured ? currentTrack?.id === featured.id : false;
  const trending = moreTrending ? data.trends : data.trends.slice(0, 6);
  const recent = history.slice(0, mobile ? 4 : 6);
  const totalMinutes = formatLongTime(history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0));

  const quick = [
    { icon: Heart, label: "Favorites", value: `${favorites.length} tracks`, view: "favorites" as const, tint: "#ec4899" },
    { icon: CloudDownload, label: "Downloads", value: `${downloads.filter((item) => item.status === "done").length} offline`, view: "downloads" as const, tint: "#22d3ee" },
    { icon: ListMusic, label: "Playlists", value: `${data.playlists.length} saved`, view: "playlists" as const, tint: "#a855f7" },
    { icon: AudioLines, label: "Equalizer", value: "10 bands", view: "equalizer" as const, tint: "#6366f1" },
  ];

  return (
    <div className="screen-enter space-y-10">
      <section className="hero grain">
        <div className="relative z-10 grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:p-11">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge">
                <Sparkles size={11} /> SirW music
              </span>
              <span className="text-[11px] text-white/55">Curated Persian catalogue</span>
            </div>
            <h1 className="mt-5 text-[38px] font-bold leading-[0.98] tracking-[-0.045em] sm:text-[52px]">
              Your night,
              <br />
              <span className="gradient-text">amplified.</span>
            </h1>
            <p className="mt-4 max-w-[440px] text-[13px] leading-relaxed text-white/65">
              Full-length streams from TapSeda, a studio-grade equalizer and your own playlists — wrapped in one
              focused player.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => featured && play(featured, data.hotTracks)}
                disabled={!featured}
              >
                {featuredActive && isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                {featuredActive && isPlaying ? "Pause featured" : "Play featured"}
              </button>
              <button type="button" className="btn btn-lg" onClick={() => navigate("browse")}>
                <Compass size={15} /> Explore catalogue
              </button>
            </div>
            <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
              <div>
                <p className="text-[19px] font-semibold tracking-[-0.02em]">{data.hotTracks.length.toLocaleString()}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Hot tracks</p>
              </div>
              <div>
                <p className="text-[19px] font-semibold tracking-[-0.02em]">{data.categories.length}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Genres</p>
              </div>
              <div>
                <p className="text-[19px] font-semibold tracking-[-0.02em]">{totalMinutes}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">In history</p>
              </div>
            </div>
          </div>

          {featured ? (
            <div className="hidden justify-self-end lg:block">
              <div className="relative w-[258px]">
                <div className="absolute -inset-6 rounded-[32px] bg-accent/25 blur-3xl" />
                <Cover track={featured} size="large" className="hero-cover relative h-[258px] w-[258px]" rounded="rounded-[26px]" />
                <div className="glass absolute -bottom-6 -left-8 w-[210px] rounded-2xl p-3.5">
                  <p className="eyebrow mb-1">Now featured</p>
                  <p className="truncate text-[13px] font-semibold">{featured.title}</p>
                  <p className="truncate text-[11px] text-text-secondary">{featured.artist.name}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-accent to-accent-2" />
                    </div>
                    <span className="font-mono text-[10px] text-white/60">{formatTime(featured.duration_seconds ?? 0)}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        <div className="hero-noise" />
      </section>

      <section>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quick.map(({ icon: Icon, label, value, view, tint }) => (
            <button
              key={label}
              type="button"
              className="glass-soft group flex items-center gap-2.5 p-3.5 text-left transition-colors hover:border-border-strong hover:bg-white/[0.06] sm:gap-3 sm:p-4"
              onClick={() => navigate(view)}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11"
                style={{ background: `${tint}22`, color: tint }}
              >
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold leading-tight sm:text-[13px]">{label}</span>
                <span className="mt-0.5 block truncate text-[10.5px] text-text-secondary sm:text-[11px]">{value}</span>
              </span>
              <ArrowRight
                size={15}
                className="ml-auto hidden shrink-0 text-text-muted transition-transform group-hover:translate-x-1 sm:block"
              />
            </button>
          ))}
        </div>
      </section>

      {recent.length > 0 ? (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="eyebrow mb-1.5">Pick up where you left off</p>
              <h2 className="text-[22px] font-bold tracking-[-0.03em]">Recently played</h2>
            </div>
            <button type="button" className="btn" onClick={() => navigate("history")}>
              History <ArrowRight size={14} />
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recent.map((entry) => (
              <TrackCard
                key={`${entry.track.id}-${entry.at}`}
                track={entry.track}
                active={currentTrack?.id === entry.track.id}
                playing={isPlaying}
                onPlay={() => play(entry.track, history.map((item) => item.track))}
                compact
              />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1.5">Hot right now</p>
            <h2 className="text-[22px] font-bold tracking-[-0.03em]">Trending tracks</h2>
          </div>
          <button type="button" className="btn" onClick={() => navigate("browse")}>
            See all <ArrowRight size={14} />
          </button>
        </div>
        <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-3">
          {data.hotTracks.slice(0, 12).map((track) => (
            <TrackCard
              key={track.id}
              track={track}
              active={currentTrack?.id === track.id}
              playing={isPlaying}
              onPlay={() => play(track, data.hotTracks)}
            />
          ))}
          {data.hotTracks.length === 0 && data.loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="w-[176px] flex-none space-y-2">
                  <div className="skeleton aspect-square w-full rounded-2xl" />
                  <div className="skeleton h-3 w-3/4" />
                  <div className="skeleton h-2.5 w-1/2" />
                </div>
              ))
            : null}
        </div>
        {!data.loading && data.hotTracks.length === 0 && !data.error ? (
          <p className="text-[13px] text-text-secondary">No tracks available right now.</p>
        ) : null}
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="eyebrow mb-1.5">Worlds to explore</p>
            <h2 className="text-[22px] font-bold tracking-[-0.03em]">Genres & moods</h2>
          </div>
          <button type="button" className="btn" onClick={() => navigate("categories")}>
            All genres <ArrowRight size={14} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.categories.slice(0, mobile ? 4 : 8).map((category) => (
            <button
              key={category.slug}
              type="button"
              className="group relative h-[92px] overflow-hidden rounded-2xl border border-white/10 p-4 text-left"
              style={{ background: gradientFor(category.slug) }}
              onClick={() => navigate("category", category.slug)}
            >
              <span className="absolute inset-0 bg-black/20 transition-colors group-hover:bg-black/10" />
              <span className="relative z-10 block truncate text-[15px] font-bold text-white">{category.name}</span>
              <span className="relative z-10 mt-0.5 block truncate text-[11px] text-white/70">
                {category.artist_count} artists
              </span>
              <Compass size={54} className="absolute -bottom-3 -right-3 rotate-[-12deg] text-white/15 transition-transform group-hover:rotate-0" />
            </button>
          ))}
        </div>
      </section>

      {trending.length > 0 ? (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="eyebrow mb-1.5">Names to know</p>
              <h2 className="text-[22px] font-bold tracking-[-0.03em]">Trending artists</h2>
            </div>
            <button type="button" className="btn" onClick={() => setMoreTrending((value) => !value)}>
              <TrendingUp size={14} /> {moreTrending ? "Show less" : "More artists"}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {trending.map((artist) => {
              const image = artistImage(artist, "medium");
              return (
                <button
                  key={artist.slug}
                  type="button"
                  className="group flex flex-col items-center gap-2.5 rounded-2xl p-3 text-center transition-colors hover:bg-white/[0.05]"
                  onClick={() => navigate("artist", artist.slug)}
                >
                  <span className="relative h-[82px] w-[82px] overflow-hidden rounded-full shadow-lg ring-1 ring-white/10 transition-transform group-hover:scale-[1.04]">
                    {image ? (
                      <img src={image} alt={artist.name} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span
                        className="flex h-full w-full items-center justify-center text-[20px] font-bold text-white/90"
                        style={{ background: gradientFor(artist.slug) }}
                      >
                        {initials(artist.name)}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block max-w-[110px] truncate text-[12.5px] font-semibold">{artist.name}</span>
                    <span className="block text-[10.5px] text-text-muted">{artist.is_verified ? "Verified" : "Artist"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="glass-panel flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-white">
            <User size={21} />
          </span>
          <div>
            <p className="text-[14px] font-semibold">Signed in locally as {profile.name}</p>
            <p className="text-[12px] text-text-secondary">
              {profile.plan === "premium" ? "Premium member" : "Free plan"} · {favorites.length} favorites ·{" "}
              {downloads.length} downloads
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => navigate("premium")}>
            <Sparkles size={14} /> Go premium
          </button>
          <button type="button" className="btn btn-primary" onClick={() => navigate("profile")}>
            Open profile
          </button>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Library tracks" value={`${data.localTracks.length + favorites.length}`} hint="Local files and favorites" />
        <StatTile label="Playlists" value={`${data.playlists.length}`} hint="Stored on this device" />
        <StatTile label="Listening time" value={formatLongTime(history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0))} hint={`${history.length} plays recorded`} />
      </div>

    </div>
  );
}
