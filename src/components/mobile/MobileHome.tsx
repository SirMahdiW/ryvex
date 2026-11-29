import { AlertCircle, RefreshCw } from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import type { AppData } from "../../types";
import TrackCard from "../TrackCard";
import TrackRow from "../TrackRow";

type MobileTab = "home" | "search" | "library";

export default function MobileHome({ data, tab }: { data: AppData; tab: MobileTab }) {
  const { queue, currentTrack, play } = usePlayer();

  if (tab === "library") {
    return (
      <main className="px-4 py-5">
        <h2 className="section-title">Your library</h2>
        <p className="mt-3 text-[12px] text-text-secondary">Tracks you queued in this session.</p>
        <div className="mt-4 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
          {queue.length === 0 ? (
            <p className="p-4 text-[13px] text-text-secondary">Nothing queued yet. Tap a track to start playing.</p>
          ) : (
            queue.map((track, index) => (
              <TrackRow
                key={track.id}
                track={track}
                index={index}
                queue={queue}
                active={currentTrack?.id === track.id}
                onPlay={() => play(track, queue)}
                mobile
              />
            ))
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 py-5">
      {data.error ? (
        <div role="alert" className="mb-5 rounded-lg border border-danger/40 bg-danger/10 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 shrink-0 text-danger" size={16} />
            <p className="text-[12px]">{data.error}</p>
          </div>
          <button
            type="button"
            className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-accent"
            onClick={data.refresh}
          >
            <RefreshCw size={13} /> Try again
          </button>
        </div>
      ) : null}

      <h2 className="section-title">Hot right now</h2>
      <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3">
        {data.hotTracks.map((track) => (
          <div key={track.id} className="snap-start">
            <TrackCard
              track={track}
              active={currentTrack?.id === track.id}
              onPlay={() => play(track, data.hotTracks)}
              compact
            />
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-[18px] font-semibold">All tracks</h2>
      <div className="mt-3 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
        {data.hotTracks.map((track, index) => (
          <TrackRow
            key={track.id}
            track={track}
            index={index}
            queue={data.hotTracks}
            active={currentTrack?.id === track.id}
            onPlay={() => play(track, data.hotTracks)}
            mobile
          />
        ))}
      </div>
      {data.loading ? <p className="mt-4 text-[12px] text-text-secondary">Loading tracks…</p> : null}
    </main>
  );
}
