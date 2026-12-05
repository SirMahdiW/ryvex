/** Repeat and shuffle are pure state machines so they can be unit-tested. */

export type RepeatMode = "off" | "all" | "one";

/** Spotify-style cycle: off -> all -> one -> off. */
export function nextRepeatMode(mode: RepeatMode): RepeatMode {
  if (mode === "off") return "all";
  if (mode === "all") return "one";
  return "off";
}

/**
 * Index to play after the queue advances.
 * Returns null when the queue has ended and repeat is off.
 */
export function advanceIndex(position: number, length: number, wrap: boolean): number | null {
  if (length <= 0) return null;
  if (position < 0) return 0;
  if (position < length - 1) return position + 1;
  return wrap ? 0 : null;
}

/** Fisher-Yates order with the current track pinned first. */
export function buildShuffleOrder(
  ids: number[],
  currentId: number,
  random: () => number = Math.random,
): number[] {
  const rest = ids.filter((id) => id !== currentId);
  for (let index = rest.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const value = rest[index];
    rest[index] = rest[swap];
    rest[swap] = value;
  }
  return ids.includes(currentId) ? [currentId, ...rest] : rest;
}

/**
 * Next/previous id in a shuffled order. `wrap` follows the repeat mode: with
 * repeat off the shuffled order ends like a normal queue (null), and it only
 * cycles back to the start in all-repeat mode. The current track is never
 * returned twice in a row.
 */
export function stepShuffled(
  order: number[],
  currentId: number,
  direction: 1 | -1,
  wrap = true,
): number | null {
  if (order.length === 0) return null;
  if (order.length === 1) return order[0] === currentId ? null : order[0];
  const index = order.indexOf(currentId);
  if (index < 0) return order[0];
  const raw = index + direction;
  if (!wrap && (raw < 0 || raw >= order.length)) return null;
  const target = ((raw % order.length) + order.length) % order.length;
  return order[target];
}
