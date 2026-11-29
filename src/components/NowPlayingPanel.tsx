import { useState } from "react";
import { Music2, X } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import JalebiBars from "./JalebiBars";
import { artistName, trackCover } from "../types";

export default function NowPlayingPanel({ onClose }: { onClose: () => void }) {
  const { currentTrack, isPlaying, queue, play } = usePlayer();
  const [brokenCover, setBrokenCover] = useState(false);
  const cover = currentTrack ? trackCover(currentTrack, "large") : null;
  const position = currentTrack ? queue.findIndex((track) => track.id === currentTrack.id) : -1;
  const upcoming = position >= 0 ? queue.slice(position + 1) : queue;

  return (
    <aside className="now-playing-panel flex w-[340px] shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-bg-elevated p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <JalebiBars active={isPlaying} />
          <p className="text-[11px] uppercase tracking-[0.08em] text-text-muted">Now playing</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close panel">
          <X size={16} />
        </button>
      </div>

      {currentTrack ? (
        <>
          <div
            className="jalebi-cover mt-5 flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-bg-surface"
            data-playing={isPlaying}
          >
            {cover && !brokenCover ? (
              <img
                src={cover}
                alt={`${currentTrack.title} cover`}
                className="h-full w-full object-cover"
                onError={() => setBrokenCover(true)}
              />
            ) : (
              <Music2 size={64} className="text-text-muted" />
            )}
          </div>
          <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.02em]">{currentTrack.title}</h2>
          <p className="mt-1 text-[13px] text-text-secondary">{artistName(currentTrack)}</p>

          <div className="mt-7 border-t border-border-subtle pt-5">
            <p className="text-[11px] uppercase tracking-[0.08em] text-text-muted">About the artist</p>
            <p className="mt-2 text-[12px] leading-relaxed text-text-secondary">
              {currentTrack.artist.name}
              {currentTrack.artist.is_verified ? " · verified artist" : ""}. Browse more music from TapSeda in the
              search view.
            </p>
          </div>

          <div className="mt-7 border-t border-border-subtle pt-5">
            <p className="text-[11px] uppercase tracking-[0.08em] text-text-muted">Next in queue</p>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-[12px] text-text-secondary">Nothing else queued.</p>
            ) : (
              <div className="mt-2 space-y-1">
                {upcoming.slice(0, 8).map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-bg-hover"
                    onClick={() => play(track, queue)}
                  >
                    <img src={trackCover(track, "thumbnail") ?? ""} alt="" className="h-9 w-9 rounded object-cover" />
                    <span className="min-w-0 flex-1 truncate text-[12px]">{track.title}</span>
                    <span className="truncate text-[11px] text-text-secondary">{track.artist.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="mt-6 text-[13px] text-text-secondary">Select a track to see its details here.</p>
      )}
    </aside>
  );
}
