import { Pause, Play, SkipForward } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { usePlayer, usePlayerTime } from "../../context/PlayerContext";
import { artistName, formatTime, trackDuration, trackTitle } from "../../types";
import { Cover } from "../ui";
import { tr } from "../../lib/i18n";

/**
 * Compact persistent player. Tapping the artwork or the title opens the
 * full-screen Now Playing layer; transport stays on the bar.
 */
export default function MobileMiniPlayer() {
  const { currentTrack, isPlaying, toggle, next, error } = usePlayer();
  const { currentTime, duration } = usePlayerTime();
  const { navigate } = useNav();

  if (!currentTrack) return null;

  const total = duration || trackDuration(currentTrack);
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <div className="relative border-t border-border-subtle bg-ink-2">
      <div className="absolute left-0 right-0 top-0 h-[2px] bg-white/[0.08]" aria-hidden="true">
        {/* scaleX instead of an animated width: width transitions force a
            layout pass on every `timeupdate`, transform stays on the compositor. */}
        <div
          className="mini-progress-fill h-full origin-left bg-accent-hover transition-transform duration-200 ease-linear"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      <div className="flex h-[62px] items-center gap-2 pl-3 pr-1">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          onClick={() => navigate("nowplaying")}
          aria-label={tr("Open now playing", "باز کردن در حال پخش")}
        >
          <Cover track={currentTrack} size="thumbnail" className="h-11 w-11 shrink-0" rounded="rounded-[9px]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-tight">{trackTitle(currentTrack)}</span>
            <span className="mt-0.5 block truncate text-[11px] leading-tight text-text-secondary">
              {error ? (
                <span className="text-danger">{tr("Playback error", "خطای پخش")}</span>
              ) : (
                `${artistName(currentTrack)} · ${formatTime(currentTime)} / ${formatTime(total)}`
              )}
            </span>
          </span>
        </button>

        <button
          type="button"
          className="icon-button mobile-touch"
          onClick={toggle}
          aria-label={isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")}
        >
          {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
        <button type="button" className="icon-button mobile-touch mr-0.5" onClick={next} aria-label={tr("Next track", "آهنگ بعدی")}>
          <SkipForward size={19} fill="currentColor" />
        </button>
      </div>
    </div>
  );
}
