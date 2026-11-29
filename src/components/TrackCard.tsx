import { useState } from "react";
import { Music2, Play } from "lucide-react";
import { artistName, formatTime, trackCover, trackDuration } from "../types";
import type { Track } from "../types";

interface TrackCardProps {
  track: Track;
  active: boolean;
  onPlay: () => void;
  compact?: boolean;
}

export default function TrackCard({ track, active, onPlay, compact = false }: TrackCardProps) {
  const [broken, setBroken] = useState(false);
  const cover = trackCover(track, "medium");
  const size = compact ? 120 : 140;

  return (
    <button
      type="button"
      data-testid="track-row"
      className={`card group text-left ${compact ? "w-[140px] flex-none" : ""}`}
      onClick={onPlay}
      aria-label={`Play ${track.title}`}
    >
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-md bg-bg-elevated ${active ? "ring-2 ring-accent" : ""}`}
        style={{ width: size, height: size }}
      >
        {cover && !broken ? (
          <img
            src={cover}
            alt={`${track.title} cover`}
            className="h-full w-full object-cover"
            onError={() => setBroken(true)}
          />
        ) : (
          <Music2 className="text-text-muted" size={size / 3} />
        )}
        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white opacity-0 shadow-glow group-hover:opacity-100 group-focus-visible:opacity-100">
          <Play size={14} fill="currentColor" />
        </span>
      </div>
      <p className="mt-2 truncate text-[14px] font-medium text-text-primary">{track.title}</p>
      <p className="truncate text-[12px] text-text-secondary">{artistName(track)}</p>
      <p className="mt-1 font-mono text-[11px] text-text-muted">{formatTime(trackDuration(track))}</p>
    </button>
  );
}
