import { Music2, X } from "lucide-react";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import JalebiBars from "./JalebiBars";
import { Cover } from "./ui";
import { artistName, formatTime, trackDuration } from "../types";

export default function NowPlayingPanel({ onClose }: { onClose: () => void }) {
  const { currentTrack, isPlaying, queue, play } = usePlayer();
  const { navigate } = useNav();
  const position = currentTrack ? queue.findIndex((track) => track.id === currentTrack.id) : -1;
  const upcoming = position >= 0 ? queue.slice(position + 1) : queue;

  return (
    <aside className="now-playing-panel flex w-[348px] shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-bg-elevated/60 p-5 backdrop-blur-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <JalebiBars active={isPlaying} />
          <p className="eyebrow">Now playing</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close panel">
          <X size={16} />
        </button>
      </div>

      {currentTrack ? (
        <>
          <Cover track={currentTrack} size="large" className="mt-5 aspect-square w-full" rounded="rounded-2xl" />
          <button
            type="button"
            className="mt-5 truncate text-left text-[20px] font-semibold tracking-[-0.02em] hover:underline"
            onClick={() => navigate("nowplaying")}
          >
            {currentTrack.title}
          </button>
          <button
            type="button"
            className="mt-0.5 truncate text-left text-[12.5px] text-text-secondary hover:text-text-primary hover:underline"
            onClick={() => navigate("artist", currentTrack.artist.slug)}
          >
            {artistName(currentTrack)}
          </button>

          <div className="mt-6 rounded-2xl border border-border-subtle bg-white/[0.03] p-4">
            <p className="eyebrow mb-2">Up next</p>
            {upcoming.length === 0 ? (
              <p className="text-[12px] text-text-secondary">Nothing else queued.</p>
            ) : (
              <div className="space-y-1">
                {upcoming.slice(0, 6).map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-white/[0.06]"
                    onClick={() => play(track, queue)}
                  >
                    <Cover track={track} size="thumbnail" className="h-8 w-8 shrink-0" rounded="rounded-md" />
                    <span className="min-w-0 flex-1 truncate text-[11.5px]">{track.title}</span>
                    <span className="font-mono text-[9.5px] text-text-muted">{formatTime(trackDuration(track))}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button type="button" className="btn mt-4 w-full" onClick={() => navigate("nowplaying")}>
            <Music2 size={14} /> Open full player
          </button>
        </>
      ) : (
        <p className="mt-6 text-[13px] text-text-secondary">Select a track to see it here.</p>
      )}
    </aside>
  );
}
