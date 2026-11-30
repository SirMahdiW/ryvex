import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { FolderOpen, Link2, ListPlus, Loader2, Trash2 } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import { filesToTracks } from "../lib/localLibrary";
import type { AppData, Track } from "../types";
import TrackRow from "./TrackRow";

export default function LibraryView({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [playlistName, setPlaylistName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const { queue, play, playingTrackId } = usePlayer();
  const activePlaylist = data.playlists.find((item) => item.id === data.activePlaylistId) ?? null;
  const shown: Track[] = activePlaylist?.tracks ?? data.localTracks;

  const pickFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setFileError(null);
    try {
      data.addLocalTracks(await filesToTracks(files));
    } catch {
      setFileError("Those files could not be read.");
    }
  };

  const saveQueue = () => {
    if (queue.length === 0) return;
    data.savePlaylist(playlistName, queue);
    setPlaylistName("");
  };

  return (
    <section>
      <h2 className="section-title">Your library</h2>
      <p className="mt-2 text-[12px] text-text-secondary">
        Local audio and imported playlists stay on this device. TapSeda rows are replayed from the site; private
        Spotify playlists need an authorized import.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border-subtle bg-bg-surface p-4">
          <div className="flex items-center gap-2 text-[13px] font-medium">
            <FolderOpen size={15} /> Local music
          </div>
          <p className="mt-2 text-[12px] text-text-secondary">Pick audio files you already downloaded.</p>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.opus"
            multiple
            className="hidden"
            onChange={(event) => void pickFiles(event)}
          />
          <button
            type="button"
            className="mt-3 rounded-md border border-border-subtle px-3 py-2 text-[12px] hover:bg-bg-hover"
            onClick={() => fileRef.current?.click()}
          >
            Choose files
          </button>
          {fileError ? <p className="mt-2 text-[12px] text-danger">{fileError}</p> : null}
        </div>

        <div className="rounded-lg border border-border-subtle bg-bg-surface p-4">
          <div className="flex items-center gap-2 text-[13px] font-medium">
            <Link2 size={15} /> Import a Spotify playlist
          </div>
          <p className="mt-2 text-[12px] text-text-secondary">
            Paste a public playlist link. Track names are matched against TapSeda; unmatched rows are listed.
          </p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              data.runImport();
            }}
          >
            <input
              className="search-pill min-w-0 flex-1 px-3 text-[12px]"
              value={data.importing.url}
              onChange={(event) => data.setImportUrl(event.target.value)}
              placeholder="https://open.spotify.com/playlist/..."
              aria-label="Spotify playlist URL"
            />
            <button
              type="submit"
              className="rounded-md bg-accent px-3 py-2 text-[12px] font-medium text-white disabled:opacity-50"
              disabled={data.importing.loading}
            >
              {data.importing.loading ? <Loader2 size={13} className="animate-spin" /> : "Import"}
            </button>
          </form>
          {data.importing.error ? (
            <p className="mt-2 text-[12px] text-danger">{data.importing.error}</p>
          ) : null}
          {data.importing.result ? (
            <div className="mt-3 text-[12px] text-text-secondary">
              <p>
                <span className="text-text-primary">{data.importing.result.name}</span>: matched{" "}
                {data.importing.result.tracks.length} of {data.importing.result.total} tracks.
              </p>
              {data.importing.result.unmatched.length > 0 ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-accent">
                    {data.importing.result.unmatched.length} unmatched
                  </summary>
                  <ul className="mt-1 max-h-32 overflow-y-auto pl-4 text-[11px]">
                    {data.importing.result.unmatched.map((item, index) => (
                      <li key={`${item.title}-${index}`}>
                        {item.title} - {item.artist}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface p-4">
        <ListPlus size={15} />
        <input
          className="search-pill w-56 px-3 text-[12px]"
          value={playlistName}
          onChange={(event) => setPlaylistName(event.target.value)}
          placeholder="New playlist name"
          aria-label="New playlist name"
        />
        <button
          type="button"
          className="rounded-md border border-border-subtle px-3 py-2 text-[12px] hover:bg-bg-hover disabled:opacity-50"
          onClick={saveQueue}
          disabled={queue.length === 0}
        >
          Save current queue ({queue.length})
        </button>
        {data.playlists.length > 0 ? (
          <span className="ml-auto text-[11px] text-text-muted">{data.playlists.length} playlists saved</span>
        ) : null}
      </div>

      {shown.length > 0 ? (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold">{activePlaylist ? activePlaylist.name : "Local files"}</h3>
            {activePlaylist ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12px] text-danger hover:underline"
                onClick={() => data.deletePlaylist(activePlaylist.id)}
              >
                <Trash2 size={12} /> Delete playlist
              </button>
            ) : null}
          </div>
          <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
            {shown.map((track, index) => (
              <TrackRow
                key={`${track.id}-${index}`}
                track={track}
                index={index}
                queue={shown}
                active={playingTrackId === track.id}
                onPlay={() => play(track, shown)}
                mobile={mobile}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-8 text-[13px] text-text-secondary">
          No local files loaded. Choose audio files above or import a playlist.
        </p>
      )}
    </section>
  );
}
