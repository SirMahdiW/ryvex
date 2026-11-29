import { useState } from "react";
import type { TouchEvent } from "react";
import { Music2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, X } from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { artistName, formatTime, trackCover, trackDuration } from "../../types";
import JalebiBars from "../JalebiBars";

export default function MobileFullPlayer({ onClose }: { onClose: () => void }) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    error,
    toggle,
    seek,
    next,
    prev,
    toggleShuffle,
    toggleRepeat,
    clearError,
  } = usePlayer();
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [brokenCover, setBrokenCover] = useState(false);
  const cover = currentTrack ? trackCover(currentTrack, "large") : null;
  const total = duration || (currentTrack ? trackDuration(currentTrack) : 0);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  const onTouchStart = (event: TouchEvent) => setTouchStart(event.touches[0]?.clientY ?? null);
  const onTouchEnd = (event: TouchEvent) => {
    if (touchStart === null) return;
    const end = event.changedTouches[0]?.clientY ?? touchStart;
    if (end - touchStart > 90) onClose();
    setTouchStart(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-bg-base"
      role="dialog"
      aria-modal="true"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <button type="button" className="icon-button mobile-touch" onClick={onClose} aria-label="Close player">
          <X size={22} />
        </button>
        <div className="flex items-center gap-2">
          <JalebiBars active={isPlaying} />
          <p className="text-[10px] uppercase tracking-[0.08em] text-text-muted">Now playing</p>
        </div>
        <span className="w-[70px]" />
      </div>

      <div className="flex flex-1 flex-col items-center px-6 pb-10">
        <div
          className="jalebi-cover mt-3 flex aspect-square w-full max-w-[360px] items-center justify-center overflow-hidden rounded-xl bg-bg-elevated"
          data-playing={isPlaying}
        >
          {cover && !brokenCover ? (
            <img
              src={cover}
              alt={`${currentTrack?.title ?? "Track"} cover`}
              className="h-full w-full object-cover"
              onError={() => setBrokenCover(true)}
            />
          ) : (
            <Music2 size={88} className="text-text-muted" />
          )}
        </div>

        <h2 className="mt-6 text-center text-[20px] font-semibold">{currentTrack?.title ?? "Nothing playing"}</h2>
        <p className="mt-1 text-center text-[14px] text-text-secondary">
          {currentTrack ? artistName(currentTrack) : "Pick a track from Home or Search"}
        </p>

        {error ? (
          <div className="mt-4 flex w-full items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger/10 p-3">
            <p className="text-[11px] text-danger">{error}</p>
            <button type="button" className="text-[11px] text-accent" onClick={clearError}>
              Dismiss
            </button>
          </div>
        ) : null}

        <div className="mt-8 flex h-8 w-full items-center">
          <input
            type="range"
            className="range w-full"
            min={0}
            max={total || 0}
            step={0.1}
            value={Math.min(currentTime, total || 0)}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Seek"
            style={{
              background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${progress}%, var(--bg-hover) ${progress}%, var(--bg-hover) 100%)`,
            }}
          />
        </div>
        <div className="flex w-full justify-between font-mono text-[11px] text-text-muted">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(total)}</span>
        </div>

        <div className="mt-8 flex w-full items-center justify-center gap-5">
          <button
            type="button"
            className={`icon-button mobile-touch ${shuffle ? "text-accent" : ""}`}
            onClick={toggleShuffle}
            aria-label="Shuffle"
          >
            <Shuffle size={20} />
          </button>
          <button type="button" className="icon-button mobile-touch" onClick={prev} aria-label="Previous">
            <SkipBack size={26} fill="currentColor" />
          </button>
          <button
            type="button"
            className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-hover hover:shadow-glow disabled:opacity-40"
            onClick={toggle}
            disabled={!currentTrack}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button mobile-touch" onClick={next} aria-label="Next">
            <SkipForward size={26} fill="currentColor" />
          </button>
          <button
            type="button"
            className={`icon-button mobile-touch ${repeat ? "text-accent" : ""}`}
            onClick={toggleRepeat}
            aria-label="Repeat"
          >
            <Repeat2 size={20} />
          </button>
        </div>
        <p className="mt-8 text-[11px] text-text-muted">Swipe down to close</p>
      </div>
    </div>
  );
}
