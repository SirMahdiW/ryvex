/**
 * Sleep-timer fade maths, kept separate from the audio element so the
 * cancellation/restore behaviour can be tested without a DOM.
 */

export const SLEEP_FADE_STEPS = 12;
export const SLEEP_FADE_MS = 4000;

/** Volume for one fade tick, from the current base volume down to 0. */
export function fadeVolume(step: number, baseVolume: number, steps = SLEEP_FADE_STEPS): number {
  const total = Math.max(1, steps);
  const clampedStep = Math.min(Math.max(step, 0), total);
  const base = Math.min(Math.max(baseVolume, 0), 1);
  return Math.max(0, (1 - clampedStep / total) * base);
}

/** Volume to re-apply when playback restarts; muted always wins. */
export function restoredVolume(volume: number, muted: boolean): number {
  if (muted) return 0;
  return Math.min(Math.max(volume, 0), 1);
}
