import { useCallback, useEffect, useRef, useState } from "react";
import Shell from "./components/Shell";
import { PlayerProvider } from "./context/PlayerContext";
import { DataError, getHotTracks, searchTracks } from "./lib/dataClient";
import type { Track } from "./types";

export default function App() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [hotTracks, setHotTracks] = useState<Track[]>([]);
  const [results, setResults] = useState<Track[]>([]);
  const [query, setQuery] = useState("");
  const [isSearch, setIsSearch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([""]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const loadHot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHotTracks(await getHotTracks());
    } catch (cause) {
      setError(cause instanceof DataError ? cause.message : "Could not load hot tracks.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSearch = useCallback(async (term: string) => {
    setLoading(true);
    setError(null);
    try {
      setResults(await searchTracks(term));
    } catch (cause) {
      setResults([]);
      setError(cause instanceof DataError ? cause.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHot();
  }, [loadHot]);

  const navigate = useCallback(
    (term: string) => {
      setQuery(term);
      setIsSearch(term.length > 0);
      setHistory((previous) => [...previous.slice(0, historyIndex + 1), term]);
      setHistoryIndex((index) => index + 1);
      if (term) void loadSearch(term);
    },
    [historyIndex, loadSearch],
  );

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= history.length) return;
      const term = history[index];
      setHistoryIndex(index);
      setQuery(term);
      setIsSearch(term.length > 0);
      if (term) void loadSearch(term);
    },
    [history, loadSearch],
  );

  const search = useCallback((term: string) => navigate(term.trim()), [navigate]);
  const goHome = useCallback(() => goTo(0), [goTo]);
  const back = useCallback(() => goTo(historyIndex - 1), [goTo, historyIndex]);
  const forward = useCallback(() => goTo(historyIndex + 1), [goTo, historyIndex]);
  const refresh = useCallback(() => {
    if (isSearch && query) void loadSearch(query);
    else void loadHot();
  }, [isSearch, query, loadHot, loadSearch]);

  return (
    <PlayerProvider audioRef={audioRef}>
      <audio ref={audioRef} preload="metadata" />
      <Shell
        data={{
          hotTracks,
          results,
          query,
          loading,
          error,
          isSearch,
          canBack: historyIndex > 0,
          canForward: historyIndex < history.length - 1,
          search,
          refresh,
          goHome,
          back,
          forward,
        }}
      />
    </PlayerProvider>
  );
}
