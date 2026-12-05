import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePlayer } from "./PlayerContext";
import { loadLyrics } from "../lib/lyrics";
import type { LyricLine, LyricsStatus } from "../lib/lyrics";
import { activeLineIndex } from "../lib/lyrics";

export interface LyricsValue {
  status: LyricsStatus;
  lines: LyricLine[];
  plain: string;
  source: string;
  matchedTitle: string;
  matchedArtist: string;
  synced: boolean;
  error: string | null;
  retry: () => void;
}

const EMPTY: LyricsValue = {
  status: "idle",
  lines: [],
  plain: "",
  source: "",
  matchedTitle: "",
  matchedArtist: "",
  synced: false,
  error: null,
  retry: () => {},
};

const LyricsContext = createContext<LyricsValue>(EMPTY);

export function useLyrics(): LyricsValue {
  return useContext(LyricsContext);
}

/**
 * Loads lyrics for the current track once per track and shares the result with
 * every consumer (lyrics screen, now-playing preview, widget bridge). The fetch
 * is aborted logically — not physically — by a request token, so a slow response
 * for a previous track can never overwrite the current one.
 */
export function LyricsProvider({ children }: { children: ReactNode }) {
  const { currentTrack } = usePlayer();
  const [value, setValue] = useState<Omit<LyricsValue, "retry">>(EMPTY);
  const tokenRef = useRef(0);

  const fetchFor = useCallback((force: boolean) => {
    const track = currentTrack;
    if (!track) {
      tokenRef.current += 1;
      setValue({ ...EMPTY });
      return;
    }
    const token = ++tokenRef.current;
    setValue({
      status: "loading",
      lines: [],
      plain: "",
      source: "",
      matchedTitle: "",
      matchedArtist: "",
      synced: false,
      error: null,
    });
    void loadLyrics(track, { force })
      .then((doc) => {
        if (token !== tokenRef.current) return;
        setValue({
          status: doc.status,
          lines: doc.lines,
          plain: doc.plain,
          source: doc.source,
          matchedTitle: doc.matchedTitle,
          matchedArtist: doc.matchedArtist,
          synced: doc.synced,
          error: null,
        });
      })
      .catch((cause: unknown) => {
        if (token !== tokenRef.current) return;
        setValue({
          status: "error",
          lines: [],
          plain: "",
          source: "",
          matchedTitle: "",
          matchedArtist: "",
          synced: false,
          error: cause instanceof Error ? cause.message : String(cause),
        });
      });
  }, [currentTrack]);

  useEffect(() => {
    fetchFor(false);
  }, [fetchFor]);

  const retry = useCallback(() => fetchFor(true), [fetchFor]);

  const contextValue = useMemo<LyricsValue>(() => ({ ...value, retry }), [value, retry]);

  return <LyricsContext.Provider value={contextValue}>{children}</LyricsContext.Provider>;
}

/** The line that should be shown in the widget / now-playing preview. */
export function currentLyricLine(lines: LyricLine[], seconds: number): string {
  if (lines.length === 0) return "";
  const index = activeLineIndex(lines, seconds);
  if (index < 0) return lines[0]?.text ?? "";
  return lines[index]?.text ?? "";
}
