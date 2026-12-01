import { useState } from "react";
import { ArrowDown, ArrowUp, Clock3, History, ListMusic, Pause, Play, Shuffle, Trash2 } from "lucide-react";
import TrackRow from "../components/TrackRow";
import { EmptyState, ScreenHeader } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { relativeTime } from "../lib/format";
import { formatLongTime } from "../types";

export default function QueueScreen() {
  const { route } = useNav();
  const { queue, play, currentTrack, isPlaying, toggle, clearQueue, moveInQueue, removeFromQueue, shuffle, toggleShuffle } = usePlayer();
  const { history, clearHistory } = useUser();
  const [mode, setMode] = useState<"queue" | "history">(route.view === "history" ? "history" : "queue");

  const total = queue.reduce((sum, track) => sum + (track.duration_seconds ?? 0), 0);
  const historyTotal = history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0);

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow="Up next"
        title={mode === "queue" ? "Queue" : "Playing history"}
        subtitle={
          mode === "queue"
            ? `${queue.length} tracks · ${formatLongTime(total)} lined up. Reorder with the arrows or remove anything.`
            : `${history.length} plays recorded · ${formatLongTime(historyTotal)} listened. Stored on this device.`
        }
        actions={
          <>
            <div className="seg">
              <button type="button" data-active={mode === "queue"} onClick={() => setMode("queue")}>
                Queue
              </button>
              <button type="button" data-active={mode === "history"} onClick={() => setMode("history")}>
                History
              </button>
            </div>
            {mode === "queue" ? (
              <>
                <button type="button" className="btn" data-active={shuffle} onClick={toggleShuffle}>
                  <Shuffle size={14} /> Shuffle
                </button>
                <button type="button" className="btn" data-active={shuffle} onClick={clearQueue} disabled={queue.length <= 1}>
                  <Trash2 size={14} /> Clear
                </button>
              </>
            ) : (
              <button type="button" className="btn" onClick={clearHistory} disabled={history.length === 0}>
                <Trash2 size={14} /> Clear history
              </button>
            )}
          </>
        }
      />

      {mode === "queue" ? (
        queue.length === 0 ? (
          <EmptyState
            icon={ListMusic}
            title="The queue is empty"
            body="Play a track or use Add to queue from any track menu. The queue is per session."
          />
        ) : (
          <>
            <div className="glass-panel flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-[12.5px] font-semibold">{currentTrack?.title ?? "Nothing playing"}</p>
                <p className="text-[11px] text-text-secondary">
                  {currentTrack ? currentTrack.artist.name : "Pick a track to start"} · {formatLongTime(total)} remaining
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
                {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />} {isPlaying ? "Pause" : "Play"}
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
                      removeLabel="Remove from queue"
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 pr-2 opacity-0 transition-opacity group-hover/queue:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      className="icon-button h-7 w-7"
                      onClick={() => moveInQueue(index, index - 1)}
                      disabled={index === 0}
                      aria-label={`Move ${track.title} up`}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-button h-7 w-7"
                      onClick={() => moveInQueue(index, index + 1)}
                      disabled={index === queue.length - 1}
                      aria-label={`Move ${track.title} down`}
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
          title="No listening history"
          body="Every track you play is recorded here with a timestamp. Clearing history never touches favorites."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">Plays</p>
              <p className="text-[21px] font-semibold">{history.length}</p>
              <p className="text-[11px] text-text-secondary">Last {relativeTime(history[0].at)}</p>
            </div>
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">Time listened</p>
              <p className="text-[21px] font-semibold">{formatLongTime(historyTotal)}</p>
              <p className="text-[11px] text-text-secondary">From track durations</p>
            </div>
            <div className="glass-soft p-4">
              <p className="eyebrow mb-1">Unique tracks</p>
              <p className="text-[21px] font-semibold">{new Set(history.map((entry) => entry.track.id)).size}</p>
              <p className="text-[11px] text-text-secondary">Distinct TapSeda rows</p>
            </div>
          </div>

          <div className="space-y-1.5">
            {history.map((entry, index) => (
              <div key={`${entry.track.id}-${entry.at}`} className="flex items-center gap-3">
                <span className="hidden w-[74px] shrink-0 text-right font-mono text-[10px] text-text-muted sm:block">
                  {relativeTime(entry.at)}
                </span>
                <div className="min-w-0 flex-1">
                  <TrackRow
                    track={entry.track}
                    index={index}
                    queue={history.map((item) => item.track)}
                    active={currentTrack?.id === entry.track.id}
                    onPlay={() => play(entry.track, history.map((item) => item.track))}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="flex items-center gap-2 text-[11px] text-text-muted">
            <Clock3 size={13} /> History keeps the latest 120 plays.
          </p>
        </>
      )}
    </div>
  );
}
