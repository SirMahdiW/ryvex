import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Clock3, History, ListMusic, Pause, Play, Shuffle, Trash2 } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { relativeTime } from "../lib/format";
import { formatLongTime } from "../types";
import { num, tr } from "../lib/i18n";

export default function QueueScreen() {
  const { route } = useNav();
  const {
    queue,
    play,
    currentTrack,
    isPlaying,
    toggle,
    clearQueue,
    moveInQueue,
    removeFromQueue,
    shuffle,
    toggleShuffle,
  } = usePlayer();
  const { history, clearHistory } = useUser();
  const [mode, setMode] = useState<"queue" | "history">(route.view === "history" ? "history" : "queue");
  // This screen serves both routes and is reused without a remount, so the tab
  // has to follow the route instead of only initialising from it.
  useEffect(() => {
    setMode(route.view === "history" ? "history" : "queue");
  }, [route.view]);

  const historyTracks = useMemo(() => history.map((entry) => entry.track), [history]);

  const total = queue.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
  const historyTotal = history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0);

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow={tr("Next in queue", "بعدی در صف")}
        title={mode === "queue" ? tr("Queue", "صف پخش") : tr("Listening history", "تاریخچه‌ی گوش دادن")}
        subtitle={
          mode === "queue"
            ? tr(`${queue.length.toLocaleString()} tracks · ${formatLongTime(total)} queued. Use the arrows to reorder or remove any of them.`, `${queue.length.toLocaleString("fa-IR")} آهنگ · ${formatLongTime(total)} در انتظار. با فلش‌ها جابه‌جا کن یا هرکدام را حذف کن.`)
            : tr(`${history.length.toLocaleString()} plays logged · ${formatLongTime(historyTotal)} listened. Saved on this device.`, `${num(history.length)} پخش ثبت‌شده · ${formatLongTime(historyTotal)} گوش داده‌شده. روی همین دستگاه ذخیره می‌شود.`)
        }
        actions={
          <>
            <div className="seg">
              <button type="button" data-active={mode === "queue"} onClick={() => setMode("queue")}>
                {tr("Queue", "صف")}
              </button>
              <button type="button" data-active={mode === "history"} onClick={() => setMode("history")}>
                {tr("History", "تاریخچه")}
              </button>
            </div>
            {mode === "queue" ? (
              <>
                <button type="button" className="btn" data-active={shuffle} onClick={toggleShuffle}>
                  <Shuffle size={14} /> {tr("Shuffle", "تصادفی")}
                </button>
                <button type="button" className="btn" onClick={clearQueue} disabled={queue.length <= 1}>
                  <Trash2 size={14} /> {tr("Clear", "پاک کردن")}
                </button>
              </>
            ) : (
              <button type="button" className="btn" onClick={clearHistory} disabled={history.length === 0}>
                <Trash2 size={14} /> {tr("Clear history", "پاک کردن تاریخچه")}
              </button>
            )}
          </>
        }
      />

      {mode === "queue" ? (
        queue.length === 0 ? (
          <EmptyState
            icon={ListMusic}
            title={tr("The queue is empty", "صف پخش خالی است")}
            body={tr("Play a track or choose Add to queue from any track's menu. The queue lasts until this session ends.", "یک آهنگ پخش کن یا از منوی هر آهنگ «افزودن به صف» را بزن. صف تا پایان همین نشست باقی می‌ماند.")}
          />
        ) : (
          <>
            <div className="glass-panel flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold">
                  {currentTrack?.farsi_title || currentTrack?.title || tr("Nothing is playing", "چیزی در حال پخش نیست")}
                </p>
                <p className="truncate text-[11px] text-text-secondary">
                  {currentTrack ? currentTrack.artist.farsi_name || currentTrack.artist.name : tr("Pick a track", "یک آهنگ انتخاب کن")} ·{" "}
                  {tr(`${formatLongTime(total)} left`, `${formatLongTime(total)} باقی مانده`)}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (currentTrack) toggle();
                  else if (queue[0]) play(queue[0], queue);
                }}
                disabled={!currentTrack && queue.length === 0}
              >
                {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}{" "}
                {isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")}
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.02]">
              {queue.map((track, index) => (
                <div key={`${track.id}-${index}`} className="group/queue flex items-center">
                  <div className="min-w-0 flex-1">
                    <TrackRow
                      track={track}
                      index={index}
                      queue={queue}
                      active={currentTrack?.id === track.id}
                      onPlay={() => play(track, queue)}
                      onRemove={() => removeFromQueue(track.id)}
                      removeLabel={tr("Remove from queue", "حذف از صف")}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 pr-2 opacity-0 transition-opacity group-hover/queue:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      className="icon-button h-7 w-7"
                      onClick={() => moveInQueue(index, index - 1)}
                      disabled={index === 0}
                      aria-label={tr(`Move ${track.title} up`, `جابه‌جایی ${track.title} به بالا`)}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-button h-7 w-7"
                      onClick={() => moveInQueue(index, index + 1)}
                      disabled={index === queue.length - 1}
                      aria-label={tr(`Move ${track.title} down`, `جابه‌جایی ${track.title} به پایین`)}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      ) : history.length === 0 ? (
        <EmptyState
          icon={History}
          title={tr("No history yet", "تاریخچه‌ای وجود ندارد")}
          body={tr("Every track you play is logged here with its time. Clearing history does not touch your favorites.", "هر آهنگی که پخش کنی با زمانش اینجا ثبت می‌شود. پاک کردن تاریخچه به موردعلاقه‌ها کاری ندارد.")}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">{tr("Plays", "پخش‌ها")}</p>
              <p className="text-[21px] font-semibold">{num(history.length)}</p>
              <p className="text-[11px] text-text-secondary">{tr("Last", "آخرین")} {relativeTime(history[0].at)}</p>
            </div>
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">{tr("Listening time", "زمان گوش دادن")}</p>
              <p className="text-[21px] font-semibold">{formatLongTime(historyTotal)}</p>
              <p className="text-[11px] text-text-secondary">{tr("Based on track durations", "بر اساس مدت آهنگ‌ها")}</p>
            </div>
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">{tr("Unique tracks", "آهنگ‌های یکتا")}</p>
              <p className="text-[21px] font-semibold">
                {num(new Set(history.map((entry) => entry.track.id)).size)}
              </p>
              <p className="text-[11px] text-text-secondary">{tr("Distinct TapSeda rows", "ردیف‌های متمایز تپ‌صدا")}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            {history.map((entry, index) => (
              <div key={`${entry.track.id}-${entry.at}`} className="flex items-center gap-3">
                <span className="hidden w-[74px] shrink-0 text-left font-mono text-[10px] text-text-muted sm:block">
                  {relativeTime(entry.at)}
                </span>
                <div className="min-w-0 flex-1">
                  <TrackRow
                    track={entry.track}
                    index={index}
                    queue={historyTracks}
                    active={currentTrack?.id === entry.track.id}
                    onPlay={() => play(entry.track, historyTracks)}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="flex items-center gap-2 text-[11px] text-text-muted">
            <Clock3 size={13} /> {tr("History keeps the last 120 plays.", "تاریخچه ۱۲۰ پخش آخر را نگه می‌دارد.")}
          </p>
        </>
      )}
    </div>
  );
}
