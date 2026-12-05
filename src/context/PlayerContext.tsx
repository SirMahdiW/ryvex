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
import { blockAudioGraph, canProcessSource, ensureAudioGraph, isAudioGraphBlocked, isGraphReady, resumeAudioGraph } from "../lib/audioGraph";
import type { Track } from "../types";
import { useUser } from "./UserContext";
import { tr } from "../lib/i18n";

interface PlayerContextValue {
  currentTrack: Track | null;
  playingTrackId: number | null;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  queue: Track[];
  shuffle: boolean;
  repeat: boolean;
  error: string | null;
  equalizerActive: boolean;
  play: (track: Track, queue?: Track[]) => void;
  playAt: (tracks: Track[], index: number) => void;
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
};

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
  const { recordPlay, resolveOfflineUrl, settings } = useUser();
  const queueRef = useRef<Track[]>([]);
  const currentRef = useRef<Track | null>(null);
  const shuffleRef = useRef(false);
  const repeatRef = useRef(false);
  const loadTokenRef = useRef(0);
  const autoplayRef = useRef(settings.autoplay);
  autoplayRef.current = settings.autoplay;
  // Tracks played during the current playback session; `next` skips over them
  // so a playlist hands over to its first unplayed track.
  const playedRef = useRef<Set<number>>(new Set());
  // Where to seek after restoring a session; 0 means "start from the top".
  const resumePositionRef = useRef(0);

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [equalizerActive, setEqualizerActive] = useState(() => !isAudioGraphBlocked());
  const [volume, setVolumeState] = useState(storedVolume);
  const [muted, setMuted] = useState(storedMuted);
  const [sleepAtMs, setSleepAtMs] = useState<number | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Restore the last track so the player (and the widget that mirrors it) is
  // never empty after a cold start. Nothing is auto-played: the user or the
  // widget's play button starts it.
  useEffect(() => {
    const saved = storedSession();
    if (!saved) return;
    queueRef.current = saved.queue;
    currentRef.current = saved.track;
    resumePositionRef.current = saved.position;
    setQueue(saved.queue);
    setCurrentTrack(saved.track);
    setCurrentTime(saved.position);
    setDuration(saved.track.duration_seconds ?? saved.track.duration ?? 0);
  }, []);

  // Persist lazily (every few seconds) instead of on every tick.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const track = currentRef.current;
      if (!track) return;
      try {
        window.localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ track, queue: queueRef.current, position: audioRef.current?.currentTime ?? 0 }),
        );
      } catch {
        // Storage full or blocked: resume is a convenience, not a requirement.
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [audioRef]);

  /** Fade the master volume out over a few seconds, then stop playback. */
  const fadeOutAndSleep = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      setIsPlaying(false);
      setSleepAtMs(null);
      return;
    }
    const steps = 12;
    const fadeMs = 4000;
    let step = 0;
    const tick = () => {
      step += 1;
      const next = Math.max(0, (1 - step / steps) * (mutedRef.current ? 0 : volumeRef.current));
      try {
        audio.volume = next;
      } catch {
        // Audio element may already be torn down.
      }
      if (step >= steps) {
        try {
          void audio.pause();
        } catch {
          // Ignore pause races with a seek.
        }
        setIsPlaying(false);
        setSleepAtMs(null);
        return;
      }
      window.setTimeout(tick, fadeMs / steps);
    };
    tick();
  }, [audioRef]);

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

  const start = useCallback(
    async (track: Track) => {
      const audio = audioRef.current;
      if (!audio) return;
      const token = ++loadTokenRef.current;
      setError(null);
      setCurrentTime(0);
      setDuration(track.duration_seconds ?? track.duration ?? 0);
      try {
        const offlineUrl = await resolveOfflineUrl(track);
        const streamUrl = offlineUrl ?? track.stream_url ?? (await getStreamUrl(track.slug));
        if (token !== loadTokenRef.current) return;
        if (!isAudioGraphBlocked() && (await canProcessSource(streamUrl))) {
          ensureAudioGraph(audio);
          await resumeAudioGraph();
        } else {
          blockAudioGraph();
          setEqualizerActive(false);
        }
        audio.src = streamUrl;
        audio.load();
        await audio.play();
        const resumeAt = resumePositionRef.current;
        if (resumeAt > 0) {
          resumePositionRef.current = 0;
          const limit = audio.duration || (track.duration_seconds ?? track.duration ?? 0);
          if (!Number.isFinite(limit) || limit === 0 || resumeAt < limit - 3) {
            try {
              audio.currentTime = resumeAt;
            } catch {
              // Seeking can fail on a stream that has not buffered yet.
            }
          }
        }
      } catch (cause) {
        if (token !== loadTokenRef.current) return;
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : tr("Could not start playback.", "پخش شروع نشد."));
      }
    },
    [audioRef, resolveOfflineUrl],
  );

  const play = useCallback(
    (track: Track, nextQueue?: Track[]) => {
      const resolvedQueue =
        nextQueue && nextQueue.length > 0
          ? nextQueue
          : queueRef.current.length > 0
            ? queueRef.current
            : [track];
      const withTrack = resolvedQueue.some((item) => item.id === track.id) ? resolvedQueue : [track, ...resolvedQueue];
      // A brand-new queue starts a fresh "played" set, otherwise tracks played
      // earlier in the session would be treated as already played forever.
      const sameQueue =
        queueRef.current.length === withTrack.length &&
        queueRef.current.every((item, index) => item.id === withTrack[index].id);
      if (!sameQueue) playedRef.current.clear();
      // A deliberate play starts from the top, never from the restored position.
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
    if (audio.src) {
      if (!isAudioGraphBlocked() && isGraphReady()) {
        void resumeAudioGraph();
      }
      void audio.play().catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : tr("Could not resume playback.", "ادامه‌ی پخش ممکن نشد."));
      });
    } else {
      void start(currentRef.current);
    }
  }, [audioRef, start]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maximum = Number.isFinite(audio.duration) ? audio.duration : duration;
      const safe = Math.min(Math.max(seconds, 0), maximum || 0);
      audio.currentTime = safe;
      setCurrentTime(safe);
    },
    [audioRef, duration],
  );

  const setVolume = useCallback(
    (nextVolume: number) => {
      const safe = Math.min(Math.max(nextVolume, 0), 1);
      setVolumeState(safe);
      if (audioRef.current) audioRef.current.volume = safe;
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
    setQueue(queueRef.current);
  }, []);

  const removeFromQueue = useCallback(
    (trackId: number) => {
      queueRef.current = queueRef.current.filter((item) => item.id !== trackId);
      setQueue(queueRef.current);
    },
    [],
  );

  const moveInQueue = useCallback((from: number, to: number) => {
    const items = [...queueRef.current];
    if (from < 0 || from >= items.length || to < 0 || to >= items.length) return;
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    queueRef.current = items;
    setQueue(items);
  }, []);

  const clearQueue = useCallback(() => {
    queueRef.current = currentRef.current ? [currentRef.current] : [];
    setQueue(queueRef.current);
  }, []);

  // When the queue runs out and autoplay is on, keep the session going with
  // tracks related to what just finished instead of stopping dead.
  const suggestBusyRef = useRef(false);
  const extendWithSuggestions = useCallback(
    async (seed: Track) => {
      if (suggestBusyRef.current) return;
      suggestBusyRef.current = true;
      try {
        const related = await getRelatedTracks(seed, 10);
        // The listener may have started another track while the related list
        // was loading; never hijack playback in that case.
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

  const next = useCallback(() => {
    const items = queueRef.current;
    const current = currentRef.current;
    if (items.length === 0 || !current) return;
    if (shuffleRef.current && items.length > 1) {
      let index = Math.floor(Math.random() * items.length);
      if (items[index].id === current.id) index = (index + 1) % items.length;
      play(items[index], items);
      return;
    }
    const position = items.findIndex((item) => item.id === current.id);

    // Advance strictly one step through the queue. The old implementation
    // skipped every track that had ever been played in the session, so once a
    // queue had been heard through, `next()` ran past its end and the player
    // stopped dead instead of continuing.
    if (position >= 0 && position < items.length - 1) {
      const target = items[position + 1];
      playedRef.current.add(target.id);
      play(target, items);
      return;
    }
    if (position < 0) {
      play(items[0], items);
      return;
    }

    // End of the queue: only related-track autoplay may keep the session alive.
    if (autoplayRef.current) void extendWithSuggestions(current);
    else audioRef.current?.pause();
  }, [audioRef, play, extendWithSuggestions]);

  const prev = useCallback(() => {
    const items = queueRef.current;
    const current = currentRef.current;
    if (items.length === 0 || !current) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const position = items.findIndex((item) => item.id === current.id);
    play(items[(position - 1 + items.length) % items.length], items);
  }, [audioRef, play]);

  const toggleShuffle = useCallback(() => {
    shuffleRef.current = !shuffleRef.current;
    setShuffle(shuffleRef.current);
  }, []);

  const toggleRepeat = useCallback(() => {
    repeatRef.current = !repeatRef.current;
    setRepeat(repeatRef.current);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (repeatRef.current) {
        audio.currentTime = 0;
        void audio.play().catch((cause: unknown) => {
          console.error("Repeat playback failed", cause);
          setError(cause instanceof Error ? cause.message : tr("Could not replay the track.", "پخش دوباره‌ی آهنگ ممکن نشد."));
        });
        return;
      }
      // A finished track always hands over to the next item in the queue. The
      // `autoplay` setting only decides what happens *after* the queue ends.
      next();
    };
    const onError = () =>
      setError(tr("The audio file could not be played. It may be unavailable or region-locked.", "فایل صوتی پخش نشد. ممکن است در دسترس نباشد یا محدودیت منطقه‌ای داشته باشد."));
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
  }, [audioRef, next]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [audioRef, volume]);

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
      clearError,
      sleepAtMs,
      setSleepAt: (epochMs: number | null) => setSleepAtMs(epochMs),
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
      clearError,
      sleepAtMs,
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
