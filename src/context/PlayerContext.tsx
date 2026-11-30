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
import { getStreamUrl } from "../lib/dataClient";
import type { Track } from "../types";

interface PlayerContextValue {
  currentTrack: Track | null;
  playingTrackId: number | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  queue: Track[];
  shuffle: boolean;
  repeat: boolean;
  error: string | null;
  play: (track: Track, queue?: Track[]) => void;
  pause: () => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  enqueue: (track: Track) => void;
  next: () => void;
  prev: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  clearError: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const VOLUME_KEY = "tapseda-player-volume";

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

export function PlayerProvider({
  audioRef,
  children,
}: {
  audioRef: RefObject<HTMLAudioElement>;
  children: ReactNode;
}) {
  const queueRef = useRef<Track[]>([]);
  const currentRef = useRef<Track | null>(null);
  const shuffleRef = useRef(false);
  const repeatRef = useRef(false);
  const loadTokenRef = useRef(0);

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(storedVolume);

  const start = useCallback(
    async (track: Track) => {
      const audio = audioRef.current;
      if (!audio) return;
      const token = ++loadTokenRef.current;
      setError(null);
      setCurrentTime(0);
      setDuration(track.duration_seconds ?? track.duration ?? 0);
      try {
        const streamUrl = track.stream_url ?? (await getStreamUrl(track.slug));
        if (token !== loadTokenRef.current) return;
        audio.src = streamUrl;
        audio.load();
        await audio.play();
      } catch (cause) {
        if (token !== loadTokenRef.current) return;
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Could not start playback.");
      }
    },
    [audioRef],
  );

  const play = useCallback(
    (track: Track, nextQueue?: Track[]) => {
      const resolvedQueue = nextQueue && nextQueue.length > 0 ? nextQueue : queueRef.current.length > 0 ? queueRef.current : [track];
      queueRef.current = resolvedQueue;
      currentRef.current = track;
      setQueue(resolvedQueue);
      setCurrentTrack(track);
      void start(track);
    },
    [start],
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
      void audio.play().catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Could not resume playback.");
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

  const enqueue = useCallback((track: Track) => {
    if (queueRef.current.some((item) => item.id === track.id)) return;
    queueRef.current = [...queueRef.current, track];
    setQueue(queueRef.current);
  }, []);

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
    play(items[(position + 1 + items.length) % items.length], items);
  }, [play]);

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
          setError(cause instanceof Error ? cause.message : "Could not replay the track.");
        });
      } else {
        next();
      }
    };
    const onError = () =>
      setError("The audio file could not be played. It may be unavailable or region-locked.");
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

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      playingTrackId: currentTrack?.id ?? null,
      isPlaying,
      currentTime,
      duration,
      volume,
      queue,
      shuffle,
      repeat,
      error,
      play,
      pause,
      toggle,
      seek,
      setVolume,
      enqueue,
      next,
      prev,
      toggleShuffle,
      toggleRepeat,
      clearError,
    }),
    [
      currentTrack,
      currentTrack?.id,
      isPlaying,
      currentTime,
      duration,
      volume,
      queue,
      shuffle,
      repeat,
      error,
      play,
      pause,
      toggle,
      seek,
      setVolume,
      enqueue,
      next,
      prev,
      toggleShuffle,
      toggleRepeat,
      clearError,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer must be used inside PlayerProvider");
  return context;
}
