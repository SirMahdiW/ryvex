import { useState } from "react";
import { Music2, Pause, Play } from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { artistName, trackCover } from "../../types";

export default function MobileMiniPlayer({ onExpand }: { onExpand: () => void }) {
  const { currentTrack, isPlaying, toggle, error } = usePlayer();
  const [brokenCover, setBrokenCover] = useState(false);

  if (!currentTrack) {
    return (
      <div className="flex h-16 items-center border-t border-border-strong bg-bg-surface px-4 text-[12px] text-text-muted">
        Nothing playing — pick a track.
      </div>
    );
  }

  const cover = trackCover(currentTrack, "thumbnail");

  return (
    <div className="flex h-16 items-center gap-3 border-t border-border-strong bg-bg-surface px-3">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onExpand}>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-bg-elevated">
          {cover && !brokenCover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setBrokenCover(true)} />
          ) : (
            <Music2 size={18} className="text-text-muted" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium">{currentTrack.title}</p>
          <p className="truncate text-[11px] text-text-secondary">{artistName(currentTrack)}</p>
          {error ? <p className="truncate text-[10px] text-danger">Playback error</p> : null}
        </div>
      </button>
      <button
        type="button"
        className="icon-button mobile-touch"
        onClick={toggle}
        aria-label={isPlaying ? "Pause" : "Play"}
      >
        {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
      </button>
    </div>
  );
}
