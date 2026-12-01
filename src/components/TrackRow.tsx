import { useEffect, useRef, useState } from "react";
import {
  CloudDownload,
  Check,
  Heart,
  ListPlus,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  SkipForward,
  Trash2,
  User,
  X,
} from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import { useNav } from "../context/NavContext";
import { useUser } from "../context/UserContext";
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
  onRemove?: () => void;
  removeLabel?: string;
}

export default function TrackRow({
  track,
  index,
  active,
  onPlay,
  mobile = false,
  onRemove,
  removeLabel = "Remove",
}: TrackRowProps) {
  const { isPlaying, toggle, enqueue, playNext } = usePlayer();
  const { isFavorite, toggleFavorite, downloadFor, startDownload, settings } = useUser();
  const { navigate } = useNav();
  const [menuOpen, setMenuOpen] = useState(false);
  const [details, setDetails] = useState<Track | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [brokenCover, setBrokenCover] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const cover = trackCover(track, "thumbnail");
  const liked = isFavorite(track.id);
  const download = downloadFor(track.id);
  const downloaded = download?.status === "done";

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const openDetails = async () => {
    setMenuOpen(false);
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(true);
    try {
      setDetails(track.source !== "tapseda" || track.stream_url ? track : await getTrack(track.slug));
    } catch (error) {
      setDetailsError(error instanceof Error ? error.message : "Could not load details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const run = (action: () => void) => {
    action();
    setMenuOpen(false);
  };

  return (
    <>
      <div
        className={`track-row group ${mobile ? "h-[68px] grid-cols-[40px_46px_1fr_auto] px-2" : ""}`}
        data-testid="track-row"
        data-active={active}
      >
        <button
          type="button"
          className={`icon-button ${mobile ? "mobile-touch" : ""}`}
          onClick={active ? toggle : onPlay}
          aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        >
          {active && isPlaying ? (
            <Pause size={14} fill="currentColor" className="text-accent-hover" />
          ) : (
            <>
              <span className={`font-mono text-[11px] text-text-muted ${mobile ? "hidden" : "group-hover:hidden"}`}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <Play size={14} fill="currentColor" className={`text-accent-hover ${mobile ? "" : "hidden group-hover:block"}`} />
            </>
          )}
        </button>

        <div className="art-frame flex h-10 w-10 items-center justify-center rounded-lg">
          {cover && !brokenCover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBrokenCover(true)} />
          ) : (
            <Music2 size={16} className="text-text-muted" />
          )}
        </div>

        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-text-primary">{track.title}</p>
          <button
            type="button"
            className="max-w-full truncate text-left text-[11px] text-text-secondary hover:text-accent-hover hover:underline"
            onClick={() => navigate("artist", track.artist.slug)}
          >
            {artistName(track)}
          </button>
        </div>

        <div className="flex items-center justify-end gap-0.5">
          {track.is_preview && settings.showExplicit ? <span className="badge badge-neutral mr-1">30s</span> : null}
          {downloaded ? <Check size={13} className="mr-1 text-success" aria-label="Downloaded" /> : null}
          <span className="mr-1 hidden font-mono text-[11px] text-text-muted sm:inline">{formatTime(trackDuration(track))}</span>
          <button
            type="button"
            className={`icon-button ${mobile ? "mobile-touch" : ""}`}
            data-active={liked}
            onClick={() => toggleFavorite(track)}
            aria-label={liked ? `Remove ${track.title} from favorites` : `Add ${track.title} to favorites`}
          >
            <Heart size={15} fill={liked ? "currentColor" : "none"} />
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              className={`icon-button ${mobile ? "mobile-touch" : ""}`}
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={`More options for ${track.title}`}
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-10 z-40 w-52 overflow-hidden rounded-xl border border-border-strong bg-bg-elevated/95 p-1.5 shadow-2xl backdrop-blur-xl">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => playNext(track))}
                >
                  <SkipForward size={14} /> Play next
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => enqueue(track))}
                >
                  <ListPlus size={14} /> Add to queue
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => toggleFavorite(track))}
                >
                  <Heart size={14} fill={liked ? "currentColor" : "none"} /> {liked ? "Remove favorite" : "Add to favorites"}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover disabled:opacity-40"
                  onClick={() => run(() => void startDownload(track))}
                  disabled={downloaded || download?.status === "downloading"}
                >
                  {downloaded ? <Check size={14} /> : <CloudDownload size={14} />}
                  {downloaded ? "Saved offline" : download?.status === "downloading" ? `Downloading ${Math.round((download.progress ?? 0) * 100)}%` : "Download"}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => navigate("artist", track.artist.slug))}
                >
                  <User size={14} /> Go to artist
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => void openDetails()}
                >
                  <Music2 size={14} /> Track details
                </button>
                {onRemove ? (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12px] text-danger hover:bg-danger/10"
                    onClick={() => run(onRemove)}
                  >
                    <Trash2 size={14} /> {removeLabel}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {details || detailsLoading || detailsError ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetails(null)}
        >
          <div
            className="glass-panel w-full max-w-md p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[18px] font-semibold">{track.title}</h3>
                <p className="text-[12px] text-text-secondary">{artistName(track)}</p>
              </div>
              <button type="button" className="icon-button" onClick={() => setDetails(null)} aria-label="Close details">
                <X size={18} />
              </button>
            </div>
            {detailsLoading ? <p className="mt-5 text-[13px] text-text-secondary">Loading details...</p> : null}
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
                <dd className="font-mono">{details.play_count.toLocaleString()}</dd>
                <dt className="text-text-muted">Likes</dt>
                <dd className="font-mono">{details.like_count.toLocaleString()}</dd>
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
