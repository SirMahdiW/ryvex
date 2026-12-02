import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { FolderOpen, Link2, Loader2, Music2, Play, Plus, Upload } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ProgressBar, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { filesToTracks } from "../lib/localLibrary";
import { gradientFor } from "../lib/format";
import type { AppData } from "../types";
import { formatLongTime } from "../types";

export default function LibraryScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [playlistName, setPlaylistName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const { play, currentTrack, queue, isPlaying, toggle } = usePlayer();
  const { favorites, history, downloads } = useUser();
  const { navigate } = useNav();

  const pickFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setFileError(null);
    try {
      data.addLocalTracks(await filesToTracks(files));
    } catch {
      setFileError("Those files could not be read.");
    }
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void pickFiles(files);
  };

  const saveQueue = () => {
    if (queue.length === 0) return;
    data.savePlaylist(playlistName, queue);
    setPlaylistName("");
    navigate("playlists");
  };

  const totalSeconds = data.localTracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
  const offline = downloads.filter((entry) => entry.status === "done").length;

  return (
    <div className="screen-enter space-y-8">
      <ScreenHeader
        eyebrow="Your collection"
        title="Music library"
        subtitle="Local audio, imported playlists and everything you saved on this device. Nothing leaves your machine."
        actions={
          <>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Add files
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate("playlists")}>
              <Plus size={14} /> New playlist
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Local tracks", value: `${data.localTracks.length}`, hint: formatLongTime(totalSeconds) },
          { label: "Favorites", value: `${favorites.length}`, hint: "Loved tracks" },
          { label: "Playlists", value: `${data.playlists.length}`, hint: "Saved collections" },
          { label: "Offline", value: `${offline}`, hint: "Downloaded tracks" },
        ].map((stat) => (
          <div key={stat.label} className="glass-soft px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-text-muted">{stat.label}</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{stat.value}</p>
            <p className="text-[11px] text-text-secondary">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div
          className={`glass-panel flex flex-col items-start gap-4 p-6 transition-colors ${dragging ? "border-accent" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void pickFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-white">
            <FolderOpen size={22} />
          </span>
          <div>
            <h3 className="text-[16px] font-semibold">Bring your own audio</h3>
            <p className="mt-1 max-w-[420px] text-[12.5px] leading-relaxed text-text-secondary">
              Drop MP3, M4A, FLAC or WAV files here. They are read straight from disk and play from a local blob URL —
              no upload.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              Choose files
            </button>
            <span className="self-center text-[11px] text-text-muted">{data.localTracks.length} loaded</span>
          </div>
          {fileError ? <p className="text-[12px] text-danger">{fileError}</p> : null}
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.opus"
            multiple
            className="hidden"
            onChange={onChange}
          />
        </div>

        <div className="glass-panel p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-accent-hover">
            <Link2 size={21} />
          </span>
          <h3 className="mt-4 text-[16px] font-semibold">Import a playlist</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">
            Public Spotify or SoundCloud playlist links are matched against the catalogue. Unmatched rows are listed, never invented.
          </p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              data.runImport();
            }}
          >
            <input
              className="search-pill h-9 min-w-0 flex-1 px-3 text-[12px]"
              value={data.importing.url}
              onChange={(event) => data.setImportUrl(event.target.value)}
              placeholder="Spotify or SoundCloud playlist link"
              aria-label="Playlist URL"
            />
            <button type="submit" className="btn btn-primary h-9 px-3" disabled={data.importing.loading}>
              {data.importing.loading ? <Loader2 size={14} className="animate-spin" /> : "Import"}
            </button>
          </form>
          {data.importing.loading ? (
            <p className="mt-2 flex items-center gap-2 text-[12px] text-text-muted">
              <Loader2 size={12} className="animate-spin" />
              Reading the playlist and searching TapSeda song by song. This usually takes under a minute.
            </p>
          ) : null}
          {data.importing.error ? <p className="mt-2 text-[12px] text-danger">{data.importing.error}</p> : null}
          {data.importing.result ? (
            <div className="mt-3 text-[12px] text-text-secondary">
              <p>
                <span className="text-text-primary">{data.importing.result.name}</span> — matched{" "}
                {data.importing.result.tracks.length} of {data.importing.result.total}.
                {data.importing.result.source ? ` From ${data.importing.result.source}.` : ""}
              </p>
              {data.importing.result.tracks.length === 0 ? (
                <p className="mt-1 text-[11.5px] text-warning">
                  None of these songs are in the TapSeda catalogue, so nothing was imported. Only exact artist matches
                  are accepted — a different recording of the same title is never substituted.
                </p>
              ) : null}
              {data.importing.result.unmatched.length > 0 ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-accent-hover">
                    {data.importing.result.unmatched.length} unmatched
                  </summary>
                  <ul className="mt-1 max-h-32 overflow-y-auto pl-4 text-[11px]">
                    {data.importing.result.unmatched.map((item, index) => (
                      <li key={`${item.title}-${index}`}>
                        {item.title} — {item.artist}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[17px] font-semibold">Saved playlists</h2>
          <button type="button" className="text-[12px] text-accent-hover hover:underline" onClick={() => navigate("playlists")}>
            Manage
          </button>
        </div>
        {data.playlists.length === 0 ? (
          <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <Music2 size={18} className="text-text-muted" />
              <p className="text-[12.5px] text-text-secondary">No playlists yet. Save the current queue as your first.</p>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                saveQueue();
              }}
            >
              <input
                className="search-pill h-9 w-48 px-3 text-[12px]"
                value={playlistName}
                onChange={(event) => setPlaylistName(event.target.value)}
                placeholder="Playlist name"
                aria-label="New playlist name"
              />
              <button type="submit" className="btn btn-primary h-9 px-3" disabled={queue.length === 0}>
                Save queue ({queue.length})
              </button>
            </form>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {data.playlists.map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                className="group w-[168px] flex-none text-left"
                onClick={() => data.openPlaylist(playlist.id)}
              >
                <span className="art-frame block aspect-square w-full rounded-2xl" style={{ background: gradientFor(playlist.id) }}>
                  <span className="flex h-full w-full items-center justify-center">
                    <Music2 size={34} className="text-white/70" />
                  </span>
                </span>
                <span className="mt-2 block truncate text-[12.5px] font-semibold">{playlist.name}</span>
                <span className="block text-[10.5px] text-text-muted">{playlist.tracks.length} tracks</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-[17px] font-semibold">Local files</h2>
            <p className="text-[11.5px] text-text-muted">{data.localTracks.length} tracks · {formatLongTime(totalSeconds)}</p>
          </div>
          {data.localTracks.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (currentTrack && data.localTracks.some((item) => item.id === currentTrack.id)) toggle();
                else play(data.localTracks[0], data.localTracks);
              }}
            >
              <Play size={14} fill="currentColor" /> {currentTrack && isPlaying && data.localTracks.some((item) => item.id === currentTrack.id) ? "Pause" : "Play all"}
            </button>
          ) : null}
        </div>
        {data.localTracks.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No local tracks yet"
            body="Add audio files from this computer, then they appear here and in the player queue."
            action={
              <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
                Add files
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
            {data.localTracks.map((track, index) => (
              <TrackRow
                key={`${track.id}-${index}`}
                track={track}
                index={index}
                queue={data.localTracks}
                active={currentTrack?.id === track.id}
                onPlay={() => play(track, data.localTracks)}
                mobile={mobile}
                onRemove={() => data.removeLocalTrack(track.id)}
                removeLabel="Remove from library"
              />
            ))}
          </div>
        )}
      </section>

      {history.length > 0 ? (
        <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-[12px] text-text-secondary">
            {history.length} plays recorded · {formatLongTime(history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0))}
          </p>
          <button type="button" className="btn" onClick={() => navigate("history")}>
            Open history
          </button>
        </div>
      ) : null}

      {queue.length > 0 ? (
        <div className="glass-soft p-4">
          <div className="mb-2 flex items-center justify-between text-[11.5px] text-text-secondary">
            <span>Queue depth</span>
            <span>{queue.length} tracks</span>
          </div>
          <ProgressBar value={Math.min(1, queue.length / 50)} />
        </div>
      ) : null}

    </div>
  );
}
