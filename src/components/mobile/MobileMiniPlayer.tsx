import { useState } from "react";
import { Music2, Pause, Play, SkipForward } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { usePlayer } from "../../context/PlayerContext";
import { artistName, formatTime, trackCover, trackDuration } from "../../types";

export default function MobileMiniPlayer() {
  const { currentTrack, isPlaying, toggle, next, error, currentTime, duration } = usePlayer();
  const { navigate } = useNav();
  const [brokenCover, setBrokenCover] = useState(false);

  if (!currentTrack) {
    return (
      <div className="flex h-[60px] items-center gap-3 border-t border-border-strong bg-bg-elevated px-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.05]">
          <Music2 size={16} className="text-text-muted" />
        </span>
        <p className="text-[11.5px] text-text-muted">Nothing playing — pick a track.</p>
      </div>
    );
  }

  const cover = trackCover(currentTrack, "thumbnail");
  const total = duration || trackDuration(currentTrack);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <div data-region="mini-player" className="relative border-t border-border-strong bg-bg-elevated">
      <div className="absolute left-0 top-0 h-[2px] w-full bg-white/10">
        <div className="h-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${progress}%` }} />
      </div>
      <div className="flex h-[58px] items-center gap-3 px-3">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => navigate("nowplaying")}>
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-bg-elevated">
            {cover && !brokenCover ? (
              <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setBrokenCover(true)} />
            ) : (
              <span className="flex h-full w-full items-center justify-center">
                <Music2 size={16} className="text-text-muted" />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold">{currentTrack.title}</p>
            <p className="truncate text-[10.5px] text-text-secondary">
              {error ? <span className="text-danger">Playback error</span> : `${artistName(currentTrack)} · ${formatTime(currentTime)} / ${formatTime(total)}`}
            </p>
          </div>
        </button>
        <button type="button" className="icon-button mobile-touch" onClick={toggle} aria-label={isPlaying ? "Pause" : "Play"}>
          {isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <button type="button" className="icon-button mobile-touch" onClick={next} aria-label="Next track">
          <SkipForward size={18} fill="currentColor" />
        </button>
      </div>
    </div>
  );
}
