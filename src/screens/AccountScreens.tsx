import { useState } from "react";
import type { ReactNode } from "react";
import {
  Bell,
  Check,
  CloudDownload,
  ExternalLink,
  Heart,
  History,
  Languages,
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
import { formatBytes, gradientFor, initials, relativeTime } from "../lib/format";
import { APOLLO_STATION_URL, formatLongTime } from "../types";
import type { Settings } from "../userTypes";
import { num, tr, useLanguage } from "../lib/i18n";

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
    updateProfile({ name: name.trim() || tr("RYVEX listener", "شنونده RYVEX"), email: email.trim() || "listener@ryvex.app" });
    setEditing(false);
  };

  return (
    <div className="screen-enter space-y-7">
      <div className="relative overflow-hidden rounded-[18px] border border-border-subtle bg-ink-2">
        <div
          className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full opacity-45 blur-[80px]"
          style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
          <span
            className="flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-full text-[34px] font-semibold text-white ring-1 ring-white/20"
            style={{ background: gradientFor(profile.email) }}
          >
            {initials(profile.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge">{profile.plan !== "free" ? <Sparkles size={11} /> : <User size={11} />} {profile.plan === "studio" ? tr("Studio", "استودیو") : profile.plan === "premium" ? tr("Premium", "پریمیوم") : tr("Free plan", "اشتراک رایگان")}</span>
              <span className="text-[11px] text-white/60">{tr("Local profile", "پروفایل محلی")}</span>
            </div>
            {editing ? (
              <form
                className="mt-3 flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  save();
                }}
              >
                <input className="search-pill h-10 w-52 px-3 text-[13px]" value={name} onChange={(event) => setName(event.target.value)} aria-label={tr("Display name", "نام نمایشی")} />
                <input className="search-pill h-10 w-64 px-3 text-[12.5px]" value={email} onChange={(event) => setEmail(event.target.value)} aria-label={tr("Email", "ایمیل")} type="email" />
                <button type="submit" className="btn btn-primary">
                  <Check size={14} /> {tr("Save", "ذخیره")}
                </button>
                <button type="button" className="btn" onClick={() => setEditing(false)}>
                  {tr("Cancel", "انصراف")}
                </button>
              </form>
            ) : (
              <h1 className="mt-2 truncate text-[32px] font-semibold tracking-[-0.04em] sm:text-[38px]">{profile.name}</h1>
            )}
            <p className="text-[12.5px] text-white/65">{profile.email}</p>
            <p className="mt-1 text-[11px] text-white/45">{tr("Member since", "عضو از")} {new Date(profile.joinedAt).toLocaleDateString()}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => setEditing((value) => !value)}>
                <Pencil size={14} /> {tr("Edit profile", "ویرایش پروفایل")}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => navigate("premium")}>
                <Sparkles size={14} /> {profile.plan !== "free" ? tr("Manage subscription", "مدیریت اشتراک") : tr("Upgrade", "ارتقا")}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: tr("Favorites", "علاقه‌مندی‌ها"), value: `${favorites.length}`, hint: tr("Popular tracks", "آهنگ‌های محبوب"), view: "favorites" as const, icon: Heart },
          { label: tr("Listening time", "زمان شنیدن"), value: formatLongTime(totalSeconds), hint: tr(`${history.length} plays`, `${history.length} پخش`), view: "history" as const, icon: History },
          { label: tr("Offline", "آفلاین"), value: `${offline.length}`, hint: formatBytes(offline.reduce((sum, entry) => sum + entry.sizeBytes, 0)), view: "downloads" as const, icon: CloudDownload },
          { label: tr("Artists", "هنرمندان"), value: `${followedArtists.length}`, hint: tr("Following", "دنبال‌شده"), view: "browse" as const, icon: User },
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
            <h2 className="text-[18px] font-semibold">{tr("Your listening cycle", "چرخه‌ی شنیداری شما")}</h2>
            <button type="button" className="text-[12px] text-accent-hover hover:underline" onClick={() => navigate("history")}>
              {tr("Full history", "تاریخچه‌ی کامل")}
            </button>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
            {recent.map((entry) => (
              <div key={`${entry.track.id}-${entry.at}`} className="w-[132px] shrink-0 sm:w-[150px]">
                <TrackCard
                  track={entry.track}
                  active={currentTrack?.id === entry.track.id}
                  playing={isPlaying}
                  onPlay={() => play(entry.track, recent.map((item) => item.track))}
                  compact
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <p className="eyebrow mb-3">{tr("Account", "حساب")}</p>
          <div className="space-y-1">
            <button type="button" className="nav-row" onClick={() => navigate("settings")}>
              <Settings2 size={16} /> <span>{tr("Settings", "تنظیمات")}</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("notifications")}>
              <Bell size={16} /> <span>{tr("Notifications", "اعلان‌ها")}</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("playlists")}>
              <ListMusic size={16} /> <span>{tr("Playlists", "پلی‌لیست‌ها")}</span>
            </button>
            <button type="button" className="nav-row" onClick={() => navigate("equalizer")}>
              <Palette size={16} /> <span>{tr("Equalizer", "اکولایزر")}</span>
            </button>
          </div>
        </div>

        <div className="glass-panel p-5">
          <p className="eyebrow mb-3">{tr("This device's storage", "فضای ذخیره‌سازی این دستگاه")}</p>
          <div className="space-y-3 text-[12px]">
            <div>
              <div className="mb-1 flex justify-between text-text-secondary">
                <span>{tr("Offline audio", "صدای آفلاین")}</span>
                <span>{formatBytes(offline.reduce((sum, entry) => sum + entry.sizeBytes, 0))}</span>
              </div>
              <ProgressBar value={Math.min(1, offline.length / 20)} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-text-secondary">
                <span>{tr("History entries", "موارد تاریخچه")}</span>
                <span>{history.length} / 120</span>
              </div>
              <ProgressBar value={Math.min(1, history.length / 120)} />
            </div>
            <p className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-text-muted">
              <Shield size={13} className="mt-0.5 shrink-0" />
              {tr("Favorites, playlists and settings are local. There is no cloud account and no server copy of your profile.", "علاقه‌مندی‌ها، پلی‌لیست‌ها و تنظیمات محلی‌اند. هیچ حساب ابری و هیچ نسخه‌ی سروری از پروفایل شما وجود ندارد.")}
            </p>
          </div>
        </div>
      </div>

      <div className="glass-soft flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-[12px] text-text-secondary">
          {tr("Last activity:", "آخرین فعالیت:")} {history[0] ? relativeTime(history[0].at) : tr("No plays yet", "هنوز چیزی پخش نشده")}
        </p>
        <button type="button" className="btn" onClick={() => navigate("settings")}>
          {tr("Manage preferences", "مدیریت ترجیحات")}
        </button>
      </div>
    </div>
  );
}

