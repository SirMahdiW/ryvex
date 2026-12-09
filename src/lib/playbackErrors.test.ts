import { describe, expect, it } from "vitest";
import {
  MAX_STREAM_RETRIES,
  canRetryStream,
  classifyPlaybackError,
  retryDelayMs,
} from "./playbackErrors";

describe("retry policy", () => {
  it("allows a bounded number of automatic retries", () => {
    expect(canRetryStream(0)).toBe(true);
    expect(canRetryStream(MAX_STREAM_RETRIES - 1)).toBe(true);
    expect(canRetryStream(MAX_STREAM_RETRIES)).toBe(false);
  });

  it("backs off with each attempt", () => {
    expect(retryDelayMs(0)).toBeLessThan(retryDelayMs(1));
    expect(retryDelayMs(1)).toBeLessThan(retryDelayMs(2));
  });
});

describe("classifyPlaybackError", () => {
  it("never retries access gates", () => {
    for (const status of [401, 403, 410]) {
      const failure = classifyPlaybackError(new Error(`HTTP ${status}`));
      expect(failure.kind).toBe("access");
      expect(failure.retryable).toBe(false);
    }
  });

  it("reports an exhausted free-play quota as an account gate", () => {
    const failure = classifyPlaybackError(
      new Error("HTTP 403 access login_required free_plays_remaining 0"),
    );
    expect(failure.kind).toBe("access");
    expect(failure.retryable).toBe(false);
    expect(failure.message).toBe(
      "This track needs an account on the catalogue. The free listening limit has been reached.",
    );
  });

  it("treats a missing track as permanent", () => {
    const failure = classifyPlaybackError(new Error("HTTP 404"));
    expect(failure.kind).toBe("access");
    expect(failure.retryable).toBe(false);
  });

  it("retries network media errors", () => {
    const failure = classifyPlaybackError({ code: 2 });
    expect(failure.kind).toBe("network");
    expect(failure.retryable).toBe(true);
  });

  it("does not retry decode or unsupported-source errors", () => {
    for (const code of [3, 4]) {
      const failure = classifyPlaybackError({ code });
      expect(failure.kind).toBe("decoder");
      expect(failure.retryable).toBe(false);
    }
  });

  it("retries transient server failures", () => {
    expect(classifyPlaybackError(new Error("HTTP 503")).retryable).toBe(true);
    expect(classifyPlaybackError(new Error("HTTP 429")).retryable).toBe(true);
  });

  it("retries transient native bridge failures", () => {
    const failure = classifyPlaybackError({ kind: "tauri", message: "connection reset" });
    expect(failure.kind).toBe("network");
    expect(failure.retryable).toBe(true);
  });

  it("defaults unknown failures to a safe message", () => {
    const failure = classifyPlaybackError(new Error("boom"));
    expect(failure.kind).toBe("unknown");
    expect(failure.message.length).toBeGreaterThan(0);
  });
});
