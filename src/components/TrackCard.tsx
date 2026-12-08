import { useState } from "react";
import { Heart, Music2, Pause, Play } from "lucide-react";
import { useUser } from "../context/UserContext";
import { artistName, formatTime, trackCover, trackDuration, trackTitle } from "../types";
import type { Track } from "../types";
import { tr } from "../lib/i18n";

interface TrackCardProps {
  track: Track;
  active: boolean;
  playing?: boolean;
  onPlay: () => void;
  compact?: boolean;
}

/**
 * Artwork-first tile. Width comes from the parent grid or shelf so the same
 * component works in the desktop rail, the web shelf and the phone carousel.
 */
export default function TrackCard({ track, active, playing = false, onPlay, compact = false }: TrackCardProps) {
  const [broken, setBroken] = useState(false);
  const { isFavorite, toggleFavorite, settings } = useUser();
  const cover = trackCover(track, "medium");
  const liked = isFavorite(track.id);

  return (
    <div className="card group min-w-0" data-active={active}>
      <div className="art-frame relative aspect-square w-full">
        <button type="button" onClick={onPlay} className="absolute inset-0 z-10" aria-label={tr(`Play ${trackTitle(track)}`, `پخش ${trackTitle(track)}`)} />
        {cover && !broken ? (
          <img
            src={cover}
            alt={tr(`${trackTitle(track)} cover`, `کاور ${trackTitle(track)}`)}
            className="h-full w-full object-cover transition-transform duration-[420ms] ease-out group-hover:scale-[1.035]"
            loading="lazy"
            onError={() => setBroken(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-ink-4">
            <Music2 className="text-text-muted" size={compact ? 24 : 32} strokeWidth={1.4} />
          </div>
        )}

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onPlay();
          }}
          aria-label={active && playing ? tr(`Pause ${trackTitle(track)}`, `توقف ${trackTitle(track)}`) : tr(`Play ${trackTitle(track)}`, `پخش ${trackTitle(track)}`)}
          className={`play-fab absolute bottom-2.5 right-2.5 z-20 flex items-center justify-center rounded-full transition-all duration-200 ease-out ${
            compact ? "h-9 w-9" : "h-10 w-10"
          } ${active ? "opacity-100" : "translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}
        >
          {active && playing ? (
            <Pause size={compact ? 14 : 15} fill="currentColor" />
          ) : (
            <Play size={compact ? 14 : 15} fill="currentColor" className="translate-x-[1px]" />
          )}
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            toggleFavorite(track);
          }}
          className={`absolute left-2.5 top-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm track-card-favorite transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100`}
          aria-label={liked ? tr(`Remove ${trackTitle(track)} from favorites`, `حذف ${trackTitle(track)} از موردعلاقه‌ها`) : tr(`Add ${trackTitle(track)} to favorites`, `افزودن ${trackTitle(track)} به موردعلاقه‌ها`)}
        >
          <Heart size={13} fill={liked ? "currentColor" : "none"} className={liked ? "text-accent" : ""} />
        </button>

        {track.is_preview && settings.showExplicit ? (
          <span className="absolute right-2.5 top-2.5 z-20 rounded-[5px] bg-black/55 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-white/90 backdrop-blur-sm">
            30s
          </span>
        ) : null}
      </div>

      <div className="mt-3 min-w-0">
        <p className={`flex items-center gap-1.5 truncate font-bold text-text-primary ${compact ? "text-[13px]" : "text-[14.5px]"}`}>
          {liked ? <Heart size={11} className="shrink-0 text-accent" fill="currentColor" aria-label={tr("In favorites", "در موردعلاقه‌ها")} /> : null}
          <span className="truncate">{trackTitle(track)}</span>
        </p>
        <div className="mt-1 flex items-baseline gap-1.5">
          <p className="min-w-0 flex-1 truncate text-[12px] text-text-secondary">{artistName(track)}</p>
          <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-text-muted">{formatTime(trackDuration(track))}</span>
        </div>
      </div>
    </div>
  );
}
