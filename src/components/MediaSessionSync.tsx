import { useEffect, useRef } from "react";
import { usePlayer } from "../context/PlayerContext";
import { artistName, trackCover, trackDuration } from "../types";

/**
 * Mirrors the WebView player into the Android media session (lock screen,
 * notification shade, quick settings, headset buttons) and keeps the
 * home-screen widget in sync. Only active inside the native shell, where
 * MainActivity injects `window.SirWNative`.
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
  const stateRef = useRef({ toggle, next, prev, seek, isPlaying });
  stateRef.current = { toggle, next, prev, seek, isPlaying };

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

  useEffect(() => {
    const bridge = window.SirWNative;
    if (!bridge) return;
    if (!currentTrack) {
      bridge.clear();
      return;
    }
    const audio = document.querySelector("audio");
    bridge.update(
      JSON.stringify({
        title: currentTrack.farsi_title || currentTrack.title,
        artist: artistName(currentTrack),
        album: currentTrack.artist?.name ?? "",
        duration: Math.round(trackDuration(currentTrack) * 1000),
        cover: trackCover(currentTrack, "large") ?? "",
        isPlaying,
        position: Math.round((audio?.currentTime ?? 0) * 1000),
      }),
    );
  }, [currentTrack, isPlaying]);

  return null;
}