function themes(): Array<{ id: Settings["theme"]; name: string; hint: string; colors: [string, string] }> {
  return [
  { id: "violet", name: tr("Signature green", "سبز ویژه"), hint: tr("Black and vivid green", "مشکی و سبز درخشان"), colors: ["#1ed760", "#121212"] },
  { id: "obsidian", name: tr("Obsidian", "ابسیدین"), hint: tr("Indigo and turquoise", "نیلی و فیروزه‌ای"), colors: ["#6366f1", "#22d3ee"] },
  { id: "aurora", name: tr("Rose aurora", "شفق رز"), hint: tr("Rose and amber", "رز و کهربایی"), colors: ["#f472b6", "#fb923c"] },
  ];
}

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
  const { lang, setLang } = useLanguage();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="screen-enter space-y-6">
      <ScreenHeader
        eyebrow={tr("Preferences", "ترجیحات")}
        title={tr("Settings", "تنظیمات")}
        subtitle={tr(
          "Tune the look, the playback behaviour and the local storage. Changes apply instantly and persist on this device.",
          "ظاهر، رفتار پخش و فضای ذخیره‌سازی محلی را تنظیم کن. تغییرات فوری اعمال و روی همین دستگاه ذخیره می‌شوند.",
        )}
      />

      <section className="glass-panel p-6">
        <div className="mb-4 flex items-center gap-2">
          <Languages size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">{tr("Language", "زبان")}</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            className={`rounded-2xl border p-4 text-left transition-colors ${
              lang === "en" ? "border-accent bg-accent-soft" : "border-border-subtle hover:border-border-strong"
            }`}
            onClick={() => setLang("en")}
          >
            <span className="block text-[12.5px] font-semibold">English</span>
            <span className="block text-[11px] text-text-secondary">{tr("Default interface language", "زبان پیش‌فرض برنامه")}</span>
            {lang === "en" ? <span className="badge mt-2">{tr("Active", "فعال")}</span> : null}
          </button>
          <button
            type="button"
            className={`rounded-2xl border p-4 text-left transition-colors ${
              lang === "fa" ? "border-accent bg-accent-soft" : "border-border-subtle hover:border-border-strong"
            }`}
            onClick={() => setLang("fa")}
          >
            <span className="block text-[12.5px] font-semibold">فارسی</span>
            <span className="block text-[11px] text-text-secondary">{tr("Persian interface, right to left", "رابط فارسی، راست به چپ")}</span>
            {lang === "fa" ? <span className="badge mt-2">{tr("Active", "فعال")}</span> : null}
          </button>
        </div>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-4 flex items-center gap-2">
          <Palette size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">{tr("Appearance", "ظاهر")}</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {themes().map((theme) => (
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
              {settings.theme === theme.id ? <span className="badge mt-2">{tr("Active", "فعال")}</span> : null}
            </button>
          ))}
        </div>
        <div className="mt-2">
          <SettingRow title={tr("Animations", "انیمیشن‌ها")} body={tr("Aurora drift, hover lifts and page transitions.", "درخشش پس‌زمینه، بالا آمدن هنگام هاور و گذار صفحه‌ها.")}>
            <Toggle checked={settings.animations} onChange={(value) => updateSettings({ animations: value })} label={tr("Animations", "انیمیشن‌ها")} />
          </SettingRow>
          <SettingRow title={tr("Reduce motion", "کاهش حرکت")} body={tr("Turns off every animation, including the ambient background.", "همه‌ی انیمیشن‌ها، از جمله پس‌زمینه‌ی محیطی، خاموش می‌شوند.")}>
            <Toggle checked={settings.reduceMotion} onChange={(value) => updateSettings({ reduceMotion: value })} label={tr("Reduce motion", "کاهش حرکت")} />
          </SettingRow>
          <SettingRow title={tr("Compact rows", "ردیف‌های فشرده")} body={tr("Denser track lists for smaller laptop screens.", "فهرست آهنگ‌های متراکم‌تر برای نمایشگرهای کوچک‌تر.")}>
            <Toggle checked={settings.compactRows} onChange={(value) => updateSettings({ compactRows: value })} label={tr("Compact rows", "ردیف‌های فشرده")} />
          </SettingRow>
        </div>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-1 flex items-center gap-2">
          <Play size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">{tr("Playback", "پخش")}</h2>
        </div>
        <SettingRow
          title={tr("Autoplay next track", "پخش خودکار آهنگ بعدی")}
          body={tr(
            "Continue through the queue when a track ends. Shuffle and repeat stay independent.",
            "با پایان هر آهنگ، صف ادامه پیدا می‌کند. تصادفی و تکرار مستقل می‌مانند.",
          )}
        >
          <Toggle checked={settings.autoplay} onChange={(value) => updateSettings({ autoplay: value })} label={tr("Autoplay", "پخش خودکار")} />
        </SettingRow>
        <SettingRow
          title={tr("Haptic feedback", "بازخورد لرزشی")}
          body={tr(
            "Short vibration pulses on transport buttons and the beat. Turn off to save battery.",
            "لرزش‌های کوتاه روی دکمه‌های پخش و ضرب‌آهنگ. برای صرفه‌جویی در باتری خاموش کنید.",
          )}
        >
          <Toggle checked={settings.haptics} onChange={(value) => updateSettings({ haptics: value })} label={tr("Haptic feedback", "بازخورد لرزشی")} />
        </SettingRow>
        <SettingRow title={tr("Equalizer", "اکولایزر")} body={tr("Ten bands, six presets, preamp and a live analyser.", "ده باند، شش پیش‌تنظیم، پیش‌تقویت‌کننده و تحلیل‌گر زنده.")}>
          <button type="button" className="btn" onClick={() => navigate("equalizer")}>
            {tr("Open", "باز کردن")}
          </button>
        </SettingRow>
        <SettingRow title={tr("Preview labels", "برچسب پیش‌نمایش")} body={tr("Mark 30-second Deezer and iTunes previews with a badge.", "پیش‌نمایش‌های ۳۰ ثانیه‌ای دیزر و آی‌تیونز را با نشان مشخص کن.")}>
          <Toggle checked={settings.showExplicit} onChange={(value) => updateSettings({ showExplicit: value })} label={tr("Preview labels", "برچسب پیش‌نمایش")} />
        </SettingRow>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-1 flex items-center gap-2">
          <CloudDownload size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">{tr("Storage", "فضای ذخیره‌سازی")}</h2>
        </div>
        <SettingRow
          title={tr("Offline audio", "صدای آفلاین")}
          body={tr(
            `${downloads.length} downloads · ${formatBytes(downloadedBytes)} on this device.`,
            `${num(downloads.length)} دانلود · ${formatBytes(downloadedBytes)} روی همین دستگاه.`,
          )}
        >
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={() => navigate("downloads")}>
              {tr("Manage", "مدیریت")}
            </button>
            {downloads.length > 0 ? (
              <button
                type="button"
                className="btn hover:border-danger hover:text-danger"
                onClick={() => downloads.forEach((entry) => removeDownload(entry.track.id))}
              >
                {tr("Clear", "پاک کردن")}
              </button>
            ) : null}
          </div>
        </SettingRow>
        <SettingRow
          title={tr("Play history", "تاریخچه‌ی پخش")}
          body={tr(
            `${history.length} recorded plays. Clearing does not delete favorites or playlists.`,
            `${num(history.length)} پخش ثبت‌شده. پاک کردن، موردعلاقه‌ها و پلی‌لیست‌ها را حذف نمی‌کند.`,
          )}
        >
          <button type="button" className="btn" onClick={clearHistory} disabled={history.length === 0}>
            {tr("Clear history", "پاک کردن تاریخچه")}
          </button>
        </SettingRow>
        <SettingRow
          title={tr("Notifications", "اعلان‌ها")}
          body={tr(
            `${notifications.length} messages · ${unreadCount} unread.`,
            `${num(notifications.length)} پیام · ${num(unreadCount)} خوانده‌نشده.`,
          )}
        >
          <button type="button" className="btn" onClick={() => navigate("notifications")}>
            {tr("Open", "باز کردن")}
          </button>
        </SettingRow>
      </section>

      <section className="glass-panel p-6">
        <div className="mb-2 flex items-center gap-2">
          <ExternalLink size={16} className="text-accent-hover" />
          <h2 className="text-[15px] font-semibold">{tr("Discover & about", "کشف و درباره")}</h2>
        </div>
        <SettingRow title={tr("Apollo Station", "ایستگاه آپولو")} body={tr("A music-discovery companion site. Opens in your browser.", "سایت همراه کشف موسیقی. در مرورگر باز می‌شود.")}>
          <a className="btn" href={APOLLO_STATION_URL} target="_blank" rel="noreferrer">
            {tr("Visit", "بازدید")} <ExternalLink size={13} />
          </a>
        </SettingRow>
        <SettingRow title={tr("Catalogue source", "منبع کاتالوگ")} body={tr("Live public catalogue endpoints through the Rust scraper or the web proxy.", "نقطه‌های پایانی JSON عمومی و زندهٔ کاتالوگ از طریق اسکراپر Rust یا پروکسی وب.")}>
          <span className="badge badge-neutral">{tr("Live", "زنده")}</span>
        </SettingRow>
        <SettingRow title={tr("Version", "نسخه")} body={tr("RYVEX 0.4.0 · Tauri 2 + React 18 + TypeScript.", "RYVEX 0.4.0 · Tauri 2 + React 18 + TypeScript.")}>
          <span className="badge badge-neutral">0.4.0</span>
        </SettingRow>
      </section>

      <section className="rounded-2xl border border-danger/30 bg-danger/[0.06] p-6">
        <h2 className="text-[15px] font-semibold text-danger">{tr("Reset local data", "پاک کردن داده‌های محلی")}</h2>
        <p className="mt-1 text-[12px] text-text-secondary">
          {tr(
            "Removes favorites, playlists, downloads, history and settings from this device. The app reloads afterwards.",
            "موردعلاقه‌ها، پلی‌لیست‌ها، دانلودها، تاریخچه و تنظیمات را از این دستگاه حذف می‌کند. برنامه بعد از آن دوباره بارگذاری می‌شود.",
          )}
        </p>
        <div className="mt-3 flex gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                className="btn border-danger bg-danger/20 text-danger"
                onClick={async () => {
                  // The offline store must be gone before the reload, otherwise
                  // the navigation aborts the pending delete and downloads
                  // reappear. Only this app's keys are cleared, not the origin.
                  await new Promise<void>((resolve) => {
                    const request = window.indexedDB.deleteDatabase("sirw-music");
                    request.onsuccess = () => resolve();
                    request.onerror = () => resolve();
                    request.onblocked = () => resolve();
                  });
                  for (const key of Object.keys(window.localStorage)) {
                    if (key.startsWith("sirw")) window.localStorage.removeItem(key);
                  }
                  window.location.reload();
                }}
              >
                <Trash2 size={14} /> {tr("Yes, erase everything", "بله، همه‌چیز پاک شود")}
              </button>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                {tr("Cancel", "انصراف")}
              </button>
            </>
          ) : (
            <button type="button" className="btn border-danger/40 text-danger" onClick={() => setConfirmReset(true)}>
              {tr("Reset…", "بازنشانی…")}
            </button>
          )}
        </div>
      </section>

      {history.length === 0 && downloads.length === 0 ? (
        <EmptyState
          icon={Settings2}
          title={tr("Nothing stored yet", "هنوز چیزی ذخیره نشده")}
          body={tr(
            "Play a track or download one, then storage figures here become meaningful.",
            "یک آهنگ پخش یا دانلود کن تا اعداد فضای ذخیره‌سازی اینجا معنا پیدا کنند.",
          )}
        />
      ) : null}
    </div>
  );
}
