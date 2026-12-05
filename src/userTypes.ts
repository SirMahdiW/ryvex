import type { Track } from "./types";

export type ThemeId = "violet" | "obsidian" | "aurora";

export interface Settings {
  theme: ThemeId;
  reduceMotion: boolean;
  autoplay: boolean;
  compactRows: boolean;
  showExplicit: boolean;
  animations: boolean;
  /** Beat-synced haptic pulses. Off by default on devices without a vibrator. */
  haptics: boolean;
}

export interface Profile {
  name: string;
  email: string;
  joinedAt: number;
  plan: "free" | "premium" | "studio";
  planCycle: "monthly" | "yearly";
}

export interface EqualizerState {
  enabled: boolean;
  preset: string;
  preamp: number;
  bands: number[];
}

export type DownloadStatus = "queued" | "downloading" | "done" | "error";

export interface DownloadEntry {
  track: Track;
  status: DownloadStatus;
  progress: number;
  sizeBytes: number;
  at: number;
  path?: string;
  error?: string;
}

export interface HistoryEntry {
  track: Track;
  at: number;
  /** Seconds actually heard, accumulated across pauses and resumes. */
  listenedSeconds?: number;
  /** True once the completion threshold was reached. */
  completed?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  kind: "release" | "download" | "account" | "tip";
}

export interface UserState {
  favorites: Track[];
  history: HistoryEntry[];
  downloads: DownloadEntry[];
  settings: Settings;
  profile: Profile;
  notifications: AppNotification[];
  followedArtists: string[];
  equalizer: EqualizerState;
  totalListened: number;
}
