import { useState } from "react";
import type { ReactNode } from "react";
import {
  Bell,
  Check,
  CloudDownload,
  ExternalLink,
  Heart,
  History,
  ListMusic,
  Palette,
  Pencil,
  Play,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import TrackCard from "../components/TrackCard";
import { EmptyState, ProgressBar, ScreenHeader, Toggle } from "../components/ui";
import { useNav } from "../context/NavContext";
import { usePlayer } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { formatBytes, initials, relativeTime } from "../lib/format";
import { APOLLO_STATION_URL, formatLongTime } from "../types";
import type { Settings } from "../userTypes";

export function ProfileScreen({ mobile = false }: { mobile?: boolean }) {
  const { profile, updateProfile, favorites, history, downloads, followedArtists } = useUser();
  const { play, currentTrack, isPlaying } = usePlayer();
  const { navigate } = useNav();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);

  const totalSeconds = history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0);
  const offline = downloads.filter((entry) => entry.status === "done");
  const recent = history.slice(0, mobile ? 4 : 6);

  const save = () => {
    updateProfile({ name: name.trim() || "SirW listener", email: email.trim() || "listener@sirw.music" });
    setEditing(false);
  };

  return (
    <div className="screen-enter space-y-7">
      <div className="glass-panel relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(120% 140% at 12% 0%, var(--accent) 0%, transparent 55%), radial-gradient(120% 140% at 88% 10%, var(--accent-2) 0%, transparent 60%)",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg-base via-bg-base/55 to-transparent" />
        <div className="relative z-10 flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
          <span
            className="flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-full border border-white/20 text-[34px] font-bold text-white shadow-2xl"
            style={{ background: "rgba(0,0,0,0.28)" }}
          >
            {initials(profile.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge">{profile.plan === "premium" ? <Sparkles size={11} /> : <User size={11} />} {profile.plan === "premium" ? "Premium" : "Free plan"}</span>
              <span className="text-[11px] text-white/60">Local profile</span>
            </div>
            {editing ? (
              <form
                className="mt-3 flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  save();
                }}
              >
                <input className="search-pill h-10 w-52 px-3 text-[13px]" value={name} onChange={(event) => setName(event.target.value)} aria-label="Display name" />
                <input className="search-pill h-10 w-64 px-3 text-[12.5px]" value={email} onChange={(event) => setEmail(event.target.value)} aria-label="Email" type="email" />
                <button type="submit" className="btn btn-primary">
                  <Check size={14} /> Save
                </button>
                <button type="button" className="btn" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </form>
            ) : (
              <h1 className="mt-2 truncate text-[32px] font-bold tracking-[-0.04em] sm:text-[38px]">{profile.name}</h1>
            )}
            <p className="text-[12.5px] text-white/65">{profile.email}</p>
            <p className="mt-1 text-[11px] text-white/45">Member since {new Date(profile.joinedAt).toLocaleDateString()}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => setEditing((value) => !value)}>
                <Pencil size={14} /> Edit profile
              </button>
              <button type="button" className="btn btn-primary" onClick={() => navigate("premium")}>
                <Sparkles size={14} /> {profile.plan === "premium" ? "Manage plan" : "Upgrade"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Favorites", value: `${favorites.length}`, hint: "Loved tracks", view: "favorites" as const, icon: Heart },
          { label: "Listening", value: formatLongTime(totalSeconds), hint: `${history.length} plays`, view: "history" as const, icon: History },
          { label: "Offline", value: `${offline.length}`, hint: formatBytes(offline.reduce((sum, entry) => sum + entry.sizeBytes, 0)), view: "downloads" as const, icon: CloudDownload },
          { label: "Artists", value: `${followedArtists.length}`, hint: "Following", view: "browse" as const, icon: User },
        ].map(({ label, value, hint, view, icon: Icon }) => (
          <button key={label} type="button" className="glass-soft p-4 text-left hover:border-border-strong" onClick={() => navigate(view)}>
            <span className="flex items-center justify-between text-text-muted">
              <span className="text-[10px] uppercase tracking-[0.16em]">{label}</span>
              <Icon size={14} />
            </span>
            <span className="mt-1 block truncate text-[20px] font-semibold tracking-[-0.02em]">{value}</span>
            <span className="block text-[11px] text-text-secondary">{hint}</span>
          </button>
        ))}
      </div>

      {recent.length > 0 ? (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[18px] font-semibold">Your rotation</h2>
            <button type="button" className="text-[12px] text-accent-hover hover:underline" onClick={() => navigate("history")}>
              Full history
            </button>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recent.map((entry) => (
              <TrackCard
                key={`${entry.track.id}-${entry.at}`}
                track={entry.track}
                active={currentTrack?.id === entry.track.id}
                playing={isPlaying}
                onPlay={() => play(entry.track, recent.map((item) => item.track))}
                compact
              />
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <p className="eyebrow mb-3">Account</p>
          <div className="space-y-1">
            <button type="button" className="nav-row" onClick={() => navigate("settings")}>
              <Settings2 size={16} /> <span>Settings</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("notifications")}>
              <Bell size={16} /> <span>Notifications</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("playlists")}>
              <ListMusic size={16} /> <span>Playlists</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("equalizer")}>
              <Palette size={16} /> <span>Equalizer</span>
            </button>
          </div>
        </div>

        <div className="glass-panel p-5">
          <p className="eyebrow mb-3">Storage on this device</p>
          <div className="space-y-3 text-[12px]">
            <div>
              <div className="mb-1 flex justify-between text-text-secondary">
                <span>Offline audio</span>
                <span>{formatBytes(offline.reduce((sum, entry) => sum + entry.sizeBytes, 0))}</span>
              </div>
              <ProgressBar value={Math.min(1, offline.length / 20)} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-text-secondary">
                <span>History entries</span>
                <span>{history.length} / 120</span>
              </div>
              <ProgressBar value={Math.min(1, history.length / 120)} />
            </div>
            <p className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-text-muted">
              <Shield size={13} className="mt-0.5 shrink-0" />
              Favorites, playlists and settings are local. There is no cloud account and no server copy of your profile.
            </p>
          </div>
        </div>
      </div>

      <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-[12px] text-text-secondary">
          Last activity: {history[0] ? relativeTime(history[0].at) : "no plays yet"}
        </p>
        <button type="button" className="btn" onClick={() => navigate("settings")}>
          Manage preferences
        </button>
      </div>
    </div>
  );
}

