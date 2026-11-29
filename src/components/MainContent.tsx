import { AlertCircle, RefreshCw } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import type { AppData } from "../types";
import TrackCard from "./TrackCard";
import TrackRow from "./TrackRow";

export default function MainContent({ data }: { data: AppData }) {
  const { play, playingTrackId } = usePlayer();
  const tracks = data.isSearch ? data.results : data.hotTracks;

  return (
    <main className="min-h-0 flex-1 overflow-y-auto px-8 py-7">
      {data.error ? (
        <div role="alert" className="mb-6 flex items-start gap-3 rounded-lg border border-danger/40 bg-danger/10 p-4">
          <AlertCircle className="mt-0.5 shrink-0 text-danger" size={18} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-text-primary">{data.error}</p>
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-accent hover:text-accent-hover"
              onClick={data.refresh}
            >
              <RefreshCw size={13} /> Try again
            </button>
          </div>
        </div>
      ) : null}

      {data.loading ? (
        <div className="flex h-40 items-center justify-center text-[13px] text-text-secondary">Loading tracks…</div>
      ) : null}

      {data.isSearch ? (
        <section>
          <h2 className="text-[18px] font-semibold tracking-[-0.01em]">Results for “{data.query}”</h2>
          <p className="mt-1 text-[12px] text-text-secondary">{tracks.length} tracks</p>
          <div className="mt-5 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
            {tracks.map((track, index) => (
              <TrackRow
                key={track.id}
                track={track}
                index={index}
                queue={tracks}
                active={playingTrackId === track.id}
                onPlay={() => play(track, tracks)}
              />
            ))}
          </div>
          {!data.loading && tracks.length === 0 && !data.error ? (
            <p className="mt-8 text-[13px] text-text-secondary">No results for this search.</p>
          ) : null}
        </section>
      ) : (
        <section>
          <h2 className="section-title">Hot right now</h2>
          <p className="mt-3 text-[12px] text-text-secondary">Fresh tracks from TapSeda, sorted by plays.</p>
          <div className="mt-6 flex flex-wrap gap-4">
            {data.hotTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                active={playingTrackId === track.id}
                onPlay={() => play(track, data.hotTracks)}
              />
            ))}
          </div>
          {!data.loading && data.hotTracks.length === 0 && !data.error ? (
            <p className="mt-8 text-[13px] text-text-secondary">No tracks available right now.</p>
          ) : null}
        </section>
      )}
    </main>
  );
}
