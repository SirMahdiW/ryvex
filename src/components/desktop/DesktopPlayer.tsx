import { Maximize2 } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { usePlayer } from "../../context/PlayerContext";
import { NowPlayingIdentity, QueueButton, SeekBar, TransportControls, VolumeControl } from "../player/Transport";
import { tr } from "../../lib/i18n";

export default function DesktopPlayer() {
  const { currentTrack, error, clearError } = usePlayer();
  const { navigate } = useNav();

  return (
    <footer className="app-player">
      <div className="flex min-w-0 flex-1 basis-1/3 items-center gap-2">
        <NowPlayingIdentity onClick={() => currentTrack && navigate("nowplaying")} />
        {error ? (
          <button
            type="button"
            onClick={clearError}
            className="max-w-[180px] truncate rounded-[6px] border border-danger/30 bg-danger/10 px-2 py-1 text-[10.5px] text-danger"
            title={error}
          >
            {tr("Playback error — dismiss", "خطای پخش — ببند")}
          </button>
        ) : null}
      </div>

      <div className="flex w-full max-w-[560px] flex-1 basis-1/3 flex-col items-center gap-1.5">
        <TransportControls />
        <SeekBar className="w-full" />
      </div>

      <div className="flex flex-1 basis-1/3 items-center justify-end gap-2">
        <QueueButton />
        <button
          type="button"
          className="icon-button"
          onClick={() => navigate("nowplaying")}
          aria-label={tr("Full player", "پخش‌کننده‌ی کامل")}
          title={tr("Full player", "پخش‌کننده‌ی کامل")}
        >
          <Maximize2 size={15} />
        </button>
        <VolumeControl />
      </div>
    </footer>
  );
}
