import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { applyEqualizer, ensureAudioGraph, resumeAudioGraph } from "../lib/audioGraph";
import { getStreamUrl, isTauriRuntime } from "../lib/dataClient";
import { deleteOfflineTrack, deleteOfflineMeta, fetchBlobWithProgress, getOfflineTrack, listOfflineMeta, offlineMetaKey, putOfflineMeta, putOfflineTrack, storageEstimate, trackToOfflineMeta } from "../lib/offline";
import { portableTrack, readJson, writeJson } from "../lib/storage";
import { isCompletedListen, MIN_COMMIT_SECONDS } from "../lib/listening";
import { trackDuration, trackTitle } from "../types";
import { tr } from "../lib/i18n";import type { Track } from "../types";
import type {
  AppNotification,
  DownloadEntry,
  EqualizerState,
  HistoryEntry,
  Profile,
  Settings,
  UserState,
} from "../userTypes";
import { EQ_PRESETS } from "../lib/audioGraph";

const STORAGE_KEY = "sirw-music:user:v1";
const HISTORY_LIMIT = 120;

const defaultSettings: Settings = {
  theme: "violet",
  reduceMotion: false,
  autoplay: true,
  compactRows: false,
  showExplicit: true,
  animations: true,
  haptics: typeof navigator === "undefined" || typeof navigator.vibrate === "function",
};

const defaultProfile: Profile = {
  name: "RYVEX listener",
  email: "listener@ryvex.app",
  joinedAt: Date.now(),
  plan: "free",
  planCycle: "monthly",
};

const defaultEqualizer: EqualizerState = {
  enabled: false,
  preset: "flat",
  preamp: 0,
  bands: EQ_PRESETS[0].bands,
};

function seedNotifications(): AppNotification[] {
  const now = Date.now();
  return [
    {
      id: "welcome",
      title: tr("Welcome to RYVEX", "به RYVEX خوش آمدی"),
      body: tr(
        "Your library, favorites and equalizer settings are stored on this device.",
        "کتابخانه، موردعلاقه‌ها و تنظیمات اکولایزر روی همین دستگاه ذخیره می‌شوند.",
      ),
      at: now - 1000 * 60 * 26,
      read: false,
      kind: "tip",
    },
    {
      id: "apollo",
      title: tr("Discover more with Apollo Station", "بیشتر با Apollo Station کشف کن"),
      body: tr(
        "Apollo Station is linked from Settings as a discovery companion for this player.",
        "Apollo Station از بخش تنظیمات به‌عنوان همراه کشف موسیقی به این پخش‌کننده وصل شده است.",
      ),
      at: now - 1000 * 60 * 60 * 6,
      read: false,
      kind: "release",
    },
    {
      id: "quality",
      title: tr("Studio-tuned equalizer", "اکولایزر تنظیم‌شده در استودیو"),
      body: tr(
        "Ten bands, six presets and a preamp, driven by the Web Audio API.",
        "ده باند، شش پیش‌تنظیم و یک پیش‌تقویت‌کننده، بر پایه‌ی Web Audio API.",
      ),
      at: now - 1000 * 60 * 60 * 26,
      read: true,
      kind: "tip",
    },
  ];
}

function loadUser(): UserState {
  const stored = readJson<Partial<UserState>>(STORAGE_KEY, {});
  return {
    favorites: Array.isArray(stored.favorites) ? stored.favorites : [],
    history: Array.isArray(stored.history) ? stored.history : [],
    downloads: Array.isArray(stored.downloads)
      ? stored.downloads.map((entry) =>
          entry.status === "downloading" || entry.status === "queued"
            ? { ...entry, status: "error" as const, error: tr("Interrupted by a restart.", "با راه‌اندازی دوباره قطع شد.") }
            : entry,
        )
      : [],
    settings: { ...defaultSettings, ...(stored.settings ?? {}) },
    profile: { ...defaultProfile, ...(stored.profile ?? {}) },
    notifications: Array.isArray(stored.notifications) ? stored.notifications : seedNotifications(),
    followedArtists: Array.isArray(stored.followedArtists) ? stored.followedArtists : [],
    equalizer: { ...defaultEqualizer, ...(stored.equalizer ?? {}) },
    totalListened: typeof stored.totalListened === "number" ? stored.totalListened : 0,
  };
}

