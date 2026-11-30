import { useState } from "react";
import { ListPlus, MoreHorizontal, Music2, Pause, Play, X } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import { getTrack } from "../lib/dataClient";
import { artistName, formatTime, trackCover, trackDuration } from "../types";
import type { Track } from "../types";

interface TrackRowProps {
  track: Track;
  index: number;
  queue: Track[];
  active: boolean;
  onPlay: () => void;
  mobile?: boolean;
}

export default function TrackRow({ track, index, queue, active, onPlay, mobile = false }: TrackRowProps) {
  const { isPlaying, toggle, enqueue } = usePlayer();
  const [menuOpen, setMenuOpen] = useState(false);
  const [details, setDetails] = useState<Track | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [brokenCover, setBrokenCover] = useState(false);
  const cover = trackCover(track, "thumbnail");

  const openDetails = async () => {
    setMenuOpen(false);
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(true);
    try {
      // Preview/local rows are self-contained; only TapSeda slugs have detail endpoints.
      setDetails(track.source !== "tapseda" || track.stream_url ? track : await getTrack(track.slug));
    } catch (error) {
      setDetailsError(error instanceof Error ? error.message : "Could not load details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <>
      <div className={`track-row ${mobile ? "h-16 grid-cols-[44px_44px_1fr_44px] px-2" : ""}`} data-testid="track-row" data-active={active}>
        <button
          type="button"
          className={`icon-button group-hover:opacity-100 ${mobile ? "mobile-touch" : ""}`}
          onClick={active ? toggle : onPlay}
          aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        >
          {active && isPlaying ? (
            <Pause size={14} fill="currentColor" className="text-accent" />
          ) : (
            <>
              <span className={`font-mono text-[11px] text-text-muted ${mobile ? "hidden" : "group-hover:hidden"}`}>
                {index + 1}
              </span>
              <Play size={14} fill="currentColor" className={`text-accent ${mobile ? "" : "hidden group-hover:block"}`} />
            </>
          )}
        </button>
        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded bg-bg-elevated">
          {cover && !brokenCover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setBrokenCover(true)} />
          ) : (
            <Music2 size={16} className="text-text-muted" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-text-primary">{track.title}</p>
          <p className="truncate text-[11px] text-text-secondary">{artistName(track)}</p>
        </div>
        <div className="flex items-center justify-end gap-1">
          <span className="font-mono text-[11px] text-text-muted">{formatTime(trackDuration(track))}</span>
          {track.is_preview ? (
            <span className="rounded border border-accent/40 px-1.5 py-0.5 font-mono text-[9px] uppercase text-accent" title="Free API preview, about 30 seconds">
              30s
            </span>
          ) : null}
          <div className="relative">
            <button
              type="button"
              className={`icon-button ${mobile ? "mobile-touch" : ""}`}
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={`More options for ${track.title}`}
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-9 z-30 w-44 rounded-md border border-border-strong bg-bg-elevated p-1 shadow-xl">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => {
                    enqueue(track);
                    setMenuOpen(false);
                  }}
                >
                  <ListPlus size={14} /> Add to queue
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => void openDetails()}
                >
                  <Music2 size={14} /> View details
                </button>
                <p className="px-3 pb-1 pt-1 text-[10px] text-text-muted">{queue.length} in queue</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {details || detailsLoading || detailsError ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-border-strong bg-bg-elevated p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[18px] font-semibold">{track.title}</h3>
                <p className="text-[12px] text-text-secondary">{artistName(track)}</p>
              </div>
              <button type="button" className="icon-button" onClick={() => setDetails(null)} aria-label="Close details">
                <X size={18} />
              </button>
            </div>
            {detailsLoading ? <p className="mt-5 text-[13px] text-text-secondary">Loading details…</p> : null}
            {detailsError ? <p className="mt-5 text-[13px] text-danger">{detailsError}</p> : null}
            {details ? (
              <dl className="mt-5 grid grid-cols-2 gap-3 text-[12px]">
                <dt className="text-text-muted">Farsi title</dt>
                <dd>{details.farsi_title ?? "—"}</dd>
                <dt className="text-text-muted">Duration</dt>
                <dd className="font-mono">{formatTime(trackDuration(details))}</dd>
                <dt className="text-text-muted">Released</dt>
                <dd>{details.release_date_shamsi ?? details.release_date ?? "—"}</dd>
                <dt className="text-text-muted">Plays</dt>
                <dd className="font-mono">{details.play_count}</dd>
                <dt className="text-text-muted">Likes</dt>
                <dd className="font-mono">{details.like_count}</dd>
                <dt className="text-text-muted">Slug</dt>
                <dd className="truncate font-mono">{details.slug}</dd>
                <dt className="text-text-muted">Source</dt>
                <dd>{details.source}</dd>
                {details.external_url ? (
                  <>
                    <dt className="text-text-muted">Origin</dt>
                    <dd className="truncate">
                      <a className="text-accent hover:underline" href={details.external_url} target="_blank" rel="noreferrer">
                        Open page
                      </a>
                    </dd>
                  </>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
