import { ChevronUp, ListMusic, Pause, Play, Volume2 } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { usePlayer } from "../../context/PlayerContext";
import { NowPlayingIdentity, QueueButton, SeekBar, TransportControls } from "../player/Transport";
import { tr } from "../../lib/i18n";

/**
 * Fixed web player. Desktop browsers get the full transport; narrow browser
 * windows collapse to a one-tap mini player instead of squeezing five controls
 * into a phone width.
 */
export default function WebPlayer() {
  const { currentTrack, isPlaying, toggle, volume, muted, setVolume, toggleMute } = usePlayer();
  const { navigate } = useNav();

  return (
    <div className="web-player">
      <div className="web-wrap flex h-full items-center gap-3 sm:gap-4">
        <div className="flex min-w-0 flex-1 basis-[30%] items-center">
          <NowPlayingIdentity compact onClick={() => currentTrack && navigate("nowplaying")} />
        </div>

        <div className="hidden flex-1 basis-[40%] flex-col items-center gap-1 sm:flex">
          <TransportControls size="sm" />
          <SeekBar className="w-full max-w-[520px]" />
        </div>

        <div className="flex flex-1 basis-[30%] items-center justify-end gap-1">
          <button
            type="button"
            className="play-fab h-10 w-10 sm:hidden"
            onClick={() => (currentTrack ? toggle() : navigate("browse"))}
            aria-label={currentTrack ? (isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")) : tr("Browse music", "کاوش موسیقی")}
          >
            {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <div className="hidden items-center gap-1 sm:flex">
            <QueueButton />
            <button
              type="button"
              className="icon-button"
              onClick={() => navigate("nowplaying")}
              aria-label={tr("Open player", "باز کردن پخش‌کننده")}
              title={tr("Open player", "باز کردن پخش‌کننده")}
            >
              <ChevronUp size={16} />
            </button>
            <button type="button" className="icon-button" onClick={toggleMute} aria-label={muted ? tr("Unmute", "باصدا کن") : tr("Mute", "بی‌صدا کن")}>
              <Volume2 size={16} className={muted ? "text-text-muted" : ""} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="range w-[78px]"
              aria-label={tr("Volume", "صدا")}
              style={{
                background: `linear-gradient(90deg, var(--accent-hover) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) ${(muted ? 0 : volume) * 100}%)`,
              }}
            />
          </div>
          <button
            type="button"
            className="icon-button sm:hidden"
            onClick={() => navigate("queue")}
            aria-label={tr("Open queue", "باز کردن صف پخش")}
          >
            <ListMusic size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
