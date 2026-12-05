import { describe, expect, it } from "vitest";
import {
  completionThreshold,
  isCompletedListen,
  listeningDelta,
  MIN_COMMIT_SECONDS,
} from "./listening";

describe("listeningDelta", () => {
  it("credits real elapsed playback", () => {
    expect(listeningDelta(10, 11.5, true)).toBeCloseTo(1.5);
  });

  it("credits nothing while paused", () => {
    expect(listeningDelta(10, 11.5, false)).toBe(0);
  });

  it("ignores seeks and long gaps", () => {
    expect(listeningDelta(10, 60, true)).toBe(0);
    expect(listeningDelta(10, 9, true)).toBe(0);
  });

  it("ignores non-finite values", () => {
    expect(listeningDelta(Number.NaN, 5, true)).toBe(0);
    expect(listeningDelta(0, Number.POSITIVE_INFINITY, true)).toBe(0);
  });
});

describe("completion", () => {
  it("caps the threshold at 30 seconds", () => {
    expect(completionThreshold(3600)).toBe(30);
  });

  it("uses 80% for short tracks with a floor", () => {
    expect(completionThreshold(20)).toBe(16);
    expect(completionThreshold(4)).toBe(5);
  });

  it("defaults to 30 seconds for unknown durations", () => {
    expect(completionThreshold(0)).toBe(30);
    expect(completionThreshold(Number.NaN)).toBe(30);
  });

  it("marks a listen complete at the threshold", () => {
    expect(isCompletedListen(15, 20)).toBe(false);
    expect(isCompletedListen(16, 20)).toBe(true);
    expect(isCompletedListen(MIN_COMMIT_SECONDS - 1, 300)).toBe(false);
  });
});
