import { useState } from "react";
import {
  ListMusic,
  PanelRight,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import { artistName, formatTime, trackCover, trackDuration } from "../types";
import JalebiBars from "./JalebiBars";

interface PlayerBarProps {
  panelOpen: boolean;
  onTogglePanel: () => void;
}

export default function PlayerBar({ panelOpen, onTogglePanel }: PlayerBarProps) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    queue,
    error,
    toggle,
    seek,
    setVolume,
    next,
    prev,
    toggleShuffle,
    toggleRepeat,
    clearError,
  } = usePlayer();
  const [brokenCover, setBrokenCover] = useState(false);
  const cover = currentTrack ? trackCover(currentTrack, "thumbnail") : null;
  const total = duration || (currentTrack ? trackDuration(currentTrack) : 0);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <footer className="relative z-10 flex h-[90px] shrink-0 items-center gap-5 border-t border-border-strong bg-bg-surface px-5">
      {error ? (
        <div className="absolute bottom-[96px] left-1/2 z-40 flex max-w-[560px] -translate-x-1/2 items-center gap-3 rounded-lg border border-danger/50 bg-bg-elevated px-4 py-3 shadow-xl">
          <span className="text-[12px] text-danger">{error}</span>
          <button type="button" className="icon-button h-6 w-6" onClick={clearError} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <div className="flex w-[280px] min-w-0 items-center gap-3">
        {currentTrack ? (
          <>
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-bg-elevated">
              {cover && !brokenCover ? (
                <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setBrokenCover(true)} />
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13px] font-semibold">
                <JalebiBars active={isPlaying} />
                <span className="truncate">{currentTrack.title}</span>
              </p>
              <p className="truncate text-[12px] text-text-secondary">{artistName(currentTrack)}</p>
            </div>
          </>
        ) : (
          <p className="text-[12px] text-text-secondary">Nothing playing — pick a track.</p>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={`icon-button ${shuffle ? "text-accent" : ""}`}
            onClick={toggleShuffle}
            aria-label="Shuffle"
          >
            <Shuffle size={15} />
          </button>
          <button type="button" className="icon-button" onClick={prev} aria-label="Previous track">
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-hover hover:shadow-glow disabled:opacity-40"
            onClick={toggle}
            disabled={!currentTrack}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button" onClick={next} aria-label="Next track">
            <SkipForward size={17} fill="currentColor" />
          </button>
          <button
            type="button"
            className={`icon-button ${repeat ? "text-accent" : ""}`}
            onClick={toggleRepeat}
            aria-label="Repeat"
          >
            <Repeat2 size={15} />
          </button>
        </div>
        <div className="flex w-full max-w-[520px] items-center gap-3">
          <span className="w-9 text-right font-mono text-[11px] text-text-muted">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="range flex-1"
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
          <span className="w-9 font-mono text-[11px] text-text-muted">{formatTime(total)}</span>
        </div>
      </div>

      <div className="flex w-[220px] items-center justify-end gap-3">
        <Volume2 size={16} className="text-text-secondary" />
        <input
          type="range"
          className="range w-[100px]"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          aria-label="Volume"
          style={{
            background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${volume * 100}%, var(--bg-hover) ${volume * 100}%, var(--bg-hover) 100%)`,
          }}
        />
        <span className="flex items-center gap-1 text-[11px] text-text-muted">
          <ListMusic size={15} /> {queue.length}
        </span>
        <button
          type="button"
          className={`icon-button ${panelOpen ? "text-accent" : ""}`}
          onClick={onTogglePanel}
          aria-label="Now playing panel"
        >
          <PanelRight size={16} />
        </button>
      </div>
    </footer>
  );
}
