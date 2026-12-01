import { useState } from "react";
import {
  ArrowLeft,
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
  X,
} from "lucide-react";
import JalebiBars from "../components/JalebiBars";
import { Cover } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { artistName, formatTime, formatLongTime, trackCover, trackDuration } from "../types";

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
  const [broken, setBroken] = useState(false);

  if (!currentTrack) {
    return (
      <div className={`screen-enter flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center ${mobile ? "px-6" : ""}`}>
        {onClose ? (
          <button type="button" className="icon-button absolute left-4 top-4" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        ) : null}
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-soft text-accent-hover">
          <Music2 size={32} />
        </span>
        <h1 className="text-[24px] font-bold tracking-[-0.03em]">Nothing playing</h1>
        <p className="max-w-sm text-[13px] text-text-secondary">Pick a track from home, search or your favorites to open the now playing view.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
          Browse music
        </button>
      </div>
    );
  }

  const cover = trackCover(currentTrack, "large");
  const total = duration || trackDuration(currentTrack);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const liked = isFavorite(currentTrack.id);
  const download = downloadFor(currentTrack.id);
  const position = queue.findIndex((track) => track.id === currentTrack.id);
  const upcoming = position >= 0 ? queue.slice(position + 1) : queue;

  const body = (
    <div className={`screen-enter relative ${mobile ? "min-h-screen overflow-y-auto pb-8" : ""}`}>
      {cover && !broken ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.18]">
          <img src={cover} alt="" className="h-full w-full scale-110 object-cover blur-3xl" onError={() => setBroken(true)} />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-bg-base/70 to-bg-base" />
        </div>
      ) : null}

      <div className={`relative z-10 ${mobile ? "px-5 pt-5" : ""}`}>
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onClose ? (
              <button type="button" className="icon-button mobile-touch" onClick={onClose} aria-label="Close now playing">
                <X size={20} />
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => navigate("home")}>
                <ArrowLeft size={14} /> Home
              </button>
            )}
            <div className="flex items-center gap-2">
              <JalebiBars active={isPlaying} />
              <span className="eyebrow">Now playing</span>
            </div>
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

        {error ? (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3">
            <p className="text-[11.5px] text-danger">{error}</p>
            <button type="button" className="text-[11px] text-accent-hover" onClick={clearError}>
              Dismiss
            </button>
          </div>
        ) : null}

        <div className={`grid gap-8 ${mobile ? "" : "lg:grid-cols-[minmax(320px,440px)_1fr]"}`}>
          <div className="mx-auto w-full max-w-[440px]">
            <Cover
              track={currentTrack}
              size="large"
              className={`aspect-square w-full ${isPlaying ? "jalebi-cover" : ""}`}
              rounded="rounded-[28px]"
            />
            <div className="mt-5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate text-[24px] font-bold leading-tight tracking-[-0.03em]">{currentTrack.title}</h1>
                <button
                  type="button"
                  className="mt-1 truncate text-[13px] text-text-secondary hover:text-accent-hover hover:underline"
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

            <div className="mt-5">
              <input
                type="range"
                className="range h-1.5 w-full"
                min={0}
                max={total || 0}
                step={0.1}
                value={Math.min(currentTime, total || 0)}
                onChange={(event) => seek(Number(event.target.value))}
                aria-label="Seek"
                style={{
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${progress}%, rgba(255,255,255,0.1) ${progress}%, rgba(255,255,255,0.1) 100%)`,
                }}
              />
              <div className="mt-1 flex justify-between font-mono text-[10.5px] text-text-muted">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(total)}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4">
              <button type="button" className="icon-button" data-active={shuffle} onClick={toggleShuffle} aria-label="Shuffle">
                <Shuffle size={18} />
              </button>
              <button type="button" className="icon-button h-11 w-11" onClick={prev} aria-label="Previous track">
                <SkipBack size={22} fill="currentColor" />
              </button>
              <button
                type="button"
                className="play-fab h-[64px] w-[64px]"
                onClick={toggle}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
              </button>
              <button type="button" className="icon-button h-11 w-11" onClick={next} aria-label="Next track">
                <SkipForward size={22} fill="currentColor" />
              </button>
              <button type="button" className="icon-button" data-active={repeat} onClick={toggleRepeat} aria-label="Repeat">
                <Repeat2 size={18} />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center gap-3">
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
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.1) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.1) 100%)`,
                }}
              />
              <span className="w-8 font-mono text-[10.5px] text-text-muted">{Math.round(volume * 100)}%</span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="glass-panel p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="eyebrow">Up next</p>
                <button type="button" className="text-[11.5px] text-accent-hover hover:underline" onClick={() => navigate("queue")}>
                  Full queue ({queue.length})
                </button>
              </div>
              {upcoming.length === 0 ? (
                <p className="text-[12px] text-text-secondary">Nothing else in the queue. Pick a track to keep going.</p>
              ) : (
                <div className="space-y-1">
                  {upcoming.slice(0, mobile ? 4 : 7).map((track, index) => (
                    <button
                      key={`${track.id}-${index}`}
                      type="button"
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/[0.05]"
                      onClick={() => play(track, queue)}
                    >
                      <span className="w-4 font-mono text-[10px] text-text-muted">{index + 1}</span>
                      <Cover track={track} size="thumbnail" className="h-9 w-9 shrink-0" rounded="rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px]">{track.title}</span>
                        <span className="block truncate text-[10.5px] text-text-muted">{track.artist.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-text-muted">{formatTime(trackDuration(track))}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel p-5">
              <p className="eyebrow mb-2">About this track</p>
              <p className="text-[12px] leading-relaxed text-text-secondary">
                {currentTrack.artist.is_verified ? "Verified artist on TapSeda. " : ""}
                {currentTrack.play_count.toLocaleString()} plays and {currentTrack.like_count.toLocaleString()} likes on the
                public catalogue.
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
                  EQ
                </button>
              </div>
            </div>

            <div className="glass-soft flex items-center justify-between p-4 text-[11.5px] text-text-secondary">
              <span>{queue.length} in queue · {formatLongTime(queue.reduce((sum, track) => sum + trackDuration(track), 0))}</span>
              <JalebiBars active={isPlaying} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (mobile) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-bg-base" role="dialog" aria-modal="true">
        {body}
      </div>
    );
  }

  return body;
}
