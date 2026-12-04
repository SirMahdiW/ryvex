import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { FolderOpen, Music2, Play, Plus, Upload } from "lucide-react";
import TrackRow from "../components/TrackRow";
import ImportWidget from "../components/import/ImportWidget";
import { EmptyState, ProgressBar, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { filesToTracks } from "../lib/localLibrary";
import { gradientFor } from "../lib/format";
import type { AppData } from "../types";
import { formatLongTime } from "../types";
import { tr } from "../lib/i18n";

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
      setFileError(tr("Those files could not be read.", "این فایل‌ها خوانده نشدند."));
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
        eyebrow={tr("Your collection", "مجموعهٔ تو")}
        title={tr("Music library", "کتابخانهٔ موسیقی")}
        subtitle={tr("Local audio, imported playlists and everything you saved on this device. Nothing leaves your device.", "صدای محلی، پلی‌لیست‌های واردشده و هر چیزی که روی این دستگاه ذخیره کرده‌ای. هیچ چیز از دستگاهت خارج نمی‌شود.")}
        actions={
          <>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> {tr("Add files", "افزودن فایل")}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate("playlists")}>
              <Plus size={14} /> {tr("New playlist", "پلی‌لیست جدید")}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: tr("Local tracks", "قطعه‌های محلی"), value: `${data.localTracks.length}`, hint: formatLongTime(totalSeconds) },
          { label: tr("Favorites", "علاقه‌مندی‌ها"), value: `${favorites.length}`, hint: tr("Popular tracks", "قطعه‌های محبوب") },
          { label: tr("Playlists", "پلی‌لیست‌ها"), value: `${data.playlists.length}`, hint: tr("Saved collections", "مجموعه‌های ذخیره‌شده") },
          { label: tr("Offline", "آفلاین"), value: `${offline}`, hint: tr("Downloaded tracks", "قطعه‌های دانلودشده") },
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
          className={`glass-panel flex min-w-0 flex-col items-start gap-4 p-6 transition-colors ${dragging ? "border-accent" : ""}`}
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
            <h3 className="text-[16px] font-semibold">{tr("Add your own music", "موسیقی خودت را اضافه کن")}</h3>
            <p className="mt-1 max-w-[420px] text-[12.5px] leading-relaxed text-text-secondary">
              {tr("Drop MP3, M4A, FLAC or WAV files here. They are read straight from disk and played from a local address — no upload at all.", "فایل‌های MP3، M4A، FLAC یا WAV را همین‌جا رها کن. مستقیم از دیسک خوانده می‌شوند و از یک نشانی محلی پخش می‌شوند — بدون هیچ بارگذاری.")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              {tr("Choose files", "انتخاب فایل‌ها")}
            </button>
            <span className="self-center text-[11px] text-text-muted">{tr(`${data.localTracks.length} loaded`, `${data.localTracks.length} بارگذاری شد`)}</span>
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

        <ImportWidget data={data} />
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[17px] font-semibold">{tr("Saved playlists", "پلی‌لیست‌های ذخیره‌شده")}</h2>
          <button type="button" className="text-[12px] text-accent-hover hover:underline" onClick={() => navigate("playlists")}>
            {tr("Manage", "مدیریت")}
          </button>
        </div>
        {data.playlists.length === 0 ? (
          <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <Music2 size={18} className="text-text-muted" />
              <p className="text-[12.5px] text-text-secondary">{tr("No playlists yet. Save the current queue as your first playlist.", "هنوز پلی‌لیستی نداری. صف فعلی را به‌عنوان اولین پلی‌لیست ذخیره کن.")}</p>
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
                placeholder={tr("Playlist name", "نام پلی‌لیست")}
                aria-label={tr("New playlist name", "نام پلی‌لیست جدید")}
              />
              <button type="submit" className="btn btn-primary h-9 px-3" disabled={queue.length === 0}>
                {tr(`Save queue (${queue.length})`, `ذخیرهٔ صف (${queue.length})`)}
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
                <span className="block text-[10.5px] text-text-muted">{tr(`${playlist.tracks.length} tracks`, `${playlist.tracks.length} قطعه`)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-[17px] font-semibold">{tr("Local files", "فایل‌های محلی")}</h2>
            <p className="text-[11.5px] text-text-muted">{tr(`${data.localTracks.length} tracks · ${formatLongTime(totalSeconds)}`, `${data.localTracks.length} قطعه · ${formatLongTime(totalSeconds)}`)}</p>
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
              <Play size={14} fill="currentColor" /> {currentTrack && isPlaying && data.localTracks.some((item) => item.id === currentTrack.id) ? tr("Pause", "توقف") : tr("Play all", "پخش همه")}
            </button>
          ) : null}
        </div>
        {data.localTracks.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={tr("No local tracks yet", "هنوز قطعهٔ محلی نداری")}
            body={tr("Add audio files from this computer to see them here and in the queue.", "از این رایانه فایل صوتی اضافه کن تا اینجا و در صف پخش ظاهر شوند.")}
            action={
              <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
                {tr("Add files", "افزودن فایل")}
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
                removeLabel={tr("Remove from library", "حذف از کتابخانه")}
              />
            ))}
          </div>
        )}
      </section>

      {history.length > 0 ? (
        <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-[12px] text-text-secondary">
            {tr(`${history.length} plays logged · ${formatLongTime(history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0))}`, `${history.length} پخش ثبت شد · ${formatLongTime(history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0))}`)}
          </p>
          <button type="button" className="btn" onClick={() => navigate("history")}>
            {tr("Open history", "بازکردن تاریخچه")}
          </button>
        </div>
      ) : null}

      {queue.length > 0 ? (
        <div className="glass-soft p-4">
          <div className="mb-2 flex items-center justify-between text-[11.5px] text-text-secondary">
            <span>{tr("Queue size", "حجم صف")}</span>
            <span>{tr(`${queue.length} tracks`, `${queue.length} قطعه`)}</span>
          </div>
          <ProgressBar value={Math.min(1, queue.length / 50)} />
        </div>
      ) : null}

    </div>
  );
}
