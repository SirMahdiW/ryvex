import { describe, expect, it } from "vitest";
import { advanceIndex, buildShuffleOrder, nextRepeatMode, stepShuffled } from "./playbackQueue";

describe("repeat mode cycle", () => {
  it("cycles off -> all -> one -> off", () => {
    expect(nextRepeatMode("off")).toBe("all");
    expect(nextRepeatMode("all")).toBe("one");
    expect(nextRepeatMode("one")).toBe("off");
  });
});

describe("advanceIndex", () => {
  it("returns the next index while the queue has room", () => {
    expect(advanceIndex(0, 3, false)).toBe(1);
    expect(advanceIndex(1, 3, false)).toBe(2);
  });

  it("wraps to the start only in all-repeat mode", () => {
    expect(advanceIndex(2, 3, true)).toBe(0);
    expect(advanceIndex(2, 3, false)).toBeNull();
  });

  it("returns null for an empty queue", () => {
    expect(advanceIndex(0, 0, true)).toBeNull();
  });
});

describe("buildShuffleOrder", () => {
  it("pins the current track first and shuffles the rest without repeats", () => {
    const order = buildShuffleOrder([1, 2, 3, 4], 2, () => 0);
    expect(order[0]).toBe(2);
    expect(order).toHaveLength(4);
    expect(new Set(order).size).toBe(4);
  });
});

describe("stepShuffled", () => {
  it("walks the order forward and wraps around", () => {
    const order = buildShuffleOrder([1, 2, 3, 4], 1, () => 0.5);
    expect(stepShuffled(order, 1, 1)).toBe(order[1]);
    expect(stepShuffled(order, order[3], 1)).toBe(order[0]);
  });

  it("walks backwards without landing on the current track twice in a row", () => {
    const order = buildShuffleOrder([1, 2, 3, 4], 1, () => 0.5);
    expect(stepShuffled(order, order[1], -1)).toBe(order[0]);
  });

  it("stops at the end of the shuffled order when repeat is off", () => {
    const order = buildShuffleOrder([1, 2, 3, 4], 1, () => 0.5);
    expect(stepShuffled(order, order[3], 1, false)).toBeNull();
    expect(stepShuffled(order, order[0], -1, false)).toBeNull();
  });

  it("wraps to the start of a new cycle in all-repeat mode", () => {
    const order = buildShuffleOrder([1, 2, 3, 4], 1, () => 0.5);
    expect(stepShuffled(order, order[3], 1, true)).toBe(order[0]);
  });

  it("returns null when there is nothing left to play", () => {
    expect(stepShuffled([1], 1, 1)).toBeNull();
  });
});
