import { useState } from "react";
import {
  ChevronUp,
  Heart,
  ListMusic,
  PanelRight,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { artistName, formatTime, trackCover, trackDuration } from "../types";
import JalebiBars from "./JalebiBars";

export default function PlayerBar({
  panelOpen,
  onTogglePanel,
}: {
  panelOpen: boolean;
  onTogglePanel: () => void;
}) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    queue,
    error,
    toggle,
    seek,
    setVolume,
    toggleMute,
    next,
    prev,
    toggleShuffle,
    toggleRepeat,
    clearError,
  } = usePlayer();
  const { isFavorite, toggleFavorite } = useUser();
  const { navigate } = useNav();
  const [brokenCover, setBrokenCover] = useState(false);
  const cover = currentTrack ? trackCover(currentTrack, "thumbnail") : null;
  const total = duration || (currentTrack ? trackDuration(currentTrack) : 0);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const liked = currentTrack ? isFavorite(currentTrack.id) : false;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <footer data-region="player-bar" className="player-bar relative z-20 flex h-[88px] shrink-0 items-center gap-4 px-4">
      {error ? (
        <div className="absolute bottom-[96px] left-1/2 z-40 flex max-w-[560px] -translate-x-1/2 items-center gap-3 rounded-xl border border-danger/50 bg-bg-elevated px-4 py-3 shadow-xl">
          <span className="text-[12px] text-danger">{error}</span>
          <button type="button" className="icon-button h-6 w-6" onClick={clearError} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <div className="flex w-[268px] min-w-0 items-center gap-3">
        {currentTrack ? (
          <>
            <button
              type="button"
              className="jalebi-cover h-[54px] w-[54px] shrink-0 overflow-hidden rounded-xl bg-bg-elevated"
              data-playing={isPlaying}
              onClick={() => navigate("nowplaying")}
              aria-label="Open now playing"
            >
              {cover && !brokenCover ? (
                <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setBrokenCover(true)} />
              ) : null}
            </button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold">
                <JalebiBars active={isPlaying} />
                <button type="button" className="min-w-0 truncate text-left hover:underline" onClick={() => navigate("nowplaying")}>
                  {currentTrack.title}
                </button>
              </p>
              <button
                type="button"
                className="block max-w-full truncate text-left text-[11px] text-text-secondary hover:text-text-primary hover:underline"
                onClick={() => navigate("artist", currentTrack.artist.slug)}
              >
                {artistName(currentTrack)}
              </button>
            </div>
            <button
              type="button"
              className="icon-button h-8 w-8"
              data-active={liked}
              onClick={() => toggleFavorite(currentTrack)}
              aria-label={liked ? "Remove from favorites" : "Add to favorites"}
            >
              <Heart size={15} fill={liked ? "currentColor" : "none"} />
            </button>
          </>
        ) : (
          <p className="text-[12px] text-text-secondary">Nothing playing — pick a track.</p>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
        <div className="flex items-center gap-2">
          <button type="button" className="icon-button h-8 w-8" data-active={shuffle} onClick={toggleShuffle} aria-label="Shuffle">
            <Shuffle size={15} />
          </button>
          <button type="button" className="icon-button h-8 w-8" onClick={prev} aria-label="Previous track">
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button
            type="button"
            className="play-fab h-11 w-11 disabled:opacity-40"
            onClick={toggle}
            disabled={!currentTrack}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button h-8 w-8" onClick={next} aria-label="Next track">
            <SkipForward size={17} fill="currentColor" />
          </button>
          <button type="button" className="icon-button h-8 w-8" data-active={repeat} onClick={toggleRepeat} aria-label="Repeat">
            <Repeat2 size={15} />
          </button>
        </div>
        <div className="flex w-full max-w-[540px] items-center gap-2.5">
          <span className="w-9 text-right font-mono text-[10px] text-text-muted">{formatTime(currentTime)}</span>
          <input
            type="range"
            className="range h-1 flex-1"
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
          <span className="w-9 font-mono text-[10px] text-text-muted">{formatTime(total)}</span>
        </div>
      </div>

      <div className="flex w-[236px] items-center justify-end gap-1">
        <button type="button" className="icon-button" onClick={() => navigate("queue")} aria-label="Open queue" title="Queue">
          <ListMusic size={16} />
          <span className="ml-0.5 font-mono text-[10px] text-text-muted">{queue.length}</span>
        </button>
        <button type="button" className="icon-button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
          <VolumeIcon size={16} />
        </button>
        <input
          type="range"
          className="range w-[84px]"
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
        <button
          type="button"
          className="icon-button max-[1099px]:hidden"
          data-active={panelOpen}
          onClick={onTogglePanel}
          aria-label="Toggle now playing panel"
          title="Now playing panel"
        >
          <PanelRight size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => navigate("nowplaying")}
          aria-label="Open full now playing"
          title="Expand player"
        >
          <ChevronUp size={17} />
        </button>
      </div>
    </footer>
  );
}
