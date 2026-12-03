import {
  ArrowLeft,
  ChevronDown,
  CloudDownload,
  Heart,
  ListMusic,
  Music2,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import JalebiBars from "../components/JalebiBars";
import { Cover } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { artistName, formatLongTime, formatTime, trackCover, trackDuration } from "../types";

export default function NowPlayingScreen({ mobile = false, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    queue,
    shuffle,
    repeat,
    error,
    toggle,
    seek,
    next,
    prev,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    play,
    clearError,
  } = usePlayer();
  const { isFavorite, toggleFavorite, downloadFor, startDownload } = useUser();
  const { navigate } = useNav();

  if (!currentTrack) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent-hover">
          <Music2 size={26} strokeWidth={1.6} />
        </span>
        <h1 className="text-[22px] font-semibold tracking-[-0.03em]">Nothing playing</h1>
        <p className="max-w-sm text-[13px] leading-relaxed text-text-secondary">
          Pick a track from home, search or your favorites to open the player.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
          Browse music
        </button>
      </div>
    );
  }

  const total = duration || trackDuration(currentTrack);
  const backdrop = trackCover(currentTrack, "large");
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const liked = isFavorite(currentTrack.id);
  const download = downloadFor(currentTrack.id);
  const position = queue.findIndex((track) => track.id === currentTrack.id);
  const upcoming = position >= 0 ? queue.slice(position + 1) : queue;

  const seekBar = (
    <div>
      <input
        type="range"
        className="range h-1 w-full"
        min={0}
        max={total || 0}
        step={0.1}
        value={Math.min(currentTime, total || 0)}
        onChange={(event) => seek(Number(event.target.value))}
        aria-label="Seek"
        style={{
          background: `linear-gradient(to right, var(--accent-hover) 0%, var(--accent-hover) ${progress}%, rgba(255,255,255,0.13) ${progress}%, rgba(255,255,255,0.13) 100%)`,
        }}
      />
      <div className="mt-1.5 flex justify-between font-mono text-[10.5px] tabular-nums text-text-muted">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(total)}</span>
      </div>
    </div>
  );

  const transport = (size: "md" | "lg") => {
    const big = size === "lg";
    return (
      <div className={`flex items-center justify-center ${big ? "gap-5" : "gap-4"}`}>
        <button type="button" className="icon-button" data-active={shuffle} onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle}>
          <Shuffle size={big ? 19 : 18} />
        </button>
        <button
          type="button"
          className={`icon-button ${big ? "h-12 w-12" : "h-11 w-11"}`}
          onClick={prev}
          aria-label="Previous track"
        >
          <SkipBack size={big ? 24 : 22} fill="currentColor" />
        </button>
        <button
          type="button"
          className={`play-fab ${big ? "h-[66px] w-[66px]" : "h-14 w-14"}`}
          onClick={toggle}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? <Pause size={big ? 25 : 22} fill="currentColor" /> : <Play size={big ? 25 : 22} fill="currentColor" className="translate-x-[1px]" />}
        </button>
        <button
          type="button"
          className={`icon-button ${big ? "h-12 w-12" : "h-11 w-11"}`}
          onClick={next}
          aria-label="Next track"
        >
          <SkipForward size={big ? 24 : 22} fill="currentColor" />
        </button>
        <button type="button" className="icon-button" data-active={repeat} onClick={toggleRepeat} aria-label="Repeat" aria-pressed={repeat}>
          <Repeat2 size={big ? 19 : 18} />
        </button>
      </div>
    );
  };

  const errorBanner = error ? (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-[10px] border border-danger/30 bg-danger/[0.08] px-3 py-2">
      <p className="min-w-0 flex-1 truncate text-[11.5px] text-danger">{error}</p>
      <button type="button" className="text-[11px] text-accent-hover" onClick={clearError}>
        Dismiss
      </button>
    </div>
  ) : null;

  if (mobile) {
    return (
      <div className="now-playing-mobile relative flex h-full flex-col overflow-hidden bg-ink-0">
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30" aria-hidden="true">
          {backdrop ? <img src={backdrop} alt="" className="h-full w-full scale-125 object-cover blur-[64px]" /> : null}
          <div className="absolute inset-0 bg-gradient-to-b from-ink-0/40 via-ink-0/85 to-ink-0" />
        </div>

        <div className="safe-top relative z-10" />
        <div className="now-playing-mobile-header relative z-10 flex items-center justify-between px-3 py-2">
          <button type="button" className="icon-button mobile-touch" onClick={onClose ?? (() => navigate("home"))} aria-label="Close player">
            <ChevronDown size={24} strokeWidth={1.8} />
          </button>
          <div className="flex flex-col items-center">
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-text-muted">Playing from</p>
            <p className="text-[11.5px] font-medium text-text-primary">Your queue</p>
          </div>
          <button type="button" className="icon-button mobile-touch" onClick={() => navigate("queue")} aria-label="Open queue">
            <ListMusic size={20} strokeWidth={1.8} />
          </button>
        </div>

        <div className="now-playing-mobile-content app-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-6 pb-8">
          {errorBanner}

          <div className="mx-auto mt-3 w-full max-w-[340px]">
            <Cover track={currentTrack} size="large" className="now-playing-cover aspect-square w-full shadow-[0_28px_60px_-30px_rgba(0,0,0,0.95)]" rounded="rounded-[18px]" />
          </div>

          <div className="mt-6 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.035em]">{currentTrack.title}</h1>
              <button
                type="button"
                className="mt-1 max-w-full truncate text-left text-[13.5px] text-text-secondary"
                onClick={() => navigate("artist", currentTrack.artist.slug)}
              >
                {artistName(currentTrack)}
              </button>
            </div>
            <button
              type="button"
              className="icon-button mobile-touch"
              data-active={liked}
              onClick={() => toggleFavorite(currentTrack)}
              aria-label={liked ? "Remove from favorites" : "Add to favorites"}
            >
              <Heart size={21} fill={liked ? "currentColor" : "none"} />
            </button>
          </div>

          <div className="mt-5">{seekBar}</div>
          <div className="mt-3">{transport("lg")}</div>

          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              className="icon-button mobile-touch"
              onClick={() => void startDownload(currentTrack)}
              disabled={download?.status === "done" || download?.status === "downloading"}
              aria-label="Download track"
              data-active={download?.status === "done"}
            >
              <CloudDownload size={19} />
            </button>
            <span className="text-[10.5px] text-text-muted">
              {currentTrack.is_preview ? "30-second preview" : "Full stream"} · {formatTime(total)}
            </span>
            <button type="button" className="icon-button mobile-touch" onClick={() => navigate("equalizer")} aria-label="Open equalizer">
              <SlidersHorizontal size={19} />
            </button>
          </div>

          <div className="mt-7">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-text-muted">Up next</h2>
              <button type="button" className="text-[11.5px] text-text-secondary" onClick={() => navigate("queue")}>
                Queue · {queue.length}
              </button>
            </div>
            {upcoming.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-border-subtle px-3 py-4 text-[11.5px] leading-relaxed text-text-muted">
                Nothing else queued. Pick another track to keep going.
              </p>
            ) : (
              <ul className="flex flex-col">
                {upcoming.slice(0, 5).map((track, index) => (
                  <li key={`${track.id}-${index}`}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 rounded-[10px] py-2 text-left active:bg-white/[0.05]"
                      onClick={() => play(track, queue)}
                    >
                      <Cover track={track} size="thumbnail" className="h-10 w-10 shrink-0" rounded="rounded-[7px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium">{track.title}</span>
                        <span className="block truncate text-[11px] text-text-muted">{track.artist.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-text-muted">{formatTime(trackDuration(track))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="now-playing-screen screen-enter relative">
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.16]" aria-hidden="true">
        {backdrop ? (
          <img src={backdrop} alt="" className="h-full w-full scale-110 object-cover blur-3xl" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-ink-0/70 to-ink-0" />
      </div>

      <div className="relative z-10">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => navigate("home")}>
              <ArrowLeft size={14} /> Home
            </button>
            <span className="flex items-center gap-2">
              <JalebiBars active={isPlaying} />
              <span className="kicker">Now playing</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="icon-button" onClick={() => navigate("queue")} aria-label="Open queue">
              <ListMusic size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => navigate("equalizer")} aria-label="Open equalizer">
              <SlidersHorizontal size={17} />
            </button>
          </div>
        </div>

        {errorBanner}

        <div className="now-playing-grid grid gap-10 lg:grid-cols-[minmax(300px,400px)_1fr]">
          <div className="now-playing-art-column w-full max-w-[400px]">
            <Cover
              track={currentTrack}
              size="large"
              className={`now-playing-cover aspect-square w-full ${isPlaying ? "jalebi-cover" : ""}`}
              rounded="rounded-[18px]"
            />
            <div className="mt-5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.035em]">{currentTrack.title}</h1>
                <button
                  type="button"
                  className="mt-1 max-w-full truncate text-left text-[13px] text-text-secondary transition-colors hover:text-text-primary"
                  onClick={() => navigate("artist", currentTrack.artist.slug)}
                >
                  {artistName(currentTrack)}
                </button>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="icon-button"
                  data-active={liked}
                  onClick={() => toggleFavorite(currentTrack)}
                  aria-label={liked ? "Remove from favorites" : "Add to favorites"}
                >
                  <Heart size={18} fill={liked ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void startDownload(currentTrack)}
                  disabled={download?.status === "done" || download?.status === "downloading"}
                  aria-label="Download track"
                >
                  <CloudDownload size={18} />
                </button>
              </div>
            </div>

            <div className="mt-5">{seekBar}</div>
            <div className="mt-4">{transport("md")}</div>

            <div className="mt-4 flex items-center gap-3">
              <button type="button" className="icon-button h-8 w-8" onClick={toggleMute} aria-label="Mute">
                <Volume2 size={15} className={muted ? "text-text-muted" : ""} />
              </button>
              <input
                type="range"
                className="range w-40"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Volume"
                style={{
                  background: `linear-gradient(to right, var(--accent-hover) 0%, var(--accent-hover) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) 100%)`,
                }}
              />
              <span className="w-8 font-mono text-[10.5px] tabular-nums text-text-muted">{Math.round(volume * 100)}%</span>
            </div>
          </div>

          <div className="space-y-4">
            <section className="now-playing-panel rounded-[14px] border border-border-subtle bg-ink-2 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="kicker">Up next</p>
                <button type="button" className="text-[11.5px] text-text-secondary transition-colors hover:text-text-primary" onClick={() => navigate("queue")}>
                  Full queue ({queue.length})
                </button>
              </div>
              {upcoming.length === 0 ? (
                <p className="px-1 py-2 text-[12px] text-text-secondary">Nothing else in the queue. Pick a track to keep going.</p>
              ) : (
                <ul className="flex flex-col">
                  {upcoming.slice(0, 7).map((track, index) => (
                    <li key={`${track.id}-${index}`}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-[9px] px-1.5 py-1.5 text-left transition-colors duration-150 hover:bg-white/[0.05]"
                        onClick={() => play(track, queue)}
                      >
                        <span className="w-4 shrink-0 font-mono text-[10px] text-text-muted">{index + 1}</span>
                        <Cover track={track} size="thumbnail" className="h-9 w-9 shrink-0" rounded="rounded-[6px]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium">{track.title}</span>
                          <span className="block truncate text-[10.5px] text-text-muted">{track.artist.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-text-muted">{formatTime(trackDuration(track))}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[14px] border border-border-subtle bg-ink-2 p-4">
              <p className="kicker mb-2">About this track</p>
              <p className="text-[12px] leading-relaxed text-text-secondary">
                {currentTrack.artist.is_verified ? "Verified artist on TapSeda. " : ""}
                {currentTrack.play_count?.toLocaleString() ?? "—"} plays and{" "}
                {currentTrack.like_count?.toLocaleString() ?? "—"} likes on the public catalogue.
                {currentTrack.release_date_shamsi ? ` Released ${currentTrack.release_date_shamsi}.` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={() => navigate("artist", currentTrack.artist.slug)}>
                  Artist
                </button>
                <button type="button" className="btn" onClick={() => navigate("album", currentTrack.slug)}>
                  Release
                </button>
                <button type="button" className="btn" onClick={() => navigate("equalizer")}>
                  Equalizer
                </button>
              </div>
            </section>

            <div className="now-playing-queue-meta flex items-center justify-between rounded-[12px] border border-border-subtle px-4 py-3 text-[11.5px] text-text-secondary">
              <span>
                {queue.length} in queue · {formatLongTime(queue.reduce((sum, track) => sum + trackDuration(track), 0))}
              </span>
              <JalebiBars active={isPlaying} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
