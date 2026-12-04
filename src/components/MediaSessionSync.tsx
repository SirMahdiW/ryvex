import { useCallback, useEffect, useRef } from "react";
import { usePlayer } from "../context/PlayerContext";
import { artistName, trackCover, trackDuration } from "../types";

/**
 * Mirrors the WebView player into the Android media session (lock screen,
 * notification shade, quick settings, headset buttons) and keeps the home-screen
 * widget in sync. Only active inside the native shell, where MainActivity injects
 * `window.SirWNative`.
 */

interface SirWNativeBridge {
  update: (payload: string) => void;
  clear: () => void;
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
    };
  }
}

export default function MediaSessionSync() {
  const { currentTrack, isPlaying, toggle, next, prev, seek } = usePlayer();
  const stateRef = useRef({ currentTrack, isPlaying, toggle, next, prev, seek });
  stateRef.current = { currentTrack, isPlaying, toggle, next, prev, seek };

  const push = useCallback(() => {
    const bridge = window.SirWNative;
    const track = stateRef.current.currentTrack;
    if (!bridge || !track) return;
    const audio = document.querySelector("audio");
    bridge.update(
      JSON.stringify({
        title: track.farsi_title || track.title,
        artist: artistName(track),
        album: track.artist?.name ?? "",
        duration: Math.round(trackDuration(track) * 1000),
        cover: trackCover(track, "large") ?? "",
        isPlaying: stateRef.current.isPlaying,
        position: Math.round((audio?.currentTime ?? 0) * 1000),
      }),
    );
  }, []);

  const pushRef = useRef(push);
  pushRef.current = push;

  // Android sends transport commands into this global object.
  useEffect(() => {
    window.__sirwMedia = {
      play: () => {
        if (!stateRef.current.isPlaying) stateRef.current.toggle();
      },
      pause: () => {
        if (stateRef.current.isPlaying) stateRef.current.toggle();
      },
      toggle: () => stateRef.current.toggle(),
      next: () => stateRef.current.next(),
      prev: () => stateRef.current.prev(),
      seek: (seconds: number) => stateRef.current.seek(seconds),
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

  return null;
}
