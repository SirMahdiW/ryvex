import { useCallback, useEffect, useRef, useState } from "react";
import Shell from "./components/Shell";
import MediaSessionSync from "./components/MediaSessionSync";
import UpdatePrompt from "./components/UpdatePrompt";
import { NavProvider } from "./context/NavContext";
import { LyricsProvider } from "./context/LyricsContext";
import { PlayerProvider } from "./context/PlayerContext";
import { UserProvider } from "./context/UserContext";
import { tr, useLanguage } from "./lib/i18n";
import {
  browseTracks,
  DataError,
  getArtistTracks,
  getCategories,
  getCategoryArtists,
  getHotTracks,
  getTrendingArtists,
  awaitImportJob,
  searchAll,
  startImportJob,
} from "./lib/dataClient";
import type {
  Artist,
  BrowseFilter,
  Category,
  ImportState,

  Playlist,
  Route,
  Track,
  View,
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
    // Blob URLs die with the page; only rows that can be refetched survive a reload.
    tracks: playlist.tracks
      .filter(
        (track) =>
          track.source === "tapseda" ||
          (typeof track.stream_url === "string" && track.stream_url.startsWith("https://")),
      )
      .map((track) => ({ ...track, stream_url: track.source === "tapseda" ? null : track.stream_url })),
  }));
  try {
    window.localStorage.setItem(PLAYLIST_KEY, JSON.stringify(portable));
  } catch {
    // Storage may be unavailable; playlists still work for this session.
  }
}

