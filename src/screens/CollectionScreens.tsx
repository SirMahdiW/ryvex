import { useState } from "react";
import { CloudDownload, Heart, Loader2, Pause, Play, RotateCcw, Shuffle, Trash2, WifiOff } from "lucide-react";
import TrackCard from "../components/TrackCard";
import TrackRow from "../components/TrackRow";
import { EmptyState, ProgressBar, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { formatBytes } from "../lib/format";

export function FavoritesScreen({ mobile = false }: { mobile?: boolean }) {
  const { favorites, toggleFavorite } = useUser();
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const { navigate } = useNav();

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow="Loved tracks"
        title="Favorites"
        subtitle={`${favorites.length} tracks you marked with a heart. Stored on this device.`}
        actions={
          favorites.length > 0 ? (
            <>
              <button type="button" className="btn" onClick={toggleShuffle} data-active={shuffle}>
                <Shuffle size={14} /> Shuffle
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
                Play all
              </button>
            </>
          ) : null
        }
      />

      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favorites yet"
          body="Tap the heart on any track — here, in search or in the player — and it lands in this collection."
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
              Find music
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
              removeLabel="Remove favorite"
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
                removeLabel="Remove favorite"
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function DownloadsScreen({ mobile = false }: { mobile?: boolean }) {
  const { downloads, startDownload, removeDownload, retryDownload, downloadedBytes } = useUser();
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
        eyebrow="Offline listening"
        title="Downloads"
        subtitle="Saved tracks play without a network request. On desktop the file is written to the app data folder; in the browser it lives in IndexedDB."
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
              Play offline
            </button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Saved", value: `${done.length}`, hint: "Ready offline" },
          { label: "Storage", value: formatBytes(downloadedBytes), hint: "On this device" },
          { label: "In progress", value: `${active.length}`, hint: "Downloading now" },
          { label: "Failed", value: `${failed.length}`, hint: "Tap retry" },
        ].map((stat) => (
          <div key={stat.label} className="glass-soft px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-text-muted">{stat.label}</p>
            <p className="mt-1 text-[21px] font-semibold tracking-[-0.02em]">{stat.value}</p>
            <p className="text-[11px] text-text-secondary">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg">
          {[
            { value: "all" as const, label: `All (${downloads.length})` },
            { value: "done" as const, label: `Saved (${done.length})` },
            { value: "active" as const, label: `Active (${active.length + failed.length})` },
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
            Remove all downloads
          </button>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={CloudDownload}
          title={downloads.length === 0 ? "Nothing downloaded yet" : "Nothing in this filter"}
          body="Open any track menu and choose Download. Saved tracks stay available when the connection drops."
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
              Browse tracks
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
                  <p className="truncate text-[13.5px] font-semibold">{entry.track.title}</p>
                  <p className="truncate text-[11.5px] text-text-secondary">{entry.track.artist?.name}</p>
                  <div className="mt-2 flex items-center gap-2">
                    {entry.status === "done" ? (
                      <>
                        <span className="badge">Saved</span>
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
                        <span className="truncate text-[10.5px] text-danger">{entry.error ?? "Download failed."}</span>
                      </>
                    ) : (
                      <span className="text-[10.5px] text-text-muted">Queued</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {entry.status === "done" ? (
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => play(entry.track, playable)}
                      aria-label={`Play ${entry.track.title}`}
                    >
                      <Play size={16} fill="currentColor" />
                    </button>
                  ) : null}
                  {entry.status === "error" ? (
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void retryDownload(entry.track)}
                      aria-label={`Retry ${entry.track.title}`}
                    >
                      <RotateCcw size={15} />
                    </button>
                  ) : null}
                  {entry.status === "error" ? (
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void startDownload(entry.track)}
                      aria-label={`Try ${entry.track.title} again`}
                    >
                      <CloudDownload size={15} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="icon-button hover:text-danger"
                    onClick={() => removeDownload(entry.track.id)}
                    aria-label={`Remove ${entry.track.title} download`}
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
        <p className="text-[11.5px] text-text-muted">Long-press a saved track menu item to remove it from disk.</p>
      ) : null}
    </div>
  );
}
