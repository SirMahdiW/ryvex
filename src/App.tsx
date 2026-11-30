import { useCallback, useEffect, useRef, useState } from "react";
import Shell from "./components/Shell";
import { PlayerProvider } from "./context/PlayerContext";
import {
  browseTracks,
  DataError,
  getArtistTracks,
  getCategories,
  getCategoryArtists,
  getHotTracks,
  getTrendingArtists,
  importSpotifyPlaylist,
  searchAll,
} from "./lib/dataClient";
import type {
  Artist,
  BrowseFilter,
  Category,
  ImportState,
  Playlist,
  Section,
  Track,
} from "./types";

const PLAYLIST_KEY = "tapseda-player-playlists";

function loadStoredPlaylists(): Playlist[] {
  try {
    const raw = window.localStorage.getItem(PLAYLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Playlist[];
    return parsed.filter((item) => item && typeof item.id === "string" && Array.isArray(item.tracks));
  } catch {
    return [];
  }
}

function persistPlaylists(playlists: Playlist[]): void {
  const portable = playlists.map((playlist) => ({
    ...playlist,
    // Blob URLs die with the page; only TapSeda rows survive a reload.
    tracks: playlist.tracks
      .filter((track) => track.source === "tapseda")
      .map((track) => ({ ...track, stream_url: null })),
  }));
  try {
    window.localStorage.setItem(PLAYLIST_KEY, JSON.stringify(portable));
  } catch {
    // Storage may be unavailable; playlists still work for this session.
  }
}

const emptyImport: ImportState = { loading: false, url: "", result: null, error: null };

export default function App() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const browseTokenRef = useRef(0);
  const [hotTracks, setHotTracks] = useState<Track[]>([]);
  const [results, setResults] = useState<Track[]>([]);
  const [freeResults, setFreeResults] = useState<Track[]>([]);
  const [query, setQuery] = useState("");
  const [isSearch, setIsSearch] = useState(false);
  const [section, setSection] = useState<Section>("home");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([""]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [trends, setTrends] = useState<Artist[]>([]);
  const [browseTracksState, setBrowseTracksState] = useState<Track[]>([]);
  const [browseArtists, setBrowseArtists] = useState<Artist[]>([]);
  const [browsePage, setBrowsePage] = useState(1);
  const [browseCount, setBrowseCount] = useState(0);
  const [browseOrder, setBrowseOrderState] = useState("-play_count");
  const [browseFilter, setBrowseFilter] = useState<BrowseFilter>({ kind: "all" });

  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(loadStoredPlaylists);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [importing, setImporting] = useState<ImportState>(emptyImport);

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
      const { tapseda, free } = await searchAll(term);
      setResults(tapseda);
      setFreeResults(free);
    } catch (cause) {
      setResults([]);
      setFreeResults([]);
      setError(cause instanceof DataError ? cause.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBrowse = useCallback(
    async (page: number, filter: BrowseFilter, ordering: string, append: boolean) => {
      const token = ++browseTokenRef.current;
      setLoading(true);
      setError(null);
      try {
        if (filter.kind === "category") {
          const body = await getCategoryArtists(filter.slug, page);
          if (token !== browseTokenRef.current) return;
          setBrowseArtists(body.results);
          setBrowseTracksState([]);
          setBrowseCount(body.count);
        } else if (filter.kind === "artist") {
          const body = await getArtistTracks(filter.slug, page);
          if (token !== browseTokenRef.current) return;
          setBrowseArtists([]);
          setBrowseTracksState((current) => (append ? [...current, ...body.results] : body.results));
          setBrowseCount(body.count);
        } else {
          const body = await browseTracks(page, 50, ordering);
          if (token !== browseTokenRef.current) return;
          setBrowseArtists([]);
          setBrowseTracksState((current) => (append ? [...current, ...body.results] : body.results));
          setBrowseCount(body.count);
        }
        setBrowsePage(page);
      } catch (cause) {
        if (token !== browseTokenRef.current) return;
        setError(cause instanceof DataError ? cause.message : "Could not load the catalogue.");
      } finally {
        if (token === browseTokenRef.current) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadHot();
    void getCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
    void getTrendingArtists()
      .then(setTrends)
      .catch(() => setTrends([]));
  }, [loadHot]);

  const navigate = useCallback(
    (term: string) => {
      setQuery(term);
      setIsSearch(term.length > 0);
      setSection(term ? "results" : "home");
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
      setSection(term ? "results" : "home");
      if (term) void loadSearch(term);
    },
    [history, loadSearch],
  );

  const search = useCallback((term: string) => navigate(term.trim()), [navigate]);
  const goHome = useCallback(() => goTo(0), [goTo]);
  const back = useCallback(() => goTo(historyIndex - 1), [goTo, historyIndex]);
  const forward = useCallback(() => goTo(historyIndex + 1), [goTo, historyIndex]);

  const refresh = useCallback(() => {
    if (section === "results" && query) void loadSearch(query);
    else if (section === "browse") void loadBrowse(browsePage, browseFilter, browseOrder, false);
    else void loadHot();
  }, [section, query, loadSearch, loadHot, loadBrowse, browsePage, browseFilter, browseOrder]);

  const openBrowse = useCallback(
    (filter: BrowseFilter = { kind: "all" }) => {
      setSection("browse");
      setIsSearch(false);
      setBrowseFilter(filter);
      setBrowseOrderState(filter.kind === "all" ? "-play_count" : browseOrder);
      void loadBrowse(1, filter, filter.kind === "all" ? "-play_count" : browseOrder, false);
    },
    [browseOrder, loadBrowse],
  );

  const loadMoreBrowse = useCallback(() => {
    if (browseFilter.kind !== "category" && browseTracksState.length < browseCount) {
      void loadBrowse(browsePage + 1, browseFilter, browseOrder, true);
    }
  }, [browseFilter, browseTracksState.length, browseCount, browsePage, browseOrder, loadBrowse]);

  const setBrowseOrder = useCallback(
    (ordering: string) => {
      setBrowseOrderState(ordering);
      void loadBrowse(1, browseFilter, ordering, false);
    },
    [browseFilter, loadBrowse],
  );

  const openLibrary = useCallback(() => {
    setSection("library");
    setIsSearch(false);
  }, []);

  const addLocalTracks = useCallback((tracks: Track[]) => {
    setLocalTracks((current) => [...tracks, ...current]);
    openLibrary();
  }, [openLibrary]);

  const savePlaylist = useCallback((name: string, tracks: Track[]) => {
    setPlaylists((current) => {
      const next = [
        {
          id: `playlist-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: name.trim() || "Untitled playlist",
          tracks,
          created_at: Date.now(),
        },
        ...current,
      ];
      persistPlaylists(next);
      return next;
    });
  }, []);

  const openPlaylist = useCallback((id: string) => {
    setActivePlaylistId(id);
    setSection("library");
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((current) => {
      const next = current.filter((playlist) => playlist.id !== id);
      persistPlaylists(next);
      return next;
    });
    setActivePlaylistId((current) => (current === id ? null : current));
  }, []);

  const setImportUrl = useCallback((url: string) => {
    setImporting((current) => ({ ...current, url, error: null }));
  }, []);

  const runImport = useCallback(() => {
    const url = importing.url.trim();
    if (!url) {
      setImporting((current) => ({ ...current, error: "Paste a Spotify playlist link first." }));
      return;
    }
    setImporting({ loading: true, url, result: null, error: null });
    void importSpotifyPlaylist(url, 50)
      .then((result) => {
        setImporting({ loading: false, url, result, error: null });
        if (result.tracks.length > 0) savePlaylist(result.name, result.tracks);
      })
      .catch((cause: unknown) => {
        setImporting({
          loading: false,
          url,
          result: null,
          error: cause instanceof Error ? cause.message : "Spotify import failed.",
        });
      });
  }, [importing.url, savePlaylist]);

  return (
    <PlayerProvider audioRef={audioRef}>
      <audio ref={audioRef} preload="metadata" />
      <Shell
        data={{
          hotTracks,
          results,
          freeResults,
          query,
          loading,
          error,
          isSearch,
          canBack: historyIndex > 0,
          canForward: historyIndex < history.length - 1,
          section,
          categories,
          trends,
          browseTracks: browseTracksState,
          browseArtists,
          browsePage,
          browseCount,
          browseOrder,
          browseFilter,
          localTracks,
          playlists,
          activePlaylistId,
          importing,
          search,
          refresh,
          goHome,
          back,
          forward,
          openBrowse,
          loadMoreBrowse,
          setBrowseOrder,
          openLibrary,
          addLocalTracks,
          savePlaylist,
          openPlaylist,
          deletePlaylist,
          setImportUrl,
          runImport,
        }}
      />
    </PlayerProvider>
  );
}