function parseHash(): Route | null {
  const raw = window.location.hash.replace(/^#\/?/, "");
  if (!raw) return null;
  const [view, ...rest] = raw.split("/");
  const param = rest.join("/");
  const known: View[] = [
    "home", "search", "browse", "library", "playlists", "playlist", "favorites", "downloads",
    "categories", "category", "artist", "album", "profile", "settings", "equalizer", "premium",
    "notifications", "queue", "history", "nowplaying", "lyrics", "publicPlaylists", "publicPlaylist", "mixes", "mixer",
  ];
  if (!known.includes(view as View)) return null;
  return { view: view as View, param: param || undefined };
}

function hashFor(route: Route): string {
  return `#/${route.view}${route.param ? `/${route.param}` : ""}`;
}

const emptyImport: ImportState = {
  loading: false,
  url: "",
  result: null,
  error: null,
  jobId: null,
  playlistId: null,
  phase: "queued",
  progress: { done: 0, total: 0 },
};

export default function App() {
  const { lang } = useLanguage();
  const audioRef = useRef<HTMLAudioElement>(null);
  const browseTokenRef = useRef(0);
  const searchTokenRef = useRef(0);
  const initialRoute = useRef<Route>(parseHash() ?? { view: "home" }).current;

  const [nav, setNav] = useState<{ entries: Route[]; index: number }>({
    entries: [initialRoute],
    index: 0,
  });
  const route = nav.entries[nav.index];

  const [hotTracks, setHotTracks] = useState<Track[]>([]);
  const [results, setResults] = useState<Track[]>([]);
  const [freeResults, setFreeResults] = useState<Track[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const navigate = useCallback((view: View, param?: string) => {
    setNav((current) => {
      const target = current.entries[current.index];
      if (target?.view === view && target?.param === param) return current;
      return {
        entries: [...current.entries.slice(0, current.index + 1), { view, param }],
        index: current.index + 1,
      };
    });
  }, []);

  const back = useCallback(() => {
    setNav((current) => (current.index > 0 ? { ...current, index: current.index - 1 } : current));
  }, []);

  const forward = useCallback(() => {
    setNav((current) =>
      current.index < current.entries.length - 1 ? { ...current, index: current.index + 1 } : current,
    );
  }, []);

  // Deep links: #/artist/<slug>, and the browser back button map to the in-app history.
  useEffect(() => {
    const next = hashFor(route);
    if (window.location.hash !== next) window.location.hash = next;
  }, [route]);

  useEffect(() => {
    const onHash = () => {
      const parsed = parseHash();
      if (!parsed) return;
      // The hash changes both for our own writes and for the hardware/browser
      // back button. Only a location that is not the current entry means the
      // user navigated through browser history, so move the in-app index to
      // that entry instead of pushing a duplicate one on top.
      setNav((current) => {
        const matches = (entry: Route | undefined) =>
          !!entry && entry.view === parsed.view && (entry.param ?? "") === (parsed.param ?? "");
        if (matches(current.entries[current.index])) return current;
        for (let index = current.index - 1; index >= 0; index -= 1) {
          if (matches(current.entries[index])) return { ...current, index };
        }
        for (let index = current.index + 1; index < current.entries.length; index += 1) {
          if (matches(current.entries[index])) return { ...current, index };
        }
        return {
          entries: [...current.entries.slice(0, current.index + 1), parsed],
          index: current.index + 1,
        };
      });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const loadHot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHotTracks(await getHotTracks());
    } catch (cause) {
      setError(cause instanceof DataError ? cause.message : tr("Could not load hot tracks.", "بارگذاری آهنگ‌های داغ ممکن نشد."));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSearch = useCallback(async (term: string) => {
    const token = ++searchTokenRef.current;
    setLoading(true);
    setError(null);
    try {
      const { tapseda, free } = await searchAll(term);
      // A debounced older request may resolve after a newer one; only the
      // newest search is allowed to write results.
      if (token !== searchTokenRef.current) return;
      setResults(tapseda);
      setFreeResults(free);
    } catch (cause) {
      if (token !== searchTokenRef.current) return;
      setResults([]);
      setFreeResults([]);
      setError(cause instanceof DataError ? cause.message : tr("Search failed.", "جستجو انجام نشد."));
    } finally {
      if (token === searchTokenRef.current) setLoading(false);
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
        setError(cause instanceof DataError ? cause.message : tr("Could not load the catalogue.", "بارگذاری کاتالوگ ممکن نشد."));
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

  const search = useCallback(
    (term: string) => {
      const trimmed = term.trim();
      setQuery(trimmed);
      if (!trimmed) {
        navigate("home");
        return;
      }
      navigate("search");
      void loadSearch(trimmed);
    },
    [loadSearch, navigate],
  );

  const refresh = useCallback(() => {
    if (route.view === "search" && query) void loadSearch(query);
    else if (route.view === "browse") void loadBrowse(browsePage, browseFilter, browseOrder, false);
    else void loadHot();
  }, [route.view, query, loadSearch, loadHot, loadBrowse, browsePage, browseFilter, browseOrder]);

  const openBrowse = useCallback(
    (filter: BrowseFilter = { kind: "all" }) => {
      const ordering = filter.kind === "all" ? "-play_count" : browseOrder;
      setBrowseFilter(filter);
      setBrowseOrderState(ordering);
      navigate("browse");
      void loadBrowse(1, filter, ordering, false);
    },
    [browseOrder, loadBrowse, navigate],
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

  const addLocalTracks = useCallback((tracks: Track[]) => {
    if (tracks.length === 0) return;
    setLocalTracks((current) => [...tracks, ...current]);
  }, []);

  const removeLocalTrack = useCallback((trackId: number) => {
    setLocalTracks((current) => current.filter((track) => track.id !== trackId));
  }, []);

  const savePlaylist = useCallback((name: string, tracks: Track[]) => {
    const id = `playlist-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setPlaylists((current) => {
      const next = [
        {
          id,
          name: name.trim() || "Untitled playlist",
          tracks,
          created_at: Date.now(),
        },
        ...current,
      ];
      persistPlaylists(next);
      return next;
    });
    return id;
  }, []);

  const openPlaylist = useCallback(
    (id: string) => {
      setActivePlaylistId(id);
      navigate("playlist", id);
    },
    [navigate],
  );

  const renamePlaylist = useCallback((id: string, name: string) => {
    setPlaylists((current) => {
      const next = current.map((playlist) =>
        playlist.id === id ? { ...playlist, name: name.trim() || playlist.name } : playlist,
      );
      persistPlaylists(next);
      return next;
    });
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((current) => {
      const next = current.filter((playlist) => playlist.id !== id);
      persistPlaylists(next);
      return next;
    });
    setActivePlaylistId((current) => (current === id ? null : current));
  }, []);

  const removeFromPlaylist = useCallback((id: string, trackId: number) => {
    setPlaylists((current) => {
      const next = current.map((playlist) =>
        playlist.id === id
          ? { ...playlist, tracks: playlist.tracks.filter((track) => track.id !== trackId) }
          : playlist,
      );
      persistPlaylists(next);
      return next;
    });
  }, []);

  const setImportUrl = useCallback((url: string) => {
    setImporting((current) => ({ ...current, url, error: null }));
  }, []);

  const runImport = useCallback((rawUrl?: string) => {
    const url = (rawUrl ?? importing.url).trim();
    if (!url) {
      setImporting((current) => ({ ...current, error: tr("Paste a playlist link first.", "اول یک لینک پلی‌لیست بچسبان.") }));
      return;
    }
    const provider = url.toLowerCase().includes("soundcloud") ? "soundcloud" : "spotify";
    setImporting({
      loading: true,
      url,
      result: null,
      error: null,
      jobId: null,
      playlistId: null,
      phase: "queued",
      progress: { done: 0, total: 0 },
    });
    void (async () => {
      try {
        const job = await startImportJob(url, provider, null);
        const latest = await awaitImportJob(job.id, (next) => {
          setImporting((current) => ({
            ...current,
            loading: next.status === "queued" || next.status === "running",
            phase: next.phase,
            progress: next.progress,
            error: next.status === "failed" ? next.error ?? tr("Playlist import failed.", "وارد کردن پلی‌لیست انجام نشد.") : current.error,
          }));
        });
        if (latest.status === "done") {
          const playlistId =
            latest.result && latest.result.tracks.length > 0
              ? savePlaylist(latest.result.name, latest.result.tracks)
              : null;
          setImporting((current) => ({
            ...current,
            loading: false,
            url,
            result: latest.result,
            error: null,
            jobId: job.id,
            playlistId,
          }));
        } else if (latest.status === "failed") {
          setImporting((current) => ({
            ...current,
            loading: false,
            url,
            result: null,
            error: latest.error ?? tr("Playlist import failed.", "وارد کردن پلی‌لیست انجام نشد."),
            jobId: job.id,
          }));
        }
      } catch {
        setImporting((current) => ({ ...current, loading: false, error: tr("Playlist import failed.", "وارد کردن پلی‌لیست انجام نشد.") }));
      }
    })();
  }, [importing.url, savePlaylist]);

  const addImportedTrack = useCallback(
    (track: Track) => {
      const playlistId = importing.playlistId;
      if (!playlistId) return;
      setPlaylists((current) => {
        const next = current.map((playlist) =>
          playlist.id === playlistId && !playlist.tracks.some((entry) => entry.id === track.id)
            ? { ...playlist, tracks: [...playlist.tracks, track] }
            : playlist,
        );
        persistPlaylists(next);
        return next;
      });
    },
    [importing.playlistId],
  );

  const navApi = {
    route,
    view: route.view,
    navigate,
    back,
    forward,
    canBack: nav.index > 0,
    canForward: nav.index < nav.entries.length - 1,
  };

  const data = {
    ...navApi,
    hotTracks,
    results,
    freeResults,
    query,
    loading,
    error,
    isSearch: route.view === "search",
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
    goHome: () => navigate("home"),
    openBrowse,
    loadMoreBrowse,
    setBrowseOrder,
    openLibrary: () => navigate("library"),
    openPlaylist,
    openArtist: (slug: string) => navigate("artist", slug),
    openAlbum: (slug: string) => navigate("album", slug),
    openCategory: (slug: string) => navigate("category", slug),
    addLocalTracks,
    removeLocalTrack,
    savePlaylist,
    renamePlaylist,
    deletePlaylist,
    removeFromPlaylist,
    setImportUrl,
    runImport,
    addImportedTrack,
  };

  return (
    <UserProvider audioRef={audioRef}>
      <PlayerProvider audioRef={audioRef}>
        <LyricsProvider>
        <NavProvider value={navApi}>
          <audio ref={audioRef} preload="metadata" />
          <MediaSessionSync />
          <UpdatePrompt />
          <Shell key={lang} data={data} />
        </NavProvider>
        </LyricsProvider>
      </PlayerProvider>
    </UserProvider>
  );
}

