import { useCallback, useEffect, useRef } from "react";
import { usePlayer } from "../context/PlayerContext";
import { useLyrics, type LyricsValue } from "../context/LyricsContext";
import { useUser } from "../context/UserContext";
import { currentLyricLine } from "../context/LyricsContext";
import type { Track } from "../types";
import { artistName, albumTitle, trackCover, trackDuration } from "../types";
import { getAnalyser } from "../lib/audioGraph";
import type { RepeatMode } from "../lib/playbackQueue";
/**
 * Mirrors the WebView player into the Android media session (lock screen,
 * notification shade, quick settings, headset buttons) and keeps the home-screen
 * widget in sync. Only active inside the native shell, where MainActivity injects
 * `window.SirWNative`.
 */

interface SirWNativeBridge {
  update: (payload: string) => void;
  clear: () => void;
  setTheme: (theme: string) => void;
}

/** Snapshot of the player + lyrics + haptics flags the native bridge mirrors. */
interface SirWMediaState {
  currentTrack: Track | null;
  isPlaying: boolean;
  queue: Track[];
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  shuffle: boolean;
  repeat: RepeatMode;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setShuffleMode: (enabled: boolean) => void;
  setRepeatMode: (mode: RepeatMode) => void;
  lyrics: LyricsValue;
  theme: string;
  haptics: boolean;
}

declare global {
  interface Window {
    SirWNative?: SirWNativeBridge;
    __sirwMedia?: {
      play: () => void;
      pause: () => void;
      toggle: () => void;
      next: () => void;
      prev: () => void;
      seek: (seconds: number) => void;
      setShuffle: (enabled: boolean) => void;
      setRepeat: (mode: RepeatMode) => void;
      toggleShuffle: () => void;
      toggleRepeat: () => void;
      openNowPlaying: () => void;
      openLyrics: () => void;
    };
  }
}

