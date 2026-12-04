import { useState } from "react";
import { ArrowLeft, Clock3, ListMusic, Pause, Pencil, Play, Plus, Shuffle, Trash2 } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { gradientFor, initials } from "../lib/format";
import type { AppData, Playlist } from "../types";
import { formatLongTime } from "../types";
import { tr } from "../lib/i18n";

function playlistSeconds(playlist: Playlist): number {
  return playlist.tracks.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
}

function songCount(playlist: Playlist): string {
  return tr(`${playlist.tracks.length} tracks`, `${playlist.tracks.length} آهنگ`);
}

export function PlaylistsScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const { queue, play } = usePlayer();
  const { navigate } = useNav();

  const create = (fromQueue: boolean) => {
    data.savePlaylist(name || "Untitled playlist", fromQueue ? queue : []);
    setName("");
    setCreating(false);
  };

  return (
    <div className="screen-enter space-y-7">
      <ScreenHeader
        eyebrow={tr("Your library", "کتابخانه‌ی تو")}
        title={tr("Playlists", "پلی‌لیست‌ها")}
        subtitle={tr("Build a playlist from the queue or from scratch. Everything is saved on this device.", "از صف پخش یا از صفر پلی‌لیست بساز. همه‌چیز روی همین دستگاه ذخیره می‌شود.")}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreating((value) => !value)}>
            <Plus size={15} /> {tr("New playlist", "پلی‌لیست جدید")}
          </button>
        }
      />

      {creating ? (
        <form
          className="panel flex flex-wrap items-center gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            create(false);
          }}
        >
          <input
            className="search-pill h-10 w-full max-w-xs px-3 text-[13px]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={tr("Playlist name", "نام پلی‌لیست")}
            aria-label={tr("Playlist name", "نام پلی‌لیست")}
            autoFocus
          />
          <button type="submit" className="btn btn-primary">
            {tr("Create empty", "ساخت خالی")}
          </button>
          <button type="button" className="btn" disabled={queue.length === 0} onClick={() => create(true)}>
            {tr(`From queue (${queue.length})`, `ساخت از صف (${queue.length})`)}
          </button>
          <button type="button" className="btn btn-ghost ml-auto" onClick={() => setCreating(false)}>
            {tr("Cancel", "انصراف")}
          </button>
        </form>
      ) : null}

      {data.playlists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title={tr("No playlists yet", "هنوز پلی‌لیستی نداری")}
          body={tr("Create an empty playlist or save the current queue. Playlists appear in the sidebar too.", "یک پلی‌لیست خالی بساز یا صف فعلی را ذخیره کن. پلی‌لیست‌ها در نوار کنار هم دیده می‌شوند.")}
          action={
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              {tr("Create a playlist", "ساخت پلی‌لیست")}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {data.playlists.map((playlist) => (
            <div
              key={playlist.id}
              className="group relative min-w-0 rounded-md bg-ink-2 p-3 transition-colors duration-200 hover:bg-ink-4"
            >
              <div className="relative">
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-[4px] text-left shadow-[0_8px_24px_rgba(0,0,0,.5)]"
                  style={{ background: gradientFor(playlist.id) }}
                  onClick={() => data.openPlaylist(playlist.id)}
                  aria-label={tr(`Open ${playlist.name}`, `باز کردن ${playlist.name}`)}
                >
                  <span className="flex aspect-square w-full items-end p-4">
                    <ListMusic size={40} className="text-white/85 drop-shadow-lg" />
                  </span>
                </button>
                <button
                  type="button"
                  className="play-fab absolute bottom-2 right-2 flex h-12 w-12 translate-y-2 items-center justify-center opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
                  onClick={() =>
                    playlist.tracks.length > 0
                      ? play(playlist.tracks[0], playlist.tracks)
                      : data.openPlaylist(playlist.id)
                  }
                  aria-label={tr(`Play ${playlist.name}`, `پخش ${playlist.name}`)}
                >
                  <Play size={18} fill="currentColor" className="translate-x-[1px]" />
                </button>
              </div>
              <div className="mt-3 min-w-0">
                <button
                  type="button"
                  className="block max-w-full truncate text-left text-[15px] font-bold text-text-primary hover:underline"
                  onClick={() => data.openPlaylist(playlist.id)}
                >
                  {playlist.name}
                </button>
                <p className="mt-1 truncate text-[12.5px] text-text-secondary">
                  {playlist.tracks.length === 0
                    ? tr("Empty playlist", "پلی‌لیست خالی")
                    : `${playlist.tracks.length} tracks · ${formatLongTime(playlistSeconds(playlist))}`}
                </p>
              </div>
              <button
                type="button"
                className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/80 opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                onClick={() => data.deletePlaylist(playlist.id)}
                aria-label={tr(`Delete ${playlist.name}`, `حذف ${playlist.name}`)}
                title={tr("Delete playlist", "حذف پلی‌لیست")}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {mobile ? null : (
        <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-[13px] font-bold">{tr("Import from Spotify", "ورود از Spotify")}</p>
            <p className="mt-0.5 text-[12px] text-text-secondary">{tr("Public playlists only; matches come from the live catalogue.", "فقط پلی‌لیست‌های عمومی؛ تطبیق‌ها از کاتالوگ زنده می‌آید.")}</p>
          </div>
          <button type="button" className="btn" onClick={() => navigate("library")}>
            {tr("Open import tool", "باز کردن ابزار ورود")}
          </button>
        </div>
      )}
    </div>
  );
}

export function PlaylistScreen({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const playlist = data.playlists.find((item) => item.id === (data.route.param ?? data.activePlaylistId)) ?? null;
  const { play, currentTrack, isPlaying, toggle, shuffle, toggleShuffle } = usePlayer();
  const { profile } = useUser();
  const { navigate } = useNav();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (!playlist) {
    return (
      <div className="screen-enter space-y-6">
        <button type="button" className="btn" onClick={() => navigate("playlists")}>
          <ArrowLeft size={14} /> {tr("Playlists", "پلی‌لیست‌ها")}
        </button>
        <EmptyState
          icon={ListMusic}
          title={tr("Playlist not found", "پلی‌لیست پیدا نشد")}
          body={tr("It may have been deleted. Open the playlists page and pick another one.", "شاید حذف شده باشد. صفحه‌ی پلی‌لیست‌ها را باز کن و یکی دیگر را انتخاب کن.")}
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate("playlists")}>
              {tr("All playlists", "همه‌ی پلی‌لیست‌ها")}
            </button>
          }
        />
      </div>
    );
  }

  const activeInPlaylist = currentTrack ? playlist.tracks.some((track) => track.id === currentTrack.id) : false;
  const total = playlistSeconds(playlist);
  const cover = gradientFor(playlist.id);

  return (
    <div className="screen-enter">
      <section
        className="relative overflow-hidden rounded-lg"
        style={{ background: cover }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.55) 55%, #121212 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:gap-6 sm:p-7">
          <div
            className="relative flex h-[168px] w-[168px] shrink-0 items-center justify-center rounded-[4px] shadow-[0_16px_40px_rgba(0,0,0,0.6)] sm:h-[196px] sm:w-[196px] lg:h-[232px] lg:w-[232px]"
            style={{ background: cover }}
          >
            <ListMusic size={64} className="text-white/80 drop-shadow-lg" />
            <span className="absolute inset-0 rounded-[4px] ring-1 ring-inset ring-white/10" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-white">{tr("Playlist", "پلی‌لیست")}</p>

            {editing ? (
              <form
                className="mt-2 flex flex-wrap gap-2"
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
                  aria-label={tr("Playlist name", "نام پلی‌لیست")}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary">
                  {tr("Save", "ذخیره")}
                </button>
                <button type="button" className="btn" onClick={() => setEditing(false)}>
                  {tr("Cancel", "انصراف")}
                </button>
              </form>
            ) : (
              <h1 className="mt-2 break-words text-[clamp(30px,5.4vw,64px)] font-black leading-[0.98] tracking-[-0.035em] text-white lg:text-[clamp(40px,5vw,80px)]">
                {playlist.name}
              </h1>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white/85">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-black"
                style={{ background: gradientFor(profile.email) }}
                aria-hidden="true"
              >
                {initials(profile.name)}
              </span>
              <button
                type="button"
                className="font-bold text-white hover:underline"
                onClick={() => navigate("profile")}
              >
                {profile.name}
              </button>
              <span aria-hidden="true">•</span>
              <span>{songCount(playlist)}</span>
              {total > 0 ? (
                <>
                  <span aria-hidden="true">,</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={13} /> {formatLongTime(total)}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-4 px-5 pb-5 pt-1 sm:px-7">
          <button
            type="button"
            className="play-fab flex h-14 w-14 items-center justify-center disabled:opacity-40 disabled:hover:scale-100"
            disabled={playlist.tracks.length === 0}
            onClick={() => {
              if (activeInPlaylist) toggle();
              else play(playlist.tracks[0], playlist.tracks);
            }}
            aria-label={activeInPlaylist && isPlaying ? tr("Pause playlist", "توقف پلی‌لیست") : tr("Play playlist", "پخش پلی‌لیست")}
          >
            {activeInPlaylist && isPlaying ? (
              <Pause size={22} fill="currentColor" />
            ) : (
              <Play size={22} fill="currentColor" className="translate-x-[1px]" />
            )}
          </button>
          <button
            type="button"
            className="icon-button h-10 w-10 text-white/70 hover:text-white"
            data-active={shuffle}
            onClick={toggleShuffle}
            aria-label={tr("Shuffle playlist", "پخش تصادفی پلی‌لیست")}
            aria-pressed={shuffle}
          >
            <Shuffle size={20} />
          </button>
          <button
            type="button"
            className="icon-button h-10 w-10 text-white/70 hover:text-white"
            onClick={() => {
              setDraft(playlist.name);
              setEditing(true);
            }}
            aria-label={tr("Rename playlist", "تغییر نام پلی‌لیست")}
            title={tr("Rename", "تغییر نام")}
          >
            <Pencil size={18} />
          </button>
          <button
            type="button"
            className="icon-button h-10 w-10 text-white/70 hover:text-danger"
            onClick={() => {
              data.deletePlaylist(playlist.id);
              navigate("playlists");
            }}
            aria-label={tr("Delete playlist", "حذف پلی‌لیست")}
            title={tr("Delete", "حذف")}
          >
            <Trash2 size={18} />
          </button>
        </div>
      </section>

      {playlist.tracks.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={ListMusic}
            title={tr("Let's find something for your playlist", "بیا برای پلی‌لیستت چیزی پیدا کنیم")}
            body={tr("Play something and save the queue to this playlist, or add tracks from any list.", "چیزی پخش کن و صف را در این پلی‌لیست ذخیره کن، یا از هر فهرستی آهنگ اضافه کن.")}
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
                {tr("Explore tracks", "کاوش آهنگ‌ها")}
              </button>
            }
          />
        </div>
      ) : (
        <div className="mt-6">
          {mobile ? null : (
            <div className="track-table-head">
              <span className="text-right">#</span>
              <span aria-hidden="true" />
              <span>{tr("Title", "عنوان")}</span>
              <span className="hidden lg:block">{tr("Album", "آلبوم")}</span>
              <span className="hidden xl:block">{tr("Release", "انتشار")}</span>
              <span className="flex justify-end pr-1">
                <Clock3 size={14} />
              </span>
            </div>
          )}

          <div>
            {playlist.tracks.map((track, index) => (
              <TrackRow
                key={`${track.id}-${index}`}
                track={track}
                index={index}
                queue={playlist.tracks}
                active={currentTrack?.id === track.id}
                onPlay={() => play(track, playlist.tracks)}
                mobile={mobile}
                table={!mobile}
                onRemove={() => data.removeFromPlaylist(playlist.id, track.id)}
                removeLabel={tr("Remove from playlist", "حذف از پلی‌لیست")}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
