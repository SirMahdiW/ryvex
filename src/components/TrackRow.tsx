import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
import { artistName, formatTime, trackCover, trackDuration, trackTitle } from "../types";
import type { Track } from "../types";
import { alternateName, num, tr } from "../lib/i18n";

interface TrackRowProps {
  track: Track;
  index: number;
  queue: Track[];
  active: boolean;
  onPlay: () => void;
  mobile?: boolean;
  table?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
}

export default function TrackRow({
  track,
  index,
  active,
  onPlay,
  mobile = false,
  table = false,
  onRemove,
  removeLabel = "Remove",
}: TrackRowProps) {
  const { isPlaying, toggle, enqueue, playNext } = usePlayer();
  const { isFavorite, toggleFavorite, downloadFor, startDownload, settings } = useUser();
  const { navigate } = useNav();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [details, setDetails] = useState<Track | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [brokenCover, setBrokenCover] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const cover = trackCover(track, "thumbnail");
  const liked = isFavorite(track.id);
  const download = downloadFor(track.id);
  const downloaded = download?.status === "done";

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    // The menu is anchored to viewport coordinates, so scrolling invalidates it.
    const onMove = () => setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = menuButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = 320;
    const above = rect.bottom + menuHeight > window.innerHeight;
    setMenuPos({
      top: above ? Math.max(8, rect.top - menuHeight) : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    setMenuOpen(true);
  };

  const openDetails = async () => {    setMenuOpen(false);
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(true);
    try {
      setDetails(track.source !== "tapseda" || track.stream_url ? track : await getTrack(track.slug));
    } catch (error) {
      setDetailsError(error instanceof Error ? error.message : tr("Could not load details.", "جزئیات بارگذاری نشد."));
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setDetails(null);
    setDetailsError(null);
    setDetailsLoading(false);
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
        data-variant={table ? "table" : undefined}
        data-active={active}
      >
        <button
          type="button"
          className={`icon-button ${mobile ? "mobile-touch" : ""}`}
          onClick={active ? toggle : onPlay}
          aria-label={active && isPlaying ? tr(`Pause ${trackTitle(track)}`, `توقف ${trackTitle(track)}`) : tr(`Play ${trackTitle(track)}`, `پخش ${trackTitle(track)}`)}
        >
          {active && isPlaying ? (
            <Pause size={14} fill="currentColor" className="text-accent-hover" />
          ) : (
            <>
              <span className={`font-mono text-[12px] text-text-muted ${mobile ? "hidden" : "group-hover:hidden"}`}>
                {index + 1}
              </span>
              <Play size={14} fill="currentColor" className={`text-text-primary ${mobile ? "" : "hidden group-hover:block"}`} />
            </>
          )}
        </button>

        <div className="art-frame flex h-10 w-10 items-center justify-center rounded-[4px]">
          {cover && !brokenCover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBrokenCover(true)} />
          ) : (
            <Music2 size={16} className="text-text-muted" />
          )}
        </div>

        <div className="min-w-0">
          <p className={`truncate text-[14px] font-normal ${active ? "text-accent" : "text-text-primary"}`}>{trackTitle(track)}</p>
          <button
            type="button"
            className="max-w-full truncate text-left text-[12px] text-text-secondary hover:text-text-primary hover:underline"
            onClick={() => navigate("artist", track.artist.slug)}
          >
            {artistName(track)}
          </button>
        </div>

        {table ? (
          <>
            <p className="hidden truncate text-[12.5px] text-text-secondary lg:block">
              {track.tags[0]?.name ?? tr("Single", "تک‌آهنگ")}
            </p>
            <p className="hidden truncate text-[12.5px] tabular-nums text-text-secondary xl:block">
              {(track.release_date_shamsi ?? track.release_date ?? "—").slice(0, 10)}
            </p>
          </>
        ) : null}

        <div className="flex items-center justify-end gap-0.5">
          {track.is_preview && settings.showExplicit ? <span className="badge badge-neutral mr-1">30s</span> : null}
          {downloaded ? <Check size={13} className="mr-1 text-success" aria-label={tr("Downloaded", "دانلود شده")} /> : null}
          <span className="mr-2 hidden font-mono text-[12px] tabular-nums text-text-secondary sm:inline">{formatTime(trackDuration(track))}</span>
          <button
            type="button"
            className={`icon-button ${mobile ? "mobile-touch" : ""} ${table && !liked ? "opacity-0 group-hover:opacity-100 focus-visible:opacity-100" : ""}`}
            data-active={liked}
            onClick={() => toggleFavorite(track)}
            aria-label={liked ? tr(`Remove ${trackTitle(track)} from favorites`, `حذف ${trackTitle(track)} از موردعلاقه‌ها`) : tr(`Add ${trackTitle(track)} to favorites`, `افزودن ${trackTitle(track)} به موردعلاقه‌ها`)}
          >
            <Heart size={16} fill={liked ? "currentColor" : "none"} />
          </button>
          <div className="relative">
            <button
              type="button"
              ref={menuButtonRef}
              className={`icon-button ${mobile ? "mobile-touch" : ""}`}
              onClick={toggleMenu}
              aria-label={tr(`More options for ${trackTitle(track)}`, `گزینه‌های بیشتر برای ${trackTitle(track)}`)}
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={16} />
            </button>
            {menuOpen && menuPos
              ? createPortal(
                  <div
                    ref={menuRef}
                    className="fixed z-50 w-56 overflow-hidden rounded-[4px] border border-white/10 bg-[#282828] p-1 shadow-2xl"
                    style={{ top: menuPos.top, right: menuPos.right }}
                  >
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => playNext(track))}
                >
                  <SkipForward size={14} /> {tr("Play next", "پخش بعدی")}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => enqueue(track))}
                >
                  <ListPlus size={14} /> {tr("Add to queue", "افزودن به صف")}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => toggleFavorite(track))}
                >
                  <Heart size={14} fill={liked ? "currentColor" : "none"} /> {liked ? tr("Remove from favorites", "حذف از موردعلاقه‌ها") : tr("Add to favorites", "افزودن به موردعلاقه‌ها")}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover disabled:opacity-40"
                  onClick={() => run(() => void startDownload(track))}
                  disabled={downloaded || download?.status === "downloading"}
                >
                  {downloaded ? <Check size={14} /> : <CloudDownload size={14} />}
                  {downloaded ? tr("Saved for offline", "ذخیره‌شده برای آفلاین") : download?.status === "downloading" ? tr(`Downloading ${Math.round((download.progress ?? 0) * 100)}%`, `در حال دانلود ${Math.round((download.progress ?? 0) * 100)}%`) : tr("Download", "دانلود")}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => run(() => navigate("artist", track.artist.slug))}
                >
                  <User size={14} /> {tr("Go to artist", "رفتن به هنرمند")}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] hover:bg-bg-hover"
                  onClick={() => void openDetails()}
                >
                  <Music2 size={14} /> {tr("Track details", "جزئیات آهنگ")}
                </button>
                {onRemove ? (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 text-left text-[12px] text-danger hover:bg-danger/10"
                    onClick={() => run(onRemove)}
                  >
                    <Trash2 size={14} /> {removeLabel}
                  </button>
                ) : null}
              </div>,
                  document.body,
                )
              : null}
          </div>
        </div>
      </div>

      {details || detailsLoading || detailsError
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              onClick={closeDetails}
            >
          <div
            className="glass-panel w-full max-w-md p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[18px] font-semibold">{trackTitle(track)}</h3>
                <p className="text-[12px] text-text-secondary">{artistName(track)}</p>
              </div>
              <button type="button" className="icon-button" onClick={closeDetails} aria-label={tr("Close details", "بستن جزئیات")}>
                <X size={18} />
              </button>
            </div>
            {detailsLoading ? <p className="mt-5 text-[13px] text-text-secondary">{tr("Loading details...", "در حال بارگذاری جزئیات...")}</p> : null}
            {detailsError ? <p className="mt-5 text-[13px] text-danger">{detailsError}</p> : null}
            {details ? (
              <dl className="mt-5 grid grid-cols-2 gap-3 text-[12px]">
                <dt className="text-text-muted">{tr("Also known as", "همچنین با نام")}</dt>
                <dd>{alternateName(details.title, details.farsi_title) ?? "—"}</dd>
                <dt className="text-text-muted">{tr("Duration", "مدت")}</dt>
                <dd className="font-mono">{formatTime(trackDuration(details))}</dd>
                <dt className="text-text-muted">{tr("Release", "انتشار")}</dt>
                <dd>{details.release_date_shamsi ?? details.release_date ?? "—"}</dd>
                <dt className="text-text-muted">{tr("Plays", "پخش‌ها")}</dt>
                <dd className="font-mono">{num(details.play_count)}</dd>
                <dt className="text-text-muted">{tr("Likes", "لایک‌ها")}</dt>
                <dd className="font-mono">{num(details.like_count)}</dd>
                <dt className="text-text-muted">{tr("Source", "منبع")}</dt>
                <dd>{details.source}</dd>
                {details.external_url ? (
                  <>
                    <dt className="text-text-muted">{tr("Primary source", "منبع اصلی")}</dt>
                    <dd className="truncate">
                      <a className="text-accent hover:underline" href={details.external_url} target="_blank" rel="noreferrer">
                        {tr("Open page", "باز کردن صفحه")}
                      </a>
                    </dd>
                  </>
                ) : null}
              </dl>
            ) : null}
          </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
