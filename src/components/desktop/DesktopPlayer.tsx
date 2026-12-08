import { AudioLines, Maximize2, ScrollText } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { usePlayer } from "../../context/PlayerContext";
import { LikeButton, NowPlayingIdentity, QueueButton, SeekBar, TransportControls, VolumeControl } from "../player/Transport";
import { tr } from "../../lib/i18n";

export default function DesktopPlayer() {
  const { currentTrack, error, clearError } = usePlayer();
  const { navigate } = useNav();

  return (
    <footer className="desk-player">
      <div className="flex min-w-0 w-[290px] shrink-0 items-center gap-1">
        <NowPlayingIdentity onClick={() => currentTrack && navigate("nowplaying")} />
        <LikeButton size={15} />
        {error ? (
          <button
            type="button"
            onClick={clearError}
            className="max-w-[220px] truncate rounded-[6px] border border-danger/30 bg-danger/10 px-2 py-1 text-[10.5px] text-danger"
            title={error}
          >
            {tr("Playback error — dismiss", "خطای پخش — بستن")}
          </button>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
        <TransportControls />
        <SeekBar className="w-full max-w-[620px]" />
      </div>

      <div className="flex w-[290px] shrink-0 items-center justify-end gap-1">
        <button
          type="button"
          className="desk-icon-btn"
          onClick={() => navigate("lyrics")}
          aria-label={tr("Lyrics", "متن آهنگ")}
          title={tr("Lyrics", "متن آهنگ")}
        >
          <ScrollText size={16} />
        </button>
        <button
          type="button"
          className="desk-icon-btn"
          onClick={() => navigate("equalizer")}
          aria-label={tr("Equalizer", "اکولایزر")}
          title={tr("Equalizer", "اکولایزر")}
        >
          <AudioLines size={16} />
        </button>
        <QueueButton />
        <span className="desk-player-sep mx-1" aria-hidden="true" />
        <VolumeControl />
        <button
          type="button"
          className="desk-icon-btn ml-0.5"
          onClick={() => navigate("nowplaying")}
          aria-label={tr("Full player", "پخش‌کننده‌ی کامل")}
          title={tr("Full player", "پخش‌کننده‌ی کامل")}
        >
          <Maximize2 size={15} />
        </button>
      </div>
    </footer>
  );
}