const THEMES: Array<{ id: Settings["theme"]; name: string; hint: string; colors: [string, string] }> = [
  { id: "violet", name: "Neon violet", hint: "Purple and magenta glass", colors: ["#a855f7", "#ec4899"] },
  { id: "obsidian", name: "Obsidian", hint: "Indigo and cyan", colors: ["#6366f1", "#22d3ee"] },
  { id: "aurora", name: "Aurora rose", hint: "Rose and amber", colors: ["#f472b6", "#fb923c"] },
];

function SettingRow({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border-subtle py-3.5 last:border-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{title}</p>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-secondary">{body}</p>
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  );
}

export function SettingsScreen() {
  const { settings, updateSettings, history, clearHistory, downloads, downloadedBytes, removeDownload, notifications, unreadCount } = useUser();
  const { navigate } = useNav();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Tune the look, the playback behaviour and the local storage. Changes apply instantly and persist on this device."
      />

      <section className="glass-panel p-6">
        <div className="mb-4 flex items-center gap-2">
          <Palette size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">Appearance</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              className={`rounded-2xl border p-4 text-left transition-colors ${
                settings.theme === theme.id ? "border-accent bg-accent-soft" : "border-border-subtle hover:border-border-strong"
              }`}
              onClick={() => updateSettings({ theme: theme.id })}
            >
              <span className="mb-3 flex gap-1.5">
                <span className="h-7 w-7 rounded-full" style={{ background: theme.colors[0] }} />
                <span className="h-7 w-7 rounded-full" style={{ background: theme.colors[1] }} />
                <span className="h-7 w-7 rounded-full border border-white/10 bg-bg-deep" />
              </span>
              <span className="block text-[12.5px] font-semibold">{theme.name}</span>
              <span className="block text-[11px] text-text-secondary">{theme.hint}</span>
              {settings.theme === theme.id ? <span className="badge mt-2">Active</span> : null}
            </button>
          ))}
        </div>
        <div className="mt-2">
          <SettingRow title="Animations" body="Aurora drift, hover lifts and page transitions.">
            <Toggle checked={settings.animations} onChange={(value) => updateSettings({ animations: value })} label="Animations" />
          </SettingRow>
          <SettingRow title="Reduce motion" body="Turns off every animation, including the ambient background.">
            <Toggle checked={settings.reduceMotion} onChange={(value) => updateSettings({ reduceMotion: value })} label="Reduce motion" />
          </SettingRow>
          <SettingRow title="Compact rows" body="Denser track lists for smaller laptop screens.">
            <Toggle checked={settings.compactRows} onChange={(value) => updateSettings({ compactRows: value })} label="Compact rows" />
          </SettingRow>
        </div>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-1 flex items-center gap-2">
          <Play size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">Playback</h2>
        </div>
        <SettingRow title="Autoplay next track" body="Continue through the queue when a track ends. Shuffle and repeat stay independent.">
          <Toggle checked={settings.autoplay} onChange={(value) => updateSettings({ autoplay: value })} label="Autoplay" />
        </SettingRow>
        <SettingRow title="Equalizer" body="Ten bands, six presets, preamp and a live analyser.">
          <button type="button" className="btn" onClick={() => navigate("equalizer")}>
            Open
          </button>
        </SettingRow>
        <SettingRow title="Preview labels" body="Mark 30-second Deezer and iTunes previews with a badge.">
          <Toggle checked={settings.showExplicit} onChange={(value) => updateSettings({ showExplicit: value })} label="Preview labels" />
        </SettingRow>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-1 flex items-center gap-2">
          <CloudDownload size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">Storage</h2>
        </div>
        <SettingRow title="Offline audio" body={`${downloads.length} downloads · ${formatBytes(downloadedBytes)} on this device.`}>
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={() => navigate("downloads")}>
              Manage
            </button>
            {downloads.length > 0 ? (
              <button
                type="button"
                className="btn hover:border-danger hover:text-danger"
                onClick={() => downloads.forEach((entry) => removeDownload(entry.track.id))}
              >
                Clear
              </button>
            ) : null}
          </div>
        </SettingRow>
        <SettingRow title="Play history" body={`${history.length} recorded plays. Clearing does not delete favorites or playlists.`}>
          <button type="button" className="btn" onClick={clearHistory} disabled={history.length === 0}>
            Clear history
          </button>
        </SettingRow>
        <SettingRow title="Notifications" body={`${notifications.length} messages · ${unreadCount} unread.`}>
          <button type="button" className="btn" onClick={() => navigate("notifications")}>
            Open
          </button>
        </SettingRow>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-2 flex items-center gap-2">
          <ExternalLink size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">Discover & about</h2>
        </div>
        <SettingRow title="Apollo Station" body="A music-discovery companion site. Opens in your browser.">
          <a className="btn" href={APOLLO_STATION_URL} target="_blank" rel="noreferrer">
            Visit <ExternalLink size={13} />
          </a>
        </SettingRow>
        <SettingRow title="Catalogue source" body="Live TapSeda public JSON endpoints through the Rust scraper or the web proxy.">
          <span className="badge badge-neutral">TapSeda</span>
        </SettingRow>
        <SettingRow title="Version" body="SirW music 0.1.0 · Tauri 2 + React 18 + TypeScript.">
          <span className="badge badge-neutral">0.1.0</span>
        </SettingRow>
      </section>

      <section className="rounded-2xl border border-danger/30 bg-danger/[0.06] p-6">
        <h2 className="text-[15px] font-semibold text-danger">Reset local data</h2>
        <p className="mt-1 text-[12px] text-text-secondary">
          Removes favorites, playlists, downloads, history and settings from this device. The app reloads afterwards.
        </p>
        <div className="mt-3 flex gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                className="btn border-danger bg-danger/20 text-danger"
                onClick={() => {
                  window.localStorage.clear();
                  window.indexedDB.deleteDatabase("sirw-music");
                  window.location.reload();
                }}
              >
                <Trash2 size={14} /> Yes, erase everything
              </button>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="btn border-danger/40 text-danger" onClick={() => setConfirmReset(true)}>
              Reset…
            </button>
          )}
        </div>
      </section>

      {history.length === 0 && downloads.length === 0 ? (
        <EmptyState icon={Settings2} title="Nothing stored yet" body="Play a track or download one, then storage figures here become meaningful." />
      ) : null}
    </div>
  );
}
