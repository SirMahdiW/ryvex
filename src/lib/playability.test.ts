import { describe, expect, it } from "vitest";
import { clampSeek, isTrackPlayable } from "./playability";

describe("isTrackPlayable", () => {
  it("allows active rows with no access gate", () => {
    expect(isTrackPlayable({ is_active: true, listen_access: null })).toBe(true);
    expect(isTrackPlayable({ is_active: true, listen_access: "ok" })).toBe(true);
  });

  it("blocks restricted or inactive rows", () => {
    expect(isTrackPlayable({ is_active: true, listen_access: "premium" })).toBe(false);
    expect(isTrackPlayable({ is_active: false, listen_access: "ok" })).toBe(false);
  });
});

describe("clampSeek", () => {
  it("returns a valid target inside the track", () => {
    expect(clampSeek(12, 200)).toBe(12);
  });

  it("clamps past the end", () => {
    expect(clampSeek(500, 200)).toBe(200);
  });

  it("rejects unusable timestamps", () => {
    expect(clampSeek(-1, 200)).toBeNull();
    expect(clampSeek(Number.NaN, 200)).toBeNull();
  });

  it("passes the value through when duration is unknown", () => {
    expect(clampSeek(42, 0)).toBe(42);
    expect(clampSeek(42, Number.NaN)).toBe(42);
  });
});
