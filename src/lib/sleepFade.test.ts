import { describe, expect, it } from "vitest";
import { SLEEP_FADE_STEPS, fadeVolume, restoredVolume } from "./sleepFade";

describe("fadeVolume", () => {
  it("starts at the base volume", () => {
    expect(fadeVolume(0, 0.8)).toBeCloseTo(0.8);
  });

  it("reaches silence at the last step", () => {
    expect(fadeVolume(SLEEP_FADE_STEPS, 0.8)).toBe(0);
  });

  it("decreases monotonically", () => {
    let previous = fadeVolume(0, 1);
    for (let step = 1; step <= SLEEP_FADE_STEPS; step += 1) {
      const next = fadeVolume(step, 1);
      expect(next).toBeLessThanOrEqual(previous);
      previous = next;
    }
  });

  it("clamps out-of-range steps and volumes", () => {
    expect(fadeVolume(-5, 1)).toBe(1);
    expect(fadeVolume(99, 1)).toBe(0);
    expect(fadeVolume(0, 5)).toBe(1);
    expect(fadeVolume(0, -2)).toBe(0);
  });
});

describe("restoredVolume", () => {
  it("returns the stored volume after a fade", () => {
    expect(restoredVolume(0.65, false)).toBeCloseTo(0.65);
  });

  it("stays silent while muted", () => {
    expect(restoredVolume(0.65, true)).toBe(0);
  });

  it("clamps bogus values into 0..1", () => {
    expect(restoredVolume(3, false)).toBe(1);
    expect(restoredVolume(-1, false)).toBe(0);
  });
});
