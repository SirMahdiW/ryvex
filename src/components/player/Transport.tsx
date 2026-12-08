import { Heart, ListMusic, Music2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import { usePlayer, usePlayerTime } from "../../context/PlayerContext";
import { useUser } from "../../context/UserContext";
import { useNav } from "../../context/NavContext";
import { formatTime, trackTitle } from "../../types";
import { Cover } from "../ui";
import JalebiBars from "../JalebiBars";
import { localized, tr } from "../../lib/i18n";

export function TransportControls({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const { isPlaying, toggle, next, prev, shuffle, repeat, toggleShuffle, toggleRepeat } = usePlayer();
  const button = size === "lg" ? 40 : size === "sm" ? 30 : 34;
  const play = size === "lg" ? 52 : size === "sm" ? 38 : 42;
  const icon = size === "lg" ? 19 : 16;
  return (
    <div className="flex items-center justify-center gap-1.5">
      <button
        type="button"
        className="icon-button"
        data-active={shuffle}
        onClick={toggleShuffle}
        aria-label={tr("Shuffle", "پخش تصادفی")}
        aria-pressed={shuffle}
        style={{ width: button, height: button }}
      >
        <Shuffle size={icon - 1} />
      </button>
      <button type="button" className="icon-button" onClick={prev} aria-label={tr("Previous track", "آهنگ قبلی")} style={{ width: button, height: button }}>
        <SkipBack size={icon} fill="currentColor" />
      </button>
      <button
        type="button"
        className="play-fab"
        onClick={toggle}
        aria-label={isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")}
        style={{ width: play, height: play }}
      >
        {isPlaying ? <Pause size={size === "lg" ? 20 : 16} fill="currentColor" /> : <Play size={size === "lg" ? 20 : 16} fill="currentColor" className="translate-x-[1px]" />}
      </button>
      <button type="button" className="icon-button" onClick={next} aria-label={tr("Next track", "آهنگ بعدی")} style={{ width: button, height: button }}>
        <SkipForward size={icon} fill="currentColor" />
      </button>
      <button
        type="button"
        className="icon-button"
        data-active={repeat !== "off"}
        data-mode={repeat}
        onClick={toggleRepeat}
        aria-label={tr("Repeat", "تکرار")}
        aria-pressed={repeat !== "off"}
        style={{ width: button, height: button }}
      >
        {repeat === "one" ? <Repeat1 size={icon - 1} /> : <Repeat size={icon - 1} />}
      </button>
    </div>
  );
}

export function SeekBar({ className = "" }: { className?: string }) {
  const { seek } = usePlayer();
  const { currentTime, duration } = usePlayerTime();
  const total = duration || 0;
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="w-9 shrink-0 text-right font-mono text-[10px] tabular-nums text-text-muted">{formatTime(currentTime)}</span>
      <input
        type="range"
        min={0}
        max={Math.max(1, total)}
        step={0.5}
        value={Math.min(currentTime, total || 1)}
        onChange={(event) => seek(Number(event.target.value))}
        className="range w-full"
        aria-label={tr("Seek", "جابه‌جایی زمان")}
        style={{
          background: `linear-gradient(90deg, var(--accent-hover) ${total ? (currentTime / total) * 100 : 0}%, rgba(255,255,255,0.13) ${total ? (currentTime / total) * 100 : 0}%)`,
        }}
      />
      <span className="w-9 shrink-0 font-mono text-[10px] tabular-nums text-text-muted">{formatTime(total)}</span>
    </div>
  );
}

export function VolumeControl({ className = "" }: { className?: string }) {
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const Icon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button type="button" className="icon-button h-8 w-8" onClick={toggleMute} aria-label={muted ? tr("Unmute", "باصدا کن") : tr("Mute", "بی‌صدا کن")}>
        <Icon size={16} />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={muted ? 0 : volume}
        onChange={(event) => setVolume(Number(event.target.value))}
        className="range w-[92px]"
        aria-label={tr("Volume", "صدا")}
        style={{
          background: `linear-gradient(90deg, var(--accent-hover) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) ${(muted ? 0 : volume) * 100}%)`,
        }}
      />
    </div>
  );
}

export function QueueButton() {
  const { navigate } = useNav();
  const { queue } = usePlayer();
  return (
    <button type="button" className="icon-button" onClick={() => navigate("queue")} aria-label={tr(`Queue, ${queue.length} tracks`, `صف پخش، ${queue.length} آهنگ`)} title={tr("Queue", "صف پخش")}>
      <ListMusic size={16} />
    </button>
  );
}

export function LikeButton({ size = 16 }: { size?: number }) {
  const { currentTrack } = usePlayer();
  const { isFavorite, toggleFavorite } = useUser();
  if (!currentTrack) return null;
  const liked = isFavorite(currentTrack.id);
  return (
    <button
      type="button"
      className="icon-button h-8 w-8"
      data-active={liked}
      onClick={() => toggleFavorite(currentTrack)}
      aria-label={liked ? tr("Remove from favorites", "حذف از موردعلاقه‌ها") : tr("Add to favorites", "افزودن به موردعلاقه‌ها")}
      aria-pressed={liked}
    >
      <Heart size={size} fill={liked ? "currentColor" : "none"} />
    </button>
  );
}

export function NowPlayingIdentity({ compact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  const { currentTrack, isPlaying } = usePlayer();
  const content = currentTrack ? (
    <>
      <div className="relative shrink-0">
        <Cover
          track={currentTrack}
          size="thumbnail"
          className={compact ? "h-10 w-10" : "h-12 w-12"}
          rounded="rounded-[8px]"
        />
        {isPlaying ? (
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-black/40 bg-accent">
            <JalebiBars active className="scale-[0.55]" />
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-medium text-text-primary">{trackTitle(currentTrack)}</p>
        <p className="truncate text-[11px] text-text-muted">{localized(currentTrack.artist.name, currentTrack.artist.farsi_name)}</p>
      </div>
    </>
  ) : (
    <>
      <div
        className={`${compact ? "h-10 w-10" : "h-12 w-12"} flex shrink-0 items-center justify-center rounded-[8px] border border-border-subtle bg-white/[0.02] text-text-muted`}
      >
        <Music2 size={16} strokeWidth={1.6} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-medium text-text-secondary">{tr("Nothing is playing", "چیزی در حال پخش نیست")}</p>
        <p className="truncate text-[11px] text-text-muted">{tr("Pick a track", "یک آهنگ انتخاب کن")}</p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={tr("Open now playing", "باز کردن در حال پخش")}>
        {content}
      </button>
    );
  }
  return <div className="flex min-w-0 flex-1 items-center gap-3">{content}</div>;
}