export default function MediaSessionSync() {
  const { currentTrack, isPlaying, queue, toggle, next, prev, seek, shuffle, repeat, toggleShuffle, toggleRepeat, setShuffleMode, setRepeatMode } = usePlayer();
  const lyrics = useLyrics();
  const { settings } = useUser();
  const haptics = settings.haptics;

  const stateRef = useRef<SirWMediaState>({
    currentTrack,
    isPlaying,
    queue,
    toggle,
    next,
    prev,
    seek,
    shuffle,
    repeat,
    toggleShuffle,
    toggleRepeat,
    setShuffleMode,
    setRepeatMode,
    lyrics,
    theme: settings.theme,
    haptics: settings.haptics,
  });
  stateRef.current = {
    currentTrack,
    isPlaying,
    queue,
    toggle,
    next,
    prev,
    seek,
    shuffle,
    repeat,
    toggleShuffle,
    toggleRepeat,
    setShuffleMode,
    setRepeatMode,
    lyrics,
    theme: settings.theme,
    haptics: settings.haptics,
  };

  const push = useCallback(() => {
    const bridge = window.SirWNative;
    const state = stateRef.current;
    const track = state.currentTrack;
    if (!bridge || !track) return;
    const audio = document.querySelector("audio");
    const seconds = audio?.currentTime ?? 0;

    // "Up next" is a queue preview. With shuffle on it would be misleading, so
    // the widget simply shows nothing rather than the wrong track.
    let nextTrack = null as (typeof state.queue)[number] | null;
    if (!state.shuffle) {
      const index = state.queue.findIndex((item) => item.id === track.id);
      if (index >= 0 && index < state.queue.length - 1) nextTrack = state.queue[index + 1];
    }

    const lyricLines = state.lyrics.lines;
    const lyric = state.lyrics.synced ? currentLyricLine(lyricLines, seconds) : lyricLines[0]?.text ?? "";

    bridge.update(
      JSON.stringify({
        title: track.farsi_title || track.title,
        artist: artistName(track),
        album: albumTitle(track),
        duration: Math.round(trackDuration(track) * 1000),
        cover: trackCover(track, "large") ?? "",
        isPlaying: state.isPlaying,
        position: Math.round(seconds * 1000),
        shuffle: Boolean(state.shuffle),
        repeat: state.repeat,
        nextTitle: nextTrack ? nextTrack.farsi_title || nextTrack.title : "",
        nextArtist: nextTrack ? artistName(nextTrack) : "",
        lyric,
        theme: state.theme,
      }),
    );
  }, []);

  const pushRef = useRef(push);
  pushRef.current = push;

  // Android sends transport commands into this global object. Every control
  // fires a short haptic tick so the user gets feedback even when the app is not
  // on screen (notification / widget / headset buttons all land here).
  useEffect(() => {
    window.__sirwMedia = {
      play: () => {
        if (!stateRef.current.isPlaying) stateRef.current.toggle();
      },
      pause: () => {
        if (stateRef.current.isPlaying) stateRef.current.toggle();
      },
      toggle: () => {
        if (stateRef.current.haptics) {
          try {
            navigator.vibrate?.(12);
          } catch {
            // Vibration is best-effort.
          }
        }
        stateRef.current.toggle();
      },
      next: () => {
        if (stateRef.current.haptics) {
          try {
            navigator.vibrate?.(8);
          } catch {
            // Vibration is best-effort.
          }
        }
        stateRef.current.next();
      },
      prev: () => {
        if (stateRef.current.haptics) {
          try {
            navigator.vibrate?.(8);
          } catch {
            // Vibration is best-effort.
          }
        }
        stateRef.current.prev();
      },
      seek: (seconds: number) => stateRef.current.seek(seconds),
      setShuffle: (enabled: boolean) => stateRef.current.setShuffleMode(enabled),
      setRepeat: (mode: RepeatMode) => stateRef.current.setRepeatMode(mode),
      // Notification/widget buttons only know "toggle the current mode".
      toggleShuffle: () => stateRef.current.toggleShuffle(),
      toggleRepeat: () => stateRef.current.toggleRepeat(),
      openNowPlaying: () => {
        window.location.hash = "#/nowplaying";
      },
      openLyrics: () => {
        window.location.hash = "#/lyrics";
      },
    };
    return () => {
      delete window.__sirwMedia;
    };
  }, []);

  // Play / pause / track changes flow into the native media session.
  useEffect(() => {
    const bridge = window.SirWNative;
    if (!bridge) return;
    if (!stateRef.current.currentTrack) {
      bridge.clear();
      return;
    }
    pushRef.current();
  }, [currentTrack, isPlaying]);

  // Shuffle / repeat / queue changes flow into the native media session + widget.
  useEffect(() => {
    pushRef.current();
  }, [shuffle, repeat, queue]);

  // Lyrics arrive asynchronously; refresh the widget so its lyric line and
  // "up next" surface are never stale.
  useEffect(() => {
    pushRef.current();
  }, [lyrics.lines, lyrics.status]);

  // A theme switch repaints every surface, the widget included. This runs even
  // when nothing is playing, so the widget is never stuck on the old accent.
  useEffect(() => {
    try {
      window.SirWNative?.setTheme(settings.theme);
    } catch {
      // Older native shells do not expose setTheme; the payload still carries it.
    }
    pushRef.current();
  }, [settings.theme]);

  // Seek and position updates flow into the media session too, so lock
  // screen and hardware buttons never drift behind an in-app seek. The native
  // bridge is throttled: `timeupdate` fires several times a second and every
  // push crosses the JS -> Java boundary on the UI thread.
  useEffect(() => {
    const audio = document.querySelector("audio");
    if (!audio) return;
    let lastPush = 0;
    const onTime = () => {
      const now = performance.now();
      if (now - lastPush < 900) return;
      lastPush = now;
      pushRef.current();
    };
    audio.addEventListener("timeupdate", onTime);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
    };
  }, []);

  // Beat detection through the Web Audio analyser drives a soft haptic pulse.
  // The same signal powers the beat animation path, so feedback stays consistent
  // between the app UI and any background surface (widget / notification). It
  // only runs while a track is actually playing and the user opted in.
  useEffect(() => {
    const enabled = haptics && isPlaying;
    const analyser = enabled ? getAnalyser() : null;
    if (!enabled || !analyser) return;
    let frame = 0;
    let previousEnergy = 0;
    const loop = () => {
      try {
        const timeDomain = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(timeDomain);
        let sum = 0;
        for (let index = 0; index < timeDomain.length; index += 1) {
          const value = (timeDomain[index] - 128) / 128;
          sum += value * value;
        }
        const energy = Math.sqrt(sum / timeDomain.length);
        const beat = energy > 0.005 && energy > previousEnergy * 1.45;
        previousEnergy = energy;
        if (beat) {
          try {
            navigator.vibrate?.(18);
          } catch {
            // Vibration is best-effort.
          }
        }
      } catch {
        // Analyzer may be detached mid-track; skip this frame.
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, haptics]);

  return null;
}
