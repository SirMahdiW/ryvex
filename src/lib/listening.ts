/**
 * Listening accounting. A track's full duration is no longer credited the
 * moment playback starts; only time that actually elapsed while playing counts.
 */

/** Ignore tiny fragments (a tap, a failed start). */
export const MIN_COMMIT_SECONDS = 3;

/** A listen counts as completed at 80% of the track, capped at 30 seconds. */
export function completionThreshold(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 30;
  return Math.max(5, Math.min(30, durationSeconds * 0.8));
}

/**
 * Seconds to credit for one `timeupdate`/checkpoint.
 * Seeks forward/backward and paused time contribute nothing.
 */
export function listeningDelta(previousTime: number, currentTime: number, playing: boolean): number {
  if (!playing) return 0;
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime)) return 0;
  const delta = currentTime - previousTime;
  if (delta <= 0 || delta > 2.5) return 0;
  return delta;
}

export function isCompletedListen(listenedSeconds: number, durationSeconds: number): boolean {
  return listenedSeconds >= completionThreshold(durationSeconds);
}
