import { tr } from "./i18n";

/**
 * Classifies playback failures into a small, user-safe vocabulary. Raw error
 * text can contain URLs, headers or upstream details, so it is never shown.
 */

export type PlaybackFailureKind = "network" | "access" | "decoder" | "unknown";

export interface PlaybackFailure {
  kind: PlaybackFailureKind;
  /** Safe to retry automatically (temporary network problem). */
  retryable: boolean;
  message: string;
}

/** Two automatic re-resolutions are enough; anything more is a storm. */
export const MAX_STREAM_RETRIES = 2;

/**
 * `load()` racing a pending `play()` aborts the current attempt. That is not a
 * dead track — retrying with a fresh source is safe and beats a silent button.
 */
export function abortedPlaybackFailure(): PlaybackFailure {
  return {
    kind: "network",
    retryable: true,
    message: tr(
      "The connection dropped. Reconnecting…",
      "ارتباط قطع شد. در حال اتصال دوباره…",
    ),
  };
}

/** Exponential-ish backoff for the retry attempts. */
export function retryDelayMs(attempt: number): number {
  if (attempt <= 0) return 400;
  if (attempt === 1) return 1200;
  return 3000;
}

export function canRetryStream(attempt: number): boolean {
  return attempt < MAX_STREAM_RETRIES;
}

function statusFrom(cause: unknown): number | null {
  const text =
    cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
  const match = text.match(/\b(401|403|404|410|429|5\d\d)\b/);
  return match ? Number(match[1]) : null;
}

function kindOf(cause: unknown): string {
  if (cause && typeof cause === "object" && "kind" in cause) {
    const kind = (cause as { kind?: unknown }).kind;
    if (typeof kind === "string") return kind;
  }
  return "";
}

export function classifyPlaybackError(cause: unknown): PlaybackFailure {
  const status = statusFrom(cause);
  const kind = kindOf(cause);
  const mediaCode =
    cause && typeof cause === "object" && "code" in cause
      ? Number((cause as { code?: unknown }).code)
      : null;

  // Access gates are permanent for this track: never retry them. A 401/403 can
  // mean either a missing account or an exhausted free-play quota; both land on
  // the account-aware copy so the user knows what to do instead of seeing a
  // generic "track not available" for a quota problem.
  if (status === 401 || status === 403 || status === 410) {
    const failureText = cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
    const accountGated = /(login_required|free_plays|free plays|account|signin|sign in)/i.test(failureText);
    return {
      kind: "access",
      retryable: false,
      message: accountGated
        ? tr(
            "This track needs an account on the catalogue. The free listening limit has been reached.",
            "این آهنگ به حساب تپسد نیاز دارد. سقف شنیدن رایگان به پایان رسیده است.",
          )
        : tr(
            "This track is not available for playback right now.",
            "این آهنگ در حال حاضر قابل پخش نیست.",
          ),
    };
  }
  if (status === 404) {
    return {
      kind: "access",
      retryable: false,
      message: tr(
        "This track could not be found. Try another one.",
        "این آهنگ پیدا نشد. آهنگ دیگری را امتحان کنید.",
      ),
    };
  }

  // MediaError: 1 aborted, 2 network, 3 decode, 4 unsupported source.
  if (mediaCode === 3 || mediaCode === 4) {
    return {
      kind: "decoder",
      retryable: false,
      message: tr(
        "This track could not be played. Try another one.",
        "این آهنگ پخش نشد. آهنگ دیگری را امتحان کنید.",
      ),
    };
  }
  if (mediaCode === 2) {
    return {
      kind: "network",
      retryable: true,
      message: tr(
        "The connection dropped. Reconnecting…",
        "ارتباط قطع شد. در حال اتصال دوباره…",
      ),
    };
  }

  if (kind === "cors" || kind === "network" || status === 429 || (status !== null && status >= 500)) {
    return {
      kind: "network",
      retryable: true,
      message: tr(
        "You appear to be offline. Check your connection and try again.",
        "به نظر می‌رسد آفلاین هستید. اتصال را بررسی و دوباره تلاش کنید.",
      ),
    };
  }

  // The native bridge reports transient resolution failures (timeouts, reset
  // connections, expired Cloudflare clearance) as plain strings without a
  // status code. Treating those as permanent made a single blip look like a
  // dead track, so they get the same bounded retry as other network errors.
  if (kind === "tauri") {
    return {
      kind: "network",
      retryable: true,
      message: tr(
        "The connection dropped. Reconnecting…",
        "ارتباط قطع شد. در حال اتصال دوباره…",
      ),
    };
  }

  if (status !== null) {
    return {
      kind: "access",
      retryable: false,
      message: tr(
        "This track is not available for playback right now.",
        "این آهنگ در حال حاضر قابل پخش نیست.",
      ),
    };
  }

  return {
    kind: "unknown",
    retryable: false,
    message: tr(
      "Playback stopped unexpectedly. Tap play to try again.",
      "پخش به‌طور غیرمنتظره متوقف شد. برای تلاش دوباره پخش را بزنید.",
    ),
  };
}
