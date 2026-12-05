import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode, RefObject } from "react";
import { getRelatedTracks, getStreamUrl } from "../lib/dataClient";
import {
  blockAudioGraph,
  canProcessSource,
  ensureAudioGraph,
  isAudioGraphBlocked,
  isGraphReady,
  resetAudioGraphFallback,
  resumeAudioGraph,
  sourceOrigin,
} from "../lib/audioGraph";
import {
  abortedPlaybackFailure,
  canRetryStream,
  classifyPlaybackError,
  retryDelayMs,
} from "../lib/playbackErrors";
import { advanceIndex, buildShuffleOrder, nextRepeatMode, stepShuffled } from "../lib/playbackQueue";
import type { RepeatMode } from "../lib/playbackQueue";
import { listeningDelta } from "../lib/listening";
import { clampSeek, isTrackPlayable } from "../lib/playability";
import { fadeVolume, restoredVolume, SLEEP_FADE_MS, SLEEP_FADE_STEPS } from "../lib/sleepFade";
import type { Track } from "../types";
import { trackDuration } from "../types";
import { useUser } from "./UserContext";
import { tr } from "../lib/i18n";

export interface PlayerContextValue {
  currentTrack: Track | null;
  playingTrackId: number | null;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  queue: Track[];
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;
  equalizerActive: boolean;
  play: (track: Track, queue?: Track[]) => void;
  playAt: (tracks: Track[], index: number) => void;
  /** Seek to a lyric timestamp, starting/resuming playback when needed. */
  playFrom: (seconds: number) => void;
  pause: () => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  enqueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (trackId: number) => void;
  moveInQueue: (from: number, to: number) => void;
  clearQueue: () => void;
  next: () => void;
  prev: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setShuffleMode: (enabled: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  clearError: () => void;
  sleepAtMs: number | null;
  setSleepAt: (epochMs: number | null) => void;
  fadeOutAndSleep: () => void;
}

/**
 * Playback position lives in its own context. `timeupdate` fires several times
 * a second; keeping it out of the main player context means only the progress
 * UI re-renders instead of every screen that reads the player.
 */
export interface PlayerTimeValue {
  currentTime: number;
  duration: number;
}

const PlayerTimeContext = createContext<PlayerTimeValue>({ currentTime: 0, duration: 0 });

export function usePlayerTime(): PlayerTimeValue {
  return useContext(PlayerTimeContext);
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const VOLUME_KEY = "tapseda-player-volume";
const MUTE_KEY = "sirw-music-muted";
const SESSION_KEY = "sirw-playback-session";

type SavedSession = {
  track: Track;
  queue: Track[];
  position: number;
  shuffle?: boolean;
  repeat?: RepeatMode;
};

type StartOptions = {
  /** Retry attempt (0 = a deliberate new playback). */
  attempt?: number;
  /** Seek here once metadata is ready. */
  seekTo?: number;
};

function normalizeRepeat(value: unknown): RepeatMode {
  return value === "one" || value === "all" || value === "off" ? value : "off";
}

/**
 * The last track stays on the home-screen widget after the app is killed, so
 * the app has to remember it as well. Without this, tapping play on the widget
 * opened an empty player and the tap looked broken.
 */
function storedSession(): SavedSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (!parsed?.track || typeof parsed.track !== "object") return null;
    const queue = Array.isArray(parsed.queue) && parsed.queue.length > 0 ? parsed.queue : [parsed.track];
    const position = Number(parsed.position);
    return {
      track: parsed.track,
      queue,
      position: Number.isFinite(position) && position > 0 ? position : 0,
      shuffle: Boolean(parsed.shuffle),
      repeat: normalizeRepeat(parsed.repeat),
    };
  } catch {
    return null;
  }
}

function storedVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    if (raw === null) return 0.9;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.9;
  } catch {
    return 0.9;
  }
}

function storedMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function PlayerProvider({
  audioRef,
  children,
}: {
  audioRef: RefObject<HTMLAudioElement>;
  children: ReactNode;
}) {
  const { recordPlay, commitListen, resolveOfflineUrl, settings } = useUser();
  const queueRef = useRef<Track[]>([]);
  const currentRef = useRef<Track | null>(null);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<RepeatMode>("off");
  const loadTokenRef = useRef(0);
  const autoplayRef = useRef(settings.autoplay);
  autoplayRef.current = settings.autoplay;
  // Tracks played during the current playback session.
  const playedRef = useRef<Set<number>>(new Set());
  // Where to seek after restoring a session; 0 means "start from the top".
  const resumePositionRef = useRef(0);
  // Shuffled id order; the visible queue keeps its original order so it can be
  // restored when shuffle is turned off.
  const shuffleOrderRef = useRef<number[]>([]);

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [error, setError] = useState<string | null>(null);
  const [equalizerActive, setEqualizerActive] = useState(() => !isAudioGraphBlocked());
  const [volume, setVolumeState] = useState(storedVolume);
  const [muted, setMuted] = useState(storedMuted);
  const [sleepAtMs, setSleepAtMs] = useState<number | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const fadeTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryAttemptsRef = useRef(0);

  // Listening accounting: only elapsed playing time counts.
  const listenRef = useRef<{ track: Track | null; seconds: number; lastTime: number }>({
    track: null,
    seconds: 0,
    lastTime: 0,
  });

  // Restore the last track so the player (and the widget that mirrors it) is
  // never empty after a cold start. Nothing is auto-played.
  useEffect(() => {
    const saved = storedSession();
    if (!saved) return;
    queueRef.current = saved.queue;
    currentRef.current = saved.track;
    resumePositionRef.current = saved.position;
    shuffleRef.current = Boolean(saved.shuffle);
    repeatRef.current = normalizeRepeat(saved.repeat);
    setQueue(saved.queue);
    setCurrentTrack(saved.track);
    setCurrentTime(saved.position);
    setDuration(trackDuration(saved.track));
    setShuffle(shuffleRef.current);
    setRepeat(repeatRef.current);
  }, []);

  // Persist lazily (every few seconds) instead of on every tick.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const track = currentRef.current;
      if (!track) return;
      try {
        window.localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            track,
            queue: queueRef.current,
            position: audioRef.current?.currentTime ?? 0,
            shuffle: shuffleRef.current,
            repeat: repeatRef.current,
          }),
        );
      } catch {
        // Storage full or blocked: resume is a convenience, not a requirement.
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [audioRef]);

  const cancelFade = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    const audio = audioRef.current;
    if (audio) audio.volume = restoredVolume(volumeRef.current, mutedRef.current);
  }, [audioRef]);

  const cancelRetry = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    retryAttemptsRef.current = 0;
  }, []);

  const flushListen = useCallback(() => {
    const entry = listenRef.current;
    if (entry.track && entry.seconds > 0) {
      commitListen(entry.track, entry.seconds);
    }
    entry.seconds = 0;
  }, [commitListen]);
  const flushListenRef = useRef(flushListen);
  flushListenRef.current = flushListen;

  const beginListen = useCallback((track: Track, at: number) => {
    if (listenRef.current.track?.id !== track.id) {
      flushListenRef.current();
      listenRef.current = { track, seconds: 0, lastTime: at };
    } else {
      listenRef.current.lastTime = at;
    }
  }, []);

  const start = useCallback(
    async (track: Track, options: StartOptions = {}) => {
      const audio = audioRef.current;
      if (!audio) return;
      const token = ++loadTokenRef.current;
      if (!options.attempt) {
        cancelRetry();
        cancelFade();
      }
      setError(null);
      setCurrentTime(0);
      setDuration(trackDuration(track));
      beginListen(track, 0);
      try {
        const offlineUrl = await resolveOfflineUrl(track);
        // TapSeda rows must always resolve a fresh signed URL: a stored
        // stream_url may be an expired signature. External previews have a
        // stable direct URL.
        const streamUrl =
          offlineUrl ??
          (track.source === "tapseda" || !track.stream_url
            ? await getStreamUrl(track.slug)
            : track.stream_url);
        if (token !== loadTokenRef.current) return;
        const origin = sourceOrigin(streamUrl);
        if (!isAudioGraphBlocked(origin) && (await canProcessSource(streamUrl))) {
          if (ensureAudioGraph(audio)) {
            await resumeAudioGraph();
          } else {
            resetAudioGraphFallback(audio);
            setEqualizerActive(false);
          }
        } else {
          blockAudioGraph(origin);
          resetAudioGraphFallback(audio);
          setEqualizerActive(false);
        }
        // A previous fade (or a muted element) must never leave the next track
        // silent while the slider shows a normal level.
        audio.volume = restoredVolume(volumeRef.current, mutedRef.current);
        audio.src = streamUrl;
        audio.load();
        await audio.play();
        if (token !== loadTokenRef.current) return;
        retryAttemptsRef.current = 0;
        const resumeAt = options.seekTo ?? resumePositionRef.current;
        if (resumeAt >= 0) {
          resumePositionRef.current = 0;
          const limit = audio.duration || trackDuration(track);
          const target = clampSeek(resumeAt, limit);
          if (target !== null && (limit === 0 || target < limit - 3)) {
            try {
              audio.currentTime = target;
            } catch {
              // Seeking can fail on a stream that has not buffered yet.
            }
          }
        }
      } catch (cause) {
        if (token !== loadTokenRef.current) return;
        // A current-attempt AbortError used to be swallowed, which left the
        // play button doing nothing with no message and no retry.
        const aborted = cause instanceof DOMException && cause.name === "AbortError";
        const failure = aborted ? abortedPlaybackFailure() : classifyPlaybackError(cause);
        const attempt = options.attempt ?? 0;
        if (failure.retryable && canRetryStream(attempt) && retryTimerRef.current === null) {
          retryAttemptsRef.current = attempt + 1;
          const preserve = options.seekTo ?? 0;
          retryTimerRef.current = window.setTimeout(() => {
            retryTimerRef.current = null;
            void start(track, { attempt: attempt + 1, seekTo: preserve });
          }, retryDelayMs(attempt));
        } else {
          setError(failure.message);
        }
      }
    },
    [audioRef, beginListen, cancelFade, cancelRetry, resolveOfflineUrl],
  );
  const startRef = useRef(start);
  startRef.current = start;

  /** Reconnect to a stream after the element reports a temporary failure. */
  const recoverStream = useCallback((preserveSeconds: number) => {
    const track = listenRef.current.track ?? currentRef.current;
    if (!track || retryTimerRef.current !== null) return;
    const attempt = retryAttemptsRef.current;
    if (!canRetryStream(attempt)) {
      setError(classifyPlaybackError(new Error("network")).message);
      return;
    }
    retryAttemptsRef.current = attempt + 1;
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      void startRef.current(track, { attempt: attempt + 1, seekTo: preserveSeconds });
    }, retryDelayMs(attempt));
  }, []);

  /** Fade the master volume out over a few seconds, then stop playback. */
  const fadeOutAndSleep = useCallback(() => {
    const audio = audioRef.current;
    cancelFade();
    if (!audio) {
      setIsPlaying(false);
      setSleepAtMs(null);
      return;
    }
    const base = restoredVolume(volumeRef.current, mutedRef.current);
    let step = 0;
    fadeTimerRef.current = window.setInterval(() => {
      step += 1;
      try {
        audio.volume = fadeVolume(step, base, SLEEP_FADE_STEPS);
      } catch {
        // Audio element may already be torn down.
      }
      if (step >= SLEEP_FADE_STEPS) {
        if (fadeTimerRef.current !== null) window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
        try {
          audio.pause();
        } catch {
          // Ignore pause races with a seek.
        }
        // Restore immediately: the element is paused, so this is inaudible, and
        // the next play starts at the user's real volume.
        audio.volume = base;
        flushListenRef.current();
        setIsPlaying(false);
        setSleepAtMs(null);
      }
    }, SLEEP_FADE_MS / SLEEP_FADE_STEPS);
  }, [audioRef, cancelFade]);

  const setSleepAt = useCallback(
    (epochMs: number | null) => {
      if (epochMs === null) cancelFade();
      setSleepAtMs(epochMs);
    },
    [cancelFade],
  );

  // Sleep timer: fires at the requested epoch and fades out before pausing.
  useEffect(() => {
    if (sleepAtMs === null) return;
    const remaining = sleepAtMs - Date.now();
    if (remaining <= 0) {
      fadeOutAndSleep();
      return;
    }
    const timer = window.setTimeout(() => fadeOutAndSleep(), remaining);
    return () => window.clearTimeout(timer);
  }, [sleepAtMs, fadeOutAndSleep]);

  // Never leave a fade interval running after the provider unmounts.
  useEffect(
    () => () => {
      if (fadeTimerRef.current !== null) window.clearInterval(fadeTimerRef.current);
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
      flushListenRef.current();
    },
    [],
  );

  const play = useCallback(
    (track: Track, nextQueue?: Track[]) => {
      if (!isTrackPlayable(track)) {
        setError(tr("This track is not available for playback right now.", "این آهنگ در حال حاضر قابل پخش نیست."));
        return;
      }
      const resolvedQueue =
        nextQueue && nextQueue.length > 0
          ? nextQueue
          : queueRef.current.length > 0
            ? queueRef.current
            : [track];
      const withTrack = resolvedQueue.some((item) => item.id === track.id) ? resolvedQueue : [track, ...resolvedQueue];
      const sameQueue =
        queueRef.current.length === withTrack.length &&
        queueRef.current.every((item, index) => item.id === withTrack[index].id);
      if (!sameQueue) {
        playedRef.current.clear();
        shuffleOrderRef.current = [];
      }
      resumePositionRef.current = 0;
      queueRef.current = withTrack;
      currentRef.current = track;
      playedRef.current.add(track.id);
      setQueue(withTrack);
      setCurrentTrack(track);
      recordPlay(track);
      void start(track);
    },
    [recordPlay, start],
  );

  const playAt = useCallback(
    (tracks: Track[], index: number) => {
      const track = tracks[index];
      if (!track) return;
      play(track, tracks);
    },
    [play],
  );

  const playFrom = useCallback(
    (seconds: number) => {
      const track = currentRef.current;
      if (!track || !isTrackPlayable(track)) return;
      const limit = trackDuration(track);
      const target = clampSeek(seconds, limit);
      if (target === null) return;
      const audio = audioRef.current;
      const resume = audio && audio.src && !audio.error;
      if (resume) {
        cancelFade();
        resumePositionRef.current = 0;
        try {
          audio.currentTime = target;
        } catch {
          // Ignore an unbuffered seek; the load handler will not overwrite it.
        }
        setCurrentTime(target);
        audio.volume = restoredVolume(volumeRef.current, mutedRef.current);
        if (audio.paused) {
          void audio.play().catch((cause: unknown) => {
            if (cause instanceof DOMException && cause.name === "AbortError") return;
            setError(classifyPlaybackError(cause).message);
          });
        }
      } else {
        void start(track, { seekTo: target });
      }
    },
    [audioRef, cancelFade, start],
  );

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, [audioRef]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentRef.current) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    cancelFade();
    // Re-apply the intended level before every resume: this is what makes the
    // sleep-timer fade safe.
    audio.volume = restoredVolume(volumeRef.current, mutedRef.current);
    if (audio.src) {
      if (!isAudioGraphBlocked(sourceOrigin(audio.src)) && isGraphReady()) {
        void resumeAudioGraph();
      }
      void audio.play().catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(classifyPlaybackError(cause).message);
      });
    } else {
      void start(currentRef.current);
    }
  }, [audioRef, cancelFade, start]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maximum = Number.isFinite(audio.duration) ? audio.duration : duration;
      const safe = clampSeek(seconds, maximum) ?? 0;
      audio.currentTime = safe;
      setCurrentTime(safe);
      const entry = listenRef.current;
      entry.lastTime = safe;
    },
    [audioRef, duration],
  );

  const setVolume = useCallback(
    (nextVolume: number) => {
      const safe = Math.min(Math.max(nextVolume, 0), 1);
      setVolumeState(safe);
      if (audioRef.current) audioRef.current.volume = restoredVolume(safe, mutedRef.current);
      try {
        window.localStorage.setItem(VOLUME_KEY, String(safe));
      } catch {
        // Private browsing may block storage; playback still works.
      }
    },
    [audioRef],
  );

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current;
      if (audioRef.current) audioRef.current.muted = next;
      try {
        window.localStorage.setItem(MUTE_KEY, String(next));
      } catch {
        // Ignore storage failures.
      }
      return next;
    });
  }, [audioRef]);

  const enqueue = useCallback((track: Track) => {
    if (queueRef.current.some((item) => item.id === track.id)) return;
    queueRef.current = [...queueRef.current, track];
    shuffleOrderRef.current = [];
    setQueue(queueRef.current);
  }, []);

  const playNext = useCallback((track: Track) => {
    const current = currentRef.current;
    const filtered = queueRef.current.filter((item) => item.id !== track.id);
    if (!current) {
      queueRef.current = [track, ...filtered];
    } else {
      const index = filtered.findIndex((item) => item.id === current.id);
      const insertAt = index < 0 ? 0 : index + 1;
      queueRef.current = [...filtered.slice(0, insertAt), track, ...filtered.slice(insertAt)];
    }
    shuffleOrderRef.current = [];
    setQueue(queueRef.current);
  }, []);

  const removeFromQueue = useCallback((trackId: number) => {
    queueRef.current = queueRef.current.filter((item) => item.id !== trackId);
    shuffleOrderRef.current = [];
    setQueue(queueRef.current);
  }, []);

  const moveInQueue = useCallback((from: number, to: number) => {
    const items = [...queueRef.current];
    if (from < 0 || from >= items.length || to < 0 || to >= items.length) return;
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    queueRef.current = items;
    shuffleOrderRef.current = [];
    setQueue(items);
  }, []);

  const clearQueue = useCallback(() => {
    queueRef.current = currentRef.current ? [currentRef.current] : [];
    shuffleOrderRef.current = [];
    setQueue(queueRef.current);
  }, []);

  const suggestBusyRef = useRef(false);
  const extendWithSuggestions = useCallback(
    async (seed: Track) => {
      if (suggestBusyRef.current) return;
      suggestBusyRef.current = true;
      try {
        const related = await getRelatedTracks(seed, 10);
        if (currentRef.current?.id !== seed.id) return;
        const known = new Set(queueRef.current.map((item) => item.id));
        const fresh = related.filter((item) => !known.has(item.id));
        if (fresh.length === 0) return;
        queueRef.current = [...queueRef.current, ...fresh];
        setQueue(queueRef.current);
        play(fresh[0], queueRef.current);
      } catch {
        // Suggestions are best-effort: the queue simply ends.
      } finally {
        suggestBusyRef.current = false;
      }
    },
    [play],
  );

  const ensureShuffleOrder = useCallback(() => {
    const ids = queueRef.current.map((item) => item.id);
    const currentId = currentRef.current?.id;
    const valid =
      shuffleOrderRef.current.length === ids.length &&
      ids.every((id) => shuffleOrderRef.current.includes(id));
    if (!valid || currentId === undefined) {
      shuffleOrderRef.current = buildShuffleOrder(ids, currentId ?? -1);
    }
    return shuffleOrderRef.current;
  }, []);

  const next = useCallback(() => {
    const items = queueRef.current;
    const current = currentRef.current;
    if (items.length === 0 || !current) return;
    flushListenRef.current();
    if (shuffleRef.current && items.length > 1) {
      const target = stepShuffled(
        ensureShuffleOrder(),
        current.id,
        1,
        repeatRef.current === "all",
      );
      if (target !== null) {
        const track = items.find((item) => item.id === target);
        if (track) {
          play(track, items);
          return;
        }
      }
      // The shuffled order is used up and all-repeat is off: end the queue
      // instead of silently falling back to playlist order.
      if (autoplayRef.current) void extendWithSuggestions(current);
      else audioRef.current?.pause();
      return;
    }
    const position = items.findIndex((item) => item.id === current.id);
    const target = advanceIndex(position, items.length, repeatRef.current === "all");
    if (target !== null) {
      play(items[target], items);
      return;
    }
    // End of the queue: only related-track autoplay may keep the session alive.
    if (autoplayRef.current) void extendWithSuggestions(current);
    else audioRef.current?.pause();
  }, [audioRef, ensureShuffleOrder, extendWithSuggestions, play]);

  const prev = useCallback(() => {
    const items = queueRef.current;
    const current = currentRef.current;
    if (items.length === 0 || !current) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      listenRef.current.lastTime = 0;
      return;
    }
    flushListenRef.current();
    if (shuffleRef.current && items.length > 1) {
      const target = stepShuffled(ensureShuffleOrder(), current.id, -1);
      const track = target === null ? null : items.find((item) => item.id === target);
      if (track) {
        play(track, items);
        return;
      }
    }
    const position = items.findIndex((item) => item.id === current.id);
    play(items[(position - 1 + items.length) % items.length], items);
  }, [audioRef, ensureShuffleOrder, play]);

  const toggleShuffle = useCallback(() => {
    shuffleRef.current = !shuffleRef.current;
    shuffleOrderRef.current = shuffleRef.current ? ensureShuffleOrder() : [];
    setShuffle(shuffleRef.current);
  }, [ensureShuffleOrder]);

  const setShuffleMode = useCallback(
    (enabled: boolean) => {
      shuffleRef.current = enabled;
      shuffleOrderRef.current = enabled ? ensureShuffleOrder() : [];
      setShuffle(enabled);
    },
    [ensureShuffleOrder],
  );

  const toggleRepeat = useCallback(() => {
    repeatRef.current = nextRepeatMode(repeatRef.current);
    setRepeat(repeatRef.current);
  }, []);

  const setRepeatMode = useCallback((mode: RepeatMode) => {
    repeatRef.current = mode;
    setRepeat(mode);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      const now = audio.currentTime || 0;
      const entry = listenRef.current;
      const track = currentRef.current;
      if (track && entry.track?.id !== track.id) {
        entry.track = track;
        entry.seconds = 0;
        entry.lastTime = now;
      }
      entry.seconds += listeningDelta(entry.lastTime, now, !audio.paused);
      entry.lastTime = now;
      setCurrentTime(now);
    };
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      setIsPlaying(false);
      flushListenRef.current();
    };
    const onEnded = () => {
      flushListenRef.current();
      if (repeatRef.current === "one") {
        audio.volume = restoredVolume(volumeRef.current, mutedRef.current);
        audio.currentTime = 0;
        listenRef.current.lastTime = 0;
        void audio.play().catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === "AbortError") return;
          setError(classifyPlaybackError(cause).message);
        });
        return;
      }
      next();
    };
    const onError = () => {
      if (!audio.src) return;
      // MediaError codes: 1 aborted (ignore), 2 network, 3 decode, 4 source.
      const code = audio.error?.code ?? 2;
      if (code === 1) return;
      recoverStream(audio.currentTime || 0);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [audioRef, next, recoverStream]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") flushListenRef.current();
    };
    window.addEventListener("pagehide", onHidden);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", onHidden);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = restoredVolume(volume, muted);
  }, [audioRef, volume, muted]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [audioRef, muted]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      playingTrackId: currentTrack?.id ?? null,
      isPlaying,
      volume,
      muted,
      queue,
      shuffle,
      repeat,
      error,
      equalizerActive,
      play,
      playAt,
      playFrom,
      pause,
      toggle,
      seek,
      setVolume,
      toggleMute,
      enqueue,
      playNext,
      removeFromQueue,
      moveInQueue,
      clearQueue,
      next,
      prev,
      toggleShuffle,
      toggleRepeat,
      setShuffleMode,
      setRepeatMode,
      clearError,
      sleepAtMs,
      setSleepAt,
      fadeOutAndSleep,
    }),
    [
      currentTrack,
      isPlaying,
      volume,
      muted,
      queue,
      shuffle,
      repeat,
      error,
      equalizerActive,
      play,
      playAt,
      playFrom,
      pause,
      toggle,
      seek,
      setVolume,
      toggleMute,
      enqueue,
      playNext,
      removeFromQueue,
      moveInQueue,
      clearQueue,
      next,
      prev,
      toggleShuffle,
      toggleRepeat,
      setShuffleMode,
      setRepeatMode,
      clearError,
      sleepAtMs,
      setSleepAt,
      fadeOutAndSleep,
    ],
  );

  const timeValue = useMemo<PlayerTimeValue>(() => ({ currentTime, duration }), [currentTime, duration]);

  return (
    <PlayerContext.Provider value={value}>
      <PlayerTimeContext.Provider value={timeValue}>{children}</PlayerTimeContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer must be used inside PlayerProvider");
  return context;
}
