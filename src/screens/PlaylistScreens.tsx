import { useState } from "react";
import { ArrowLeft, Clock3, ListMusic, Pencil, Play, Plus, Shuffle, Trash2 } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { gradientFor } from "../lib/format";
import type { AppData, Playlist } from "../types";
import { formatLongTime } from "../types";

function playlistSeconds(playlist: Playlist): number {
  return playlist.tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
}

export function PlaylistsScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const { queue } = usePlayer();
  const { navigate } = useNav();

  const create = (fromQueue: boolean) => {
    data.savePlaylist(name || "Untitled playlist", fromQueue ? queue : []);
    setName("");
    setCreating(false);
  };

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow="Collections"
        title="Playlists"
        subtitle="Build playlists from the queue or from scratch. Everything is stored on this device."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreating((value) => !value)}>
            <Plus size={15} /> New playlist
          </button>
        }
      />

      {creating ? (
        <form
          className="glass-panel flex flex-wrap items-center gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            create(false);
          }}
        >
          <input
            className="search-pill h-10 w-full max-w-xs px-3 text-[12.5px]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Playlist name"
            aria-label="Playlist name"
            autoFocus
          />
          <button type="submit" className="btn btn-primary">
            Create empty
          </button>
          <button type="button" className="btn" disabled={queue.length === 0} onClick={() => create(true)}>
            Create from queue ({queue.length})
          </button>
          <button type="button" className="btn ml-auto" onClick={() => setCreating(false)}>
            Cancel
          </button>
        </form>
      ) : null}

      {data.playlists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="No playlists yet"
          body="Create an empty playlist, or save the current queue. Playlists appear in the sidebar too."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Create playlist
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {data.playlists.map((playlist) => (
            <div key={playlist.id} className="group">
              <button
                type="button"
                className="relative block w-full overflow-hidden rounded-2xl border border-white/10 text-left"
                style={{ background: gradientFor(playlist.id) }}
                onClick={() => data.openPlaylist(playlist.id)}
              >
                <span className="flex aspect-square w-full flex-col justify-between p-4">
                  <ListMusic size={22} className="text-white/80" />
                  <span>
                    <span className="block truncate text-[15px] font-semibold text-white">{playlist.name}</span>
                    <span className="mt-0.5 block text-[11px] text-white/70">
                      {playlist.tracks.length} tracks · {formatLongTime(playlistSeconds(playlist))}
                    </span>
                  </span>
                </span>
                <span className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/0" />
              </button>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="truncate text-[11px] text-text-muted">
                  {playlist.tracks[0]?.artist.name ?? "Empty playlist"}
                </p>
                <button
                  type="button"
                  className="icon-button h-8 w-8 hover:text-danger"
                  onClick={() => data.deletePlaylist(playlist.id)}
                  aria-label={`Delete ${playlist.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mobile ? null : (
        <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-[12.5px] font-medium">Import from Spotify</p>
            <p className="text-[11.5px] text-text-secondary">Public playlists only; matches come from the live catalogue.</p>
          </div>
          <button type="button" className="btn" onClick={() => navigate("library")}>
            Open importer
          </button>
        </div>
      )}
    </div>
  );
}

export function PlaylistScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const playlist = data.playlists.find((item) => item.id === (data.route.param ?? data.activePlaylistId)) ?? null;
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const { navigate } = useNav();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (!playlist) {
    return (
      <div className="screen-enter space-y-6">
        <button type="button" className="btn" onClick={() => navigate("playlists")}>
          <ArrowLeft size={14} /> Playlists
        </button>
        <EmptyState
          icon={ListMusic}
          title="Playlist not found"
          body="It may have been deleted. Open the playlists screen to pick another one."
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("playlists")}>
              All playlists
            </button>
          }
        />
      </div>
    );
  }

  const activeInPlaylist = currentTrack ? playlist.tracks.some((track) => track.id === currentTrack.id) : false;
  const total = playlistSeconds(playlist);

  return (
    <div className="screen-enter space-y-7">
      <button type="button" className="btn" onClick={() => navigate("playlists")}>
        <ArrowLeft size={14} /> Playlists
      </button>

      <div className="glass-panel flex flex-col gap-6 p-6 sm:flex-row sm:items-end">
        <div
          className="flex h-[168px] w-[168px] shrink-0 items-center justify-center rounded-2xl shadow-2xl"
          style={{ background: gradientFor(playlist.id) }}
        >
          <ListMusic size={58} className="text-white/75" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-2">Playlist</p>
          {editing ? (
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                data.renamePlaylist(playlist.id, draft);
                setEditing(false);
              }}
            >
              <input
                className="search-pill h-10 w-full max-w-sm px-3 text-[14px]"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label="Playlist name"
                autoFocus
              />
              <button type="submit" className="btn btn-primary">
                Save
              </button>
              <button type="button" className="btn" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </form>
          ) : (
            <h1 className="truncate text-[32px] font-semibold leading-tight tracking-[-0.04em]">{playlist.name}</h1>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-secondary">
            <span className="inline-flex items-center gap-1">
              <Clock3 size={12} /> {formatLongTime(total)}
            </span>
            <span>{playlist.tracks.length} tracks</span>
            <span>Saved {new Date(playlist.created_at).toLocaleDateString()}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={playlist.tracks.length === 0}
              onClick={() => {
                if (activeInPlaylist) toggle();
                else play(playlist.tracks[0], playlist.tracks);
              }}
            >
              <Play size={15} fill="currentColor" /> {activeInPlaylist && isPlaying ? "Pause" : "Play all"}
            </button>
            <button type="button" className="btn" data-active={shuffle} onClick={toggleShuffle}>
              <Shuffle size={14} /> Shuffle
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setDraft(playlist.name);
                setEditing(true);
              }}
            >
              <Pencil size={14} /> Rename
            </button>
            <button
              type="button"
              className="btn hover:border-danger hover:text-danger"
              onClick={() => {
                data.deletePlaylist(playlist.id);
                navigate("playlists");
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      {playlist.tracks.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="This playlist is empty"
          body="Play something, then save the queue into this playlist, or add tracks from any list."
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
              Browse tracks
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
          {playlist.tracks.map((track, index) => (
            <TrackRow
              key={`${track.id}-${index}`}
              track={track}
              index={index}
              queue={playlist.tracks}
              active={currentTrack?.id === track.id}
              onPlay={() => play(track, playlist.tracks)}
              mobile={mobile}
              onRemove={() => data.removeFromPlaylist(playlist.id, track.id)}
              removeLabel="Remove from playlist"
            />
          ))}
        </div>
      )}
    </div>
  );
}
