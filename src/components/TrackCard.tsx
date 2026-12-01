import { useState } from "react";
import { Heart, Music2, Pause, Play } from "lucide-react";
import { useUser } from "../context/UserContext";
import { artistName, trackCover, trackDuration } from "../types";
import type { Track } from "../types";
import { formatTime } from "../types";

interface TrackCardProps {
  track: Track;
  active: boolean;
  playing?: boolean;
  onPlay: () => void;
  compact?: boolean;
}

export default function TrackCard({ track, active, playing = false, onPlay, compact = false }: TrackCardProps) {
  const [broken, setBroken] = useState(false);
  const { isFavorite, toggleFavorite, settings } = useUser();
  const cover = trackCover(track, "medium");
  const liked = isFavorite(track.id);
  const width = compact ? 148 : 176;

  return (
    <div className="card group" style={{ width, flexBasis: width }}>
      <div className="art-frame relative aspect-square w-full">
        <button type="button" onClick={onPlay} className="absolute inset-0 z-10" aria-label={`Play ${track.title}`} />
        {cover && !broken ? (
          <img
            src={cover}
            alt={`${track.title} cover`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            loading="lazy"
            onError={() => setBroken(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent/20 to-bg-deep">
            <Music2 className="text-text-muted" size={40} />
          </div>
        )}
        <span
          className={`absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full text-white shadow-lg transition-all ${
            active ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          }`}
          style={{ background: "linear-gradient(145deg, var(--accent), var(--accent-2))" }}
        >
          {active && playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            toggleFavorite(track);
          }}
          className={`absolute left-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition-opacity ${
            liked ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          }`}
          aria-label={liked ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart size={14} fill={liked ? "currentColor" : "none"} className={liked ? "text-accent-2" : ""} />
        </button>
        {track.is_preview && settings.showExplicit ? (
          <span className="absolute right-3 top-3 z-20 rounded-full bg-black/45 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white backdrop-blur">
            30s preview
          </span>
        ) : null}
      </div>
      <p className="mt-3 truncate text-[13.5px] font-semibold text-text-primary">{track.title}</p>
      <p className="truncate text-[11.5px] text-text-secondary">{artistName(track)}</p>
      <p className="mt-1 font-mono text-[10.5px] text-text-muted">{formatTime(trackDuration(track))}</p>
    </div>
  );
}
