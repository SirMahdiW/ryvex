import { useState } from "react";
import { CloudDownload, Heart, Loader2, Pause, Play, RotateCcw, Shuffle, Trash2, WifiOff } from "lucide-react";
import TrackCard from "../components/TrackCard";
import TrackRow from "../components/TrackRow";
import { EmptyState, ProgressBar, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { formatBytes } from "../lib/format";
import { localized, tr } from "../lib/i18n";
import { trackTitle } from "../types";

export function FavoritesScreen({ mobile = false }: { mobile?: boolean }) {
  const { favorites, toggleFavorite } = useUser();
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const { navigate } = useNav();

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("Popular tracks", "آهنگ‌های محبوب")}
        title={tr("Favorites", "علاقه‌مندی‌ها")}
        subtitle={tr(`${favorites.length} tracks you marked with a heart. Saved on this device.`, `${favorites.length} آهنگ که با قلب نشان کرده‌اید. روی همین دستگاه ذخیره می‌شود.`)}
        actions={
          favorites.length > 0 ? (
            <>
              <button type="button" className="btn" onClick={toggleShuffle} data-active={shuffle}>
                <Shuffle size={14} /> {tr("Shuffle", "پخش تصادفی")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (currentTrack && favorites.some((track) => track.id === currentTrack.id)) toggle();
                  else play(favorites[0], favorites);
                }}
              >
                {currentTrack && isPlaying && favorites.some((track) => track.id === currentTrack.id) ? (
                  <Pause size={14} fill="currentColor" />
                ) : (
                  <Play size={14} fill="currentColor" />
                )}
                {tr("Play all", "پخش همه")}
              </button>
            </>
          ) : null
        }
      />

      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={tr("No favorites yet", "هنوز علاقه‌مندی‌ای ندارید")}
          body={tr("Tap the heart on any track — here, in search or in the player — to add it to this collection.", "قلب روی هر آهنگی را بزنید — همین‌جا، در جستجو یا در پخش‌کننده — تا به این مجموعه اضافه شود.")}
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
              {tr("Find music", "پیدا کردن موسیقی")}
            </button>
          }
        />
      ) : mobile ? (
        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
          {favorites.map((track, index) => (
            <TrackRow
              key={track.id}
              track={track}
              index={index}
              queue={favorites}
              active={currentTrack?.id === track.id}
              onPlay={() => play(track, favorites)}
              mobile
              onRemove={() => toggleFavorite(track)}
              removeLabel={tr("Remove from favorites", "حذف از علاقه‌مندی‌ها")}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {favorites.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                active={currentTrack?.id === track.id}
                playing={isPlaying}
                onPlay={() => play(track, favorites)}
              />
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
            {favorites.map((track, index) => (
              <TrackRow
                key={`row-${track.id}`}
                track={track}
                index={index}
                queue={favorites}
                active={currentTrack?.id === track.id}
                onPlay={() => play(track, favorites)}
                onRemove={() => toggleFavorite(track)}
                removeLabel={tr("Remove from favorites", "حذف از علاقه‌مندی‌ها")}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function DownloadsScreen({ mobile = false }: { mobile?: boolean }) {
  const { downloads, removeDownload, retryDownload, downloadedBytes } = useUser();
  const { play, currentTrack, isPlaying, toggle } = usePlayer();
  const { navigate } = useNav();
  const [filter, setFilter] = useState<"all" | "done" | "active">("all");

  const done = downloads.filter((entry) => entry.status === "done");
  const active = downloads.filter((entry) => entry.status === "downloading" || entry.status === "queued");
  const failed = downloads.filter((entry) => entry.status === "error");
  const shown = filter === "done" ? done : filter === "active" ? [...active, ...failed] : downloads;
  const playable = done.map((entry) => entry.track);

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("Listen offline", "شنیدن آفلاین")}
        title={tr("Downloads", "دانلودها")}
        subtitle={tr("Saved tracks play without an internet connection. On desktop the file is written to the app data folder; in the browser it stays in IndexedDB.", "آهنگ‌های ذخیره‌شده بدون نیاز به اینترنت پخش می‌شوند. در نسخه دسکتاپ فایل در پوشه داده‌های برنامه نوشته می‌شود و در مرورگر داخل IndexedDB می‌ماند.")}
        actions={
          done.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (currentTrack && playable.some((track) => track.id === currentTrack.id)) toggle();
                else play(playable[0], playable);
              }}
            >
              {currentTrack && isPlaying && playable.some((track) => track.id === currentTrack.id) ? (
                <Pause size={14} fill="currentColor" />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              {tr("Play offline", "پخش آفلاین")}
            </button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            { label: tr("Saved", "ذخیره‌شده"), value: `${done.length}`, hint: tr("Ready for offline", "آماده برای آفلاین") },
            { label: tr("Storage", "فضای ذخیره‌سازی"), value: formatBytes(downloadedBytes), hint: tr("On this device", "روی این دستگاه") },
            { label: tr("In progress", "در حال انجام"), value: `${active.length}`, hint: tr("Downloading", "در حال دانلود") },
            {
              label: tr("Failed", "ناموفق"),
              value: `${failed.length}`,
              hint: failed.length > 0 ? tr("Tap to review", "برای بررسی بزنید") : tr("Nothing failed", "موردی ناموفق نیست"),
              onClick: failed.length > 0 ? () => setFilter("active") : undefined,
            },
          ] as { label: string; value: string; hint: string; onClick?: () => void }[]
        ).map((stat) => {
          const body = (
            <>
              <p className="text-[10px] uppercase tracking-[0.16em] text-text-muted">{stat.label}</p>
              <p className="mt-1 text-[21px] font-semibold tracking-[-0.02em]">{stat.value}</p>
              <p className="text-[11px] text-text-secondary">{stat.hint}</p>
            </>
          );
          // The "Failed" card promises a tap, so it has to be a real button.
          return stat.onClick ? (
            <button
              key={stat.label}
              type="button"
              className="glass-soft px-4 py-3 text-left transition-colors hover:bg-ink-4"
              onClick={stat.onClick}
            >
              {body}
            </button>
          ) : (
            <div key={stat.label} className="glass-soft px-4 py-3">
              {body}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg">
          {[
            { value: "all" as const, label: tr(`All (${downloads.length})`, `همه (${downloads.length})`) },
            { value: "done" as const, label: tr(`Saved (${done.length})`, `ذخیره‌شده (${done.length})`) },
            { value: "active" as const, label: tr(`Active (${active.length + failed.length})`, `فعال (${active.length + failed.length})`) },
          ].map((option) => (
            <button key={option.value} type="button" data-active={filter === option.value} onClick={() => setFilter(option.value)}>
              {option.label}
            </button>
          ))}
        </div>
        {done.length > 0 ? (
          <button
            type="button"
            className="text-[12px] text-text-secondary hover:text-danger"
            onClick={() => done.forEach((entry) => removeDownload(entry.track.id))}
          >
            {tr("Remove all downloads", "حذف همه دانلودها")}
          </button>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={CloudDownload}
          title={downloads.length === 0 ? tr("Nothing downloaded yet", "هنوز چیزی دانلود نشده") : tr("Nothing in this filter", "در این فیلتر چیزی نیست")}
          body={tr("Open any track's menu and choose Download. Saved tracks stay available even without a connection.", "منوی هر آهنگی را باز کنید و «دانلود» را انتخاب کنید. آهنگ‌های ذخیره‌شده حتی با قطع اتصال در دسترس می‌مانند.")}
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
              {tr("Browse tracks", "مرور آهنگ‌ها")}
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {shown.map((entry) => (
            <div key={entry.track.id} className="glass-panel p-4">
              <div className="flex items-center gap-4">
                <div className="art-frame h-14 w-14 shrink-0 rounded-xl">
                  {entry.track.cover_thumbnail_url ? (
                    <img src={entry.track.cover_thumbnail_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/[0.05]">
                      <CloudDownload size={18} className="text-text-muted" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{trackTitle(entry.track)}</p>
                  <p className="truncate text-[11.5px] text-text-secondary">{entry.track.artist ? localized(entry.track.artist.name, entry.track.artist.farsi_name) : ""}</p>
                  <div className="mt-2 flex items-center gap-2">
                    {entry.status === "done" ? (
                      <>
                        <span className="badge">{tr("Saved", "ذخیره‌شده")}</span>
                        <span className="text-[10.5px] text-text-muted">{formatBytes(entry.sizeBytes)}</span>
                      </>
                    ) : entry.status === "downloading" ? (
                      <>
                        <Loader2 size={12} className="animate-spin text-accent-hover" />
                        <span className="text-[10.5px] text-text-secondary">{Math.round(entry.progress * 100)}%</span>
                      </>
                    ) : entry.status === "error" ? (
                      <>
                        <WifiOff size={12} className="text-danger" />
                        <span className="truncate text-[10.5px] text-danger">{entry.error ?? tr("The download failed.", "دانلود ناموفق بود.")}</span>
                      </>
                    ) : (
                      <span className="text-[10.5px] text-text-muted">{tr("Queued", "در صف")}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {entry.status === "done" ? (
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => play(entry.track, playable)}
                      aria-label={tr(`Play ${trackTitle(entry.track)}`, `پخش ${trackTitle(entry.track)}`)}
                    >
                      <Play size={16} fill="currentColor" />
                    </button>
                  ) : null}
                  {entry.status === "error" ? (
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void retryDownload(entry.track)}
                      aria-label={tr(`Try ${trackTitle(entry.track)} again`, `تلاش دوباره برای ${trackTitle(entry.track)}`)}
                    >
                      <RotateCcw size={15} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="icon-button hover:text-danger"
                    onClick={() => removeDownload(entry.track.id)}
                    aria-label={tr(`Remove ${trackTitle(entry.track)} download`, `حذف دانلود ${trackTitle(entry.track)}`)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              {entry.status === "downloading" ? (
                <div className="mt-3">
                  <ProgressBar value={entry.progress} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {mobile && done.length > 0 ? (
        <p className="text-[11.5px] text-text-muted">{tr("Press and hold a saved track's menu to delete it from disk.", "برای حذف از دیسک، منوی آهنگ ذخیره‌شده را نگه دارید.")}</p>
      ) : null}
    </div>
  );
}