interface UserContextValue extends UserState {
  isFavorite: (trackId: number) => boolean;
  toggleFavorite: (track: Track) => void;
  recordPlay: (track: Track) => void;
  /** Credit seconds that were actually heard (pause/resume/track-change safe). */
  commitListen: (track: Track, seconds: number) => void;
  clearHistory: () => void;
  resolveOfflineUrl: (track: Track) => Promise<string | null>;
  startDownload: (track: Track) => Promise<void>;
  removeDownload: (trackId: number) => void;
  retryDownload: (track: Track) => Promise<void>;
  downloadFor: (trackId: number) => DownloadEntry | undefined;
  updateSettings: (patch: Partial<Settings>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateEqualizer: (patch: Partial<EqualizerState>) => void;
  applyPreset: (presetId: string) => void;
  toggleFollow: (slug: string) => void;
  isFollowing: (slug: string) => boolean;
  addNotification: (notification: Omit<AppNotification, "id" | "at" | "read">) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  unreadCount: number;
  downloadedBytes: number;
  offlineIds: number[];
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ audioRef, children }: { audioRef: RefObject<HTMLAudioElement>; children: ReactNode }) {
  const [state, setState] = useState<UserState>(loadUser);
  const blobUrlsRef = useRef<Map<number, string>>(new Map());
  const stateRef = useRef(state);
  stateRef.current = state;

  const portableRef = useRef<UserState | null>(null);

  // Persisting is debounced: a single tap can update state more than once, and
  // stringifying the whole library (history, downloads, favorites) on the main
  // thread at every change used to stall track transitions.
  useEffect(() => {
    const portable: UserState = {
      ...state,
      favorites: state.favorites.map(portableTrack),
      history: state.history.map((entry) => ({ ...entry, track: portableTrack(entry.track) })),
      downloads: state.downloads.map((entry) => ({ ...entry, track: portableTrack(entry.track) })),
    };
    portableRef.current = portable;
    const timer = window.setTimeout(() => writeJson(STORAGE_KEY, portable), 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Reconcile downloaded tracks from IndexedDB metadata on web, so downloads
  // survive even if localStorage was cleared.
  useEffect(() => {
    if (isTauriRuntime()) return;
    let alive = true;
    listOfflineMeta()
      .then((metas) => {
        if (!alive || metas.length === 0) return;
        setState((current) => {
          const existingIds = new Set(current.downloads.map((e) => e.track.id));
          const additions = metas
            .filter((m) => !existingIds.has(m.trackId))
            .map((m) => ({
              track: {
                id: m.trackId,
                title: m.title,
                farsi_title: null,
                slug: "",
                duration: m.duration,
                duration_seconds: m.duration,
                reactor_energy: null,
                reactor_bands: null,
                artist: { id: 0, name: m.artist, farsi_name: null, slug: "", is_verified: false, image_thumbnail_url: null, image_medium_url: null, image_large_url: null },
                secondary_artists: [],
                remixer: null,
                audio_key: "",
                cover_image_key: null,
                cover_thumbnail_key: null,
                cover_medium_key: null,
                cover_large_key: null,
                cover_thumbnail_width: null,
                cover_thumbnail_height: null,
                cover_medium_width: null,
                cover_medium_height: null,
                cover_large_width: null,
                cover_large_height: null,
                audio_url: null,
                cover_url: m.artworkUrl,
                cover_thumbnail_url: m.artworkUrl,
                cover_medium_url: m.artworkUrl,
                cover_large_url: m.artworkUrl,
                cover_is_fallback: null,
                play_url: null,
                tags: [],
                credits: [],
                play_count: 0,
                like_count: 0,
                liked_by_me: false,
                is_active: true,
                release_date: m.album,
                release_date_shamsi: null,
                listen_access: "ok",
                created_at: null,
                updated_at: null,
                source: m.provider,
                external_id: null,
                stream_url: null,
                external_url: null,
                is_preview: m.isPreview,
              } as Track,
              status: "done" as const,
              progress: 1,
              sizeBytes: 0,
              at: m.downloadedAt,
            }));
          if (additions.length === 0) return current;
          return { ...current, downloads: [...additions, ...current.downloads] };
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Make sure the last debounced write is not lost when the app is backgrounded.
  useEffect(() => {
    const flush = () => {
      if (portableRef.current) writeJson(STORAGE_KEY, portableRef.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.settings.theme;
    root.dataset.motion = state.settings.reduceMotion || !state.settings.animations ? "reduced" : "full";
    root.dataset.density = state.settings.compactRows ? "compact" : "cozy";
  }, [state.settings.theme, state.settings.reduceMotion, state.settings.animations, state.settings.compactRows]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (state.equalizer.enabled) ensureAudioGraph(audio);
    applyEqualizer(state.equalizer);
    void resumeAudioGraph();
  }, [audioRef, state.equalizer]);

  const isFavorite = useCallback(
    (trackId: number) => state.favorites.some((track) => track.id === trackId),
    [state.favorites],
  );

  const toggleFavorite = useCallback((track: Track) => {
    setState((current) => {
      const exists = current.favorites.some((item) => item.id === track.id);
      return {
        ...current,
        favorites: exists
          ? current.favorites.filter((item) => item.id !== track.id)
          : [portableTrack(track), ...current.favorites],
      };
    });
  }, []);

  const recordPlay = useCallback((track: Track) => {
    setState((current) => {
      // History is "recently played"; listening time is credited separately so
      // skipping after five seconds no longer adds the whole song.
      const entry: HistoryEntry = {
        track: portableTrack(track),
        at: Date.now(),
        listenedSeconds: 0,
        completed: false,
      };
      const history = [entry, ...current.history.filter((item) => item.track.id !== track.id)].slice(0, HISTORY_LIMIT);
      return { ...current, history };
    });
  }, []);

  const commitListen = useCallback((track: Track, seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < MIN_COMMIT_SECONDS) return;
    const credit = Math.min(seconds, 60 * 60);
    const duration = trackDuration(track);
    setState((current) => {
      const history = current.history.map((item) => {
        if (item.track.id !== track.id) return item;
        const listenedSeconds = (item.listenedSeconds ?? 0) + credit;
        return {
          ...item,
          listenedSeconds,
          completed: item.completed || isCompletedListen(listenedSeconds, duration),
        };
      });
      return { ...current, history, totalListened: current.totalListened + credit };
    });
  }, []);

  const clearHistory = useCallback(() => {
    setState((current) => ({ ...current, history: [] }));
  }, []);

  const patchDownload = useCallback((trackId: number, patch: Partial<DownloadEntry>) => {
    setState((current) => ({
      ...current,
      downloads: current.downloads.map((entry) => (entry.track.id === trackId ? { ...entry, ...patch } : entry)),
    }));
  }, []);

  const startDownload = useCallback(
    async (track: Track) => {
      // Prevent duplicate downloads of the same track.
      const existing = stateRef.current.downloads.find((entry) => entry.track.id === track.id);
      if (existing?.status === "done") {
        return;
      }
      const isTapseda = track.source === "tapseda";
      const isFreePreview = !isTapseda && !!track.stream_url;
      if (!isTapseda && !isFreePreview) {
        setState((current) => ({
          ...current,
          downloads: [
            {
              track: portableTrack(track),
              status: "error",
              progress: 0,
              sizeBytes: 0,
              at: Date.now(),
              error: tr("Only catalogue tracks or playable previews can be saved here.", "فقط آهنگ‌های کاتالوگ یا پیش‌نمایش‌های قابل پخش را می‌توان اینجا ذخیره کرد."),
            },
            ...current.downloads.filter((entry) => entry.track.id !== track.id),
          ],
        }));
        return;
      }
      // Storage availability handling.
      const est = await storageEstimate();
      if (est && est.quota > 0 && est.usage > est.quota * 0.95) {
        setState((current) => ({
          ...current,
          downloads: [
            {
              track: portableTrack(track),
              status: "error",
              progress: 0,
              sizeBytes: 0,
              at: Date.now(),
              error: tr("Not enough storage space to save this track.", "فضای کافی برای ذخیره‌ی این آهنگ وجود ندارد."),
            },
            ...current.downloads.filter((entry) => entry.track.id !== track.id),
          ],
        }));
        return;
      }
      setState((current) => ({
        ...current,
        downloads: [
          { track: portableTrack(track), status: "downloading", progress: 0, sizeBytes: 0, at: Date.now() },
          ...current.downloads.filter((entry) => entry.track.id !== track.id),
        ],
      }));
      try {
        let blob: Blob;
        if (isTauriRuntime() && isTapseda) {
          const info = await invoke<{ path: string; size: number }>("download_track", { slug: track.slug });
          patchDownload(track.id, { status: "done", progress: 1, sizeBytes: info.size, path: info.path });
          blob = new Blob();
        } else if (isTapseda) {
          const url = await getStreamUrl(track.slug);
          blob = await fetchBlobWithProgress(url, (fraction) => patchDownload(track.id, { progress: fraction }));
          await putOfflineTrack(track.id, blob);
          patchDownload(track.id, { status: "done", progress: 1, sizeBytes: blob.size });
        } else {
          // Free preview download on web: fetch the preview URL directly.
          if (!track.stream_url) {
            throw new Error(tr("No preview URL available.", "آدرس پیش‌نمایش موجود نیست."));
          }
          blob = await fetchBlobWithProgress(track.stream_url, (fraction) => patchDownload(track.id, { progress: fraction }));
          await putOfflineTrack(track.id, blob);
          patchDownload(track.id, { status: "done", progress: 1, sizeBytes: blob.size });
        }
        // Save metadata in offline-meta for all web downloads.
        if (!isTauriRuntime()) {
          try {
            await putOfflineMeta(trackToOfflineMeta(track));
          } catch {
            // Metadata is best-effort; audio is already saved.
          }
        }
        setState((current) => ({
          ...current,
          notifications: [
            {
              id: `download-${track.id}-${Date.now()}`,
              title: tr("Download ready", "دانلود آماده است"),
              body: tr(
                `${trackTitle(track)} is saved for offline listening.`,
                `${trackTitle(track)} برای شنیدن آفلاین ذخیره شد.`,
              ),
              at: Date.now(),
              read: false,
              kind: "download",
            },
            ...current.notifications,
          ],
        }));
      } catch (cause) {
        patchDownload(track.id, {
          status: "error",
          error:
            cause instanceof Error
              ? cause.message
              : tr(
                  "The download failed. On the web build the audio host must allow CORS; the desktop app downloads natively.",
                  "دانلود انجام نشد. در نسخه‌ی وب، میزبان صدا باید CORS را مجاز کند؛ نسخه‌ی دسکتاپ به‌صورت بومی دانلود می‌کند.",
                ),
        });
      }
    },
    [patchDownload],
  );

  const retryDownload = useCallback((track: Track) => startDownload(track), [startDownload]);

  const removeDownload = useCallback((trackId: number) => {
    const cached = blobUrlsRef.current.get(trackId);
    if (cached) {
      URL.revokeObjectURL(cached);
      blobUrlsRef.current.delete(trackId);
    }
    const entry = stateRef.current.downloads.find((item) => item.track.id === trackId);
    if (isTauriRuntime() && entry?.track.slug) {
      void invoke("delete_downloaded_track", { slug: entry.track.slug }).catch(() => undefined);
    }
    void deleteOfflineTrack(trackId).catch(() => undefined);
    const entry2 = stateRef.current.downloads.find((item) => item.track.id === trackId);
    if (entry2) void deleteOfflineMeta(offlineMetaKey(entry2.track)).catch(() => undefined);
    setState((current) => ({
      ...current,
      downloads: current.downloads.filter((entry) => entry.track.id !== trackId),
    }));
  }, []);

  const resolveOfflineUrl = useCallback(async (track: Track) => {
    const entry = stateRef.current.downloads.find((item) => item.track.id === track.id && item.status === "done");
    if (!entry) return null;
    if (entry.path) {
      // On the native builds the asset protocol is not enabled, so read the
      // saved bytes through IPC and play them from a Blob URL instead.
      if (isTauriRuntime()) {
        const cached = blobUrlsRef.current.get(track.id);
        if (cached) return cached;
        try {
          const bytes = await invoke<ArrayBuffer>("read_downloaded_track", { slug: track.slug });
          const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mp4" }));
          blobUrlsRef.current.set(track.id, url);
          return url;
        } catch {
          return convertFileSrc(entry.path);
        }
      }
      return convertFileSrc(entry.path);
    }
    const cached = blobUrlsRef.current.get(track.id);
    if (cached) return cached;
    const blob = await getOfflineTrack(track.id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    blobUrlsRef.current.set(track.id, url);
    return url;
  }, []);

  const downloadFor = useCallback(
    (trackId: number) => state.downloads.find((entry) => entry.track.id === trackId),
    [state.downloads],
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setState((current) => ({ ...current, profile: { ...current.profile, ...patch } }));
  }, []);

  const updateEqualizer = useCallback((patch: Partial<EqualizerState>) => {
    setState((current) => ({ ...current, equalizer: { ...current.equalizer, ...patch } }));
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const preset = EQ_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setState((current) => ({
      ...current,
      equalizer: {
        ...current.equalizer,
        preset: preset.id,
        bands: [...preset.bands],
        preamp: preset.preamp ?? current.equalizer.preamp,
      },
    }));
  }, []);

  const toggleFollow = useCallback((slug: string) => {
    setState((current) => ({
      ...current,
      followedArtists: current.followedArtists.includes(slug)
        ? current.followedArtists.filter((item) => item !== slug)
        : [...current.followedArtists, slug],
    }));
  }, []);

  const isFollowing = useCallback((slug: string) => state.followedArtists.includes(slug), [state.followedArtists]);

  const addNotification = useCallback((notification: Omit<AppNotification, "id" | "at" | "read">) => {
    setState((current) => ({
      ...current,
      notifications: [
        { ...notification, id: `note-${Date.now()}`, at: Date.now(), read: false },
        ...current.notifications,
      ],
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => (item.id === id ? { ...item, read: true } : item)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => ({ ...item, read: true })),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setState((current) => ({ ...current, notifications: [] }));
  }, []);

  const unreadCount = useMemo(
    () => state.notifications.filter((item) => !item.read).length,
    [state.notifications],
  );
  const downloadedBytes = useMemo(
    () => state.downloads.reduce((sum, entry) => sum + (entry.status === "done" ? entry.sizeBytes : 0), 0),
    [state.downloads],
  );
  const offlineIds = useMemo(
    () => state.downloads.filter((entry) => entry.status === "done").map((entry) => entry.track.id),
    [state.downloads],
  );

  const value = useMemo<UserContextValue>(
    () => ({
      ...state,
      isFavorite,
      toggleFavorite,
      recordPlay,
      commitListen,
      clearHistory,
      resolveOfflineUrl,
      startDownload,
      removeDownload,
      retryDownload,
      downloadFor,
      updateSettings,
      updateProfile,
      updateEqualizer,
      applyPreset,
      toggleFollow,
      isFollowing,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      unreadCount,
      downloadedBytes,
      offlineIds,
    }),
    [
      state,
      isFavorite,
      toggleFavorite,
      recordPlay,
      commitListen,
      clearHistory,
      resolveOfflineUrl,
      startDownload,
      removeDownload,
      retryDownload,
      downloadFor,
      updateSettings,
      updateProfile,
      updateEqualizer,
      applyPreset,
      toggleFollow,
      isFollowing,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      unreadCount,
      downloadedBytes,
      offlineIds,
    ],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used inside UserProvider");
  return context;
}
