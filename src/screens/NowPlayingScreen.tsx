import {
  ArrowLeft,
  ChevronDown,
  CloudDownload,
  Heart,
  ListMusic,
  MicVocal,
  Music2,
  Pause,
  Play,
  Repeat1,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import { useEffect } from "react";
import JalebiBars from "../components/JalebiBars";
import SuggestedShelf from "../components/SuggestedShelf";
import { Cover } from "../components/ui";
import { useNav } from "../context/NavContext";
import { useLyrics } from "../context/LyricsContext";
import { currentLyricLine } from "../context/LyricsContext";
import { usePlayer, usePlayerTime } from "../context/PlayerContext";
import { useUser } from "../context/UserContext";
import { artistName, formatLongTime, formatTime, trackCover, trackDuration, trackTitle } from "../types";
import { localized, num, tr } from "../lib/i18n";

/**
 * The seek bar is the only part of this screen that depends on playback
 * position. Keeping it in its own component means `timeupdate` re-renders a
 * single range input instead of the whole screen — including the queue list,
 * artwork and suggested shelf — several times a second.
 */
function NowPlayingSeekBar({ fallbackDuration }: { fallbackDuration: number }) {
  const { seek } = usePlayer();
  const { currentTime, duration } = usePlayerTime();
  const total = duration || fallbackDuration;
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <div>
      <input
        type="range"
        className="range h-1 w-full"
        min={0}
        max={total || 0}
        step={0.1}
        value={Math.min(currentTime, total || 0)}
        onChange={(event) => seek(Number(event.target.value))}
        aria-label={tr("Seek", "پیمایش زمان")}
        style={{
          background: `linear-gradient(to right, var(--accent-hover) 0%, var(--accent-hover) ${progress}%, rgba(255,255,255,0.13) ${progress}%, rgba(255,255,255,0.13) 100%)`,
        }}
      />
      <div className="mt-1.5 flex justify-between font-mono text-[10.5px] tabular-nums text-text-muted">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(total)}</span>
      </div>
    </div>
  );
}

/**
 * One-line lyrics preview. Isolated so playback position only re-renders this
 * small element, never the whole now-playing screen.
 */
function LyricPreview({ onOpen }: { onOpen: () => void }) {
  const { currentTime } = usePlayerTime();
  const { status, lines, synced } = useLyrics();
  if (status === "idle" || status === "loading") {
    return <p className="mt-1 text-[11.5px] text-text-muted">{tr("Loading lyrics…", "در حال بارگذاری متن…")}</p>;
  }
  if (lines.length === 0) return null;
  const text = synced ? currentLyricLine(lines, currentTime) : lines[0]?.text ?? "";
  if (!text) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-1.5 block w-full truncate text-left text-[12px] italic text-text-muted transition-colors hover:text-text-secondary"
    >
      {text}
    </button>
  );
}

export default function NowPlayingScreen({ mobile = false, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const {
    currentTrack,
    isPlaying,
    volume,
    muted,
    queue,
    shuffle,
    repeat,
    error,
    toggle,
    next,
    prev,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    sleepAtMs,
    setSleepAt,
    play,
    clearError,
  } = usePlayer();
  const { isFavorite, toggleFavorite, downloadFor, startDownload } = useUser();
  const { navigate } = useNav();

  // The app shells paint one full-area ambient layer from this URL (see
  // .desk-ambient / .np-ambient in index.css). The page itself stays transparent
  // so the glow never stops at the content column or scrolls away.
  const ambientArt = currentTrack ? trackCover(currentTrack, "large") : null;
  useEffect(() => {
    if (mobile) return;
    const root = document.documentElement;
    if (ambientArt) root.style.setProperty("--np-bg", `url("${ambientArt}")`);
    else root.style.removeProperty("--np-bg");
    return () => {
      root.style.removeProperty("--np-bg");
    };
  }, [ambientArt, mobile]);

  if (!currentTrack) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent-hover">
          <Music2 size={26} strokeWidth={1.6} />
        </span>
        <h1 className="text-[22px] font-semibold tracking-[-0.03em]">{tr("Nothing is playing", "چیزی در حال پخش نیست")}</h1>
        <p className="max-w-sm text-[13px] leading-relaxed text-text-secondary">
          {tr("To open the player, pick a track from Home, Search or Favorites.", "برای باز شدن پخش‌کننده، آهنگی را از خانه، جستجو یا علاقه‌مندی‌ها انتخاب کنید.")}
        </p>
        <button type="button" className="btn btn-primary" onClick={() => navigate("browse")}>
          {tr("Browse music", "مرور موسیقی")}
        </button>
      </div>
    );
  }

  const total = trackDuration(currentTrack);
  const backdrop = trackCover(currentTrack, "large");
  const liked = isFavorite(currentTrack.id);
  const download = downloadFor(currentTrack.id);
  const position = queue.findIndex((track) => track.id === currentTrack.id);
  const upcoming = position >= 0 ? queue.slice(position + 1) : queue;

  const seekBar = <NowPlayingSeekBar fallbackDuration={trackDuration(currentTrack)} />;

  const transport = (size: "md" | "lg") => {
    const big = size === "lg";
    return (
      <div className={`flex items-center justify-center ${big ? "gap-5" : "gap-4"}`}>
        <button type="button" className="icon-button" data-active={shuffle} data-mode={shuffle ? "shuffle" : "off"} onClick={toggleShuffle} aria-label={tr("Shuffle", "پخش تصادفی")} aria-pressed={shuffle}>
          <Shuffle size={big ? 19 : 18} />
        </button>
        <button
          type="button"
          className={`icon-button ${big ? "h-12 w-12" : "h-11 w-11"}`}
          onClick={prev}
          aria-label={tr("Previous track", "آهنگ قبلی")}
        >
          <SkipBack size={big ? 24 : 22} fill="currentColor" />
        </button>
        <button
          type="button"
          className={`play-fab ${big ? "h-[66px] w-[66px]" : "h-14 w-14"}`}
          onClick={toggle}
          aria-label={isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")}
        >
          {isPlaying ? <Pause size={big ? 25 : 22} fill="currentColor" /> : <Play size={big ? 25 : 22} fill="currentColor" className="translate-x-[1px]" />}
        </button>
        <button
          type="button"
          className={`icon-button ${big ? "h-12 w-12" : "h-11 w-11"}`}
          onClick={next}
          aria-label={tr("Next track", "آهنگ بعدی")}
        >
          <SkipForward size={big ? 24 : 22} fill="currentColor" />
        </button>
        <button type="button" className="icon-button" data-active={repeat !== "off"} data-mode={repeat} onClick={toggleRepeat} aria-label={repeat === "one" ? tr("Repeat one", "تکرار یک آهنگ") : repeat === "all" ? tr("Repeat all", "تکرار همه") : tr("Repeat off", "بدون تکرار")} aria-pressed={repeat !== "off"}>
          {repeat === "one" ? <Repeat1 size={big ? 19 : 18} /> : <Repeat2 size={big ? 19 : 18} />}
        </button>
      </div>
    );
  };

  const errorBanner = error ? (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-[10px] border border-danger/30 bg-danger/[0.08] px-3 py-2">
      <p className="min-w-0 flex-1 truncate text-[11.5px] text-danger">{error}</p>
      <button type="button" className="text-[11px] text-accent-hover" onClick={clearError}>
        {tr("Close", "بستن")}
      </button>
    </div>
  ) : null;

  if (mobile) {
    return (
      <div className="now-playing-mobile relative flex h-full flex-col overflow-hidden bg-ink-0">
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30" aria-hidden="true">
          {backdrop ? <img src={backdrop} alt="" className="h-full w-full scale-125 object-cover blur-[64px]" /> : null}
          <div className="absolute inset-0 bg-gradient-to-b from-ink-0/40 via-ink-0/85 to-ink-0" />
        </div>

        <div className="safe-top relative z-10" />
        <div className="now-playing-mobile-header relative z-10 flex items-center justify-between px-3 py-2">
          <button type="button" className="icon-button mobile-touch" onClick={onClose ?? (() => navigate("home"))} aria-label={tr("Close player", "بستن پخش‌کننده")}>
            <ChevronDown size={24} strokeWidth={1.8} />
          </button>
          <div className="flex flex-col items-center">
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-text-muted">{tr("Playing from", "در حال پخش از")}</p>
            <p className="text-[11.5px] font-medium text-text-primary">{tr("Your queue", "صف شما")}</p>
          </div>
          <button type="button" className="icon-button mobile-touch" onClick={() => navigate("queue")} aria-label={tr("Open queue", "باز کردن صف")}>
            <ListMusic size={20} strokeWidth={1.8} />
          </button>
          <button type="button" className="icon-button mobile-touch" onClick={() => navigate("lyrics")} aria-label={tr("Open lyrics", "باز کردن متن آهنگ")}>
            <MicVocal size={20} strokeWidth={1.8} />
          </button>
        </div>

        <div className="now-playing-mobile-content app-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {errorBanner}

          <div className="mx-auto mt-3 w-full max-w-[340px]">
            <Cover track={currentTrack} size="large" className="now-playing-cover aspect-square w-full shadow-[0_28px_60px_-30px_rgba(0,0,0,0.95)]" rounded="rounded-[18px]" />
          </div>

          <div className="mt-6 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.035em]">{trackTitle(currentTrack)}</h1>
              <button
                type="button"
                className="mt-1 max-w-full truncate text-left text-[13.5px] text-text-secondary"
                onClick={() => navigate("artist", currentTrack.artist.slug)}
              >
                {artistName(currentTrack)}
              </button>
              <LyricPreview onOpen={() => navigate("lyrics")} />
            </div>
            <button
              type="button"
              className="icon-button mobile-touch"
              data-active={liked}
              onClick={() => toggleFavorite(currentTrack)}
              aria-label={liked ? tr("Remove from favorites", "حذف از علاقه‌مندی‌ها") : tr("Add to favorites", "افزودن به علاقه‌مندی‌ها")}
            >
              <Heart size={21} fill={liked ? "currentColor" : "none"} />
            </button>
          </div>

          <div className="mt-5">{seekBar}</div>
          <div className="mt-3">{transport("lg")}</div>

          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              className="icon-button mobile-touch"
              onClick={() => void startDownload(currentTrack)}
              disabled={download?.status === "done" || download?.status === "downloading"}
              aria-label={tr("Download track", "دانلود آهنگ")}
              data-active={download?.status === "done"}
            >
              <CloudDownload size={19} />
            </button>
            <span className="text-[10.5px] text-text-muted">
              {currentTrack.is_preview ? tr("30-second preview", "پیش‌نمایش ۳۰ ثانیه‌ای") : tr("Full stream", "پخش کامل")} · {formatTime(total)}
            </span>
            <button type="button" className="icon-button mobile-touch" onClick={() => navigate("equalizer")} aria-label={tr("Open equalizer", "باز کردن اکولایزر")}>
              <SlidersHorizontal size={19} />
            </button>
          </div>

          <div className="mt-7">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-text-muted">{tr("Play next", "پخش بعدی")}</h2>
              <button type="button" className="text-[11.5px] text-text-secondary" onClick={() => navigate("queue")}>
                {tr("Queue", "صف")} · {queue.length}
              </button>
            </div>
            {upcoming.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-border-subtle px-3 py-4 text-[11.5px] leading-relaxed text-text-muted">
                {tr("Nothing else in the queue. Pick another track to keep the music going.", "چیز دیگری در صف نیست. آهنگ دیگری انتخاب کنید تا پخش ادامه یابد.")}
              </p>
            ) : (
              <ul className="flex flex-col">
                {upcoming.slice(0, 5).map((track, index) => (
                  <li key={`${track.id}-${index}`}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 rounded-[10px] py-2 text-left active:bg-white/[0.05]"
                      onClick={() => play(track, queue)}
                    >
                      <Cover track={track} size="thumbnail" className="h-10 w-10 shrink-0" rounded="rounded-[7px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium">{trackTitle(track)}</span>
                        <span className="block truncate text-[11px] text-text-muted">{localized(track.artist.name, track.artist.farsi_name)}</span>
                      </span>
                      <span className="font-mono text-[10px] text-text-muted">{formatTime(trackDuration(track))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-7">
            <SuggestedShelf seed={currentTrack} mobile limit={8} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="now-playing-screen screen-enter relative">
      <div className="relative z-10">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => navigate("home")}>
              <ArrowLeft size={14} /> {tr("Home", "خانه")}
            </button>
            <span className="flex items-center gap-2">
              <JalebiBars active={isPlaying} />
              <span className="kicker">{tr("Playing", "در حال پخش")}</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="icon-button" onClick={() => navigate("lyrics")} aria-label={tr("Open lyrics", "باز کردن متن آهنگ")}>
              <MicVocal size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => navigate("queue")} aria-label={tr("Open queue", "باز کردن صف")}>
              <ListMusic size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => navigate("equalizer")} aria-label={tr("Open equalizer", "باز کردن اکولایزر")}>
              <SlidersHorizontal size={17} />
            </button>
          </div>
        </div>

        {errorBanner}

        <div className="now-playing-grid grid gap-10 lg:grid-cols-[minmax(300px,400px)_1fr]">
          <div className="now-playing-art-column w-full max-w-[400px]">
            <Cover
              track={currentTrack}
              size="large"
              className={`now-playing-cover aspect-square w-full ${isPlaying ? "jalebi-cover" : ""}`}
              rounded="rounded-[18px]"
            />
            <div className="mt-5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate text-[24px] font-semibold leading-tight tracking-[-0.035em]">{trackTitle(currentTrack)}</h1>
                <button
                  type="button"
                  className="mt-1 max-w-full truncate text-left text-[13px] text-text-secondary transition-colors hover:text-text-primary"
                  onClick={() => navigate("artist", currentTrack.artist.slug)}
                >
                  {artistName(currentTrack)}
                </button>
                <LyricPreview onOpen={() => navigate("lyrics")} />
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="icon-button"
                  data-active={liked}
                  onClick={() => toggleFavorite(currentTrack)}
                  aria-label={liked ? tr("Remove from favorites", "حذف از موردعلاقه‌ها") : tr("Add to favorites", "افزودن به موردعلاقه‌ها")}
                >
                  <Heart size={18} fill={liked ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => void startDownload(currentTrack)}
                  disabled={download?.status === "done" || download?.status === "downloading"}
                  aria-label={tr("Download track", "دانلود آهنگ")}
                >
                  <CloudDownload size={18} />
                </button>
              </div>
            </div>

            <div className="mt-5">{seekBar}</div>
            <div className="mt-4">{transport("md")}</div>

            <div className="mt-4 flex items-center gap-3">
              <button type="button" className="icon-button h-8 w-8" onClick={toggleMute} aria-label={tr("Muted", "بی‌صدا")}>
                <Volume2 size={15} className={muted ? "text-text-muted" : ""} />
              </button>
              <input
                type="range"
                className="range w-40"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label={tr("Volume", "صدا")}
                style={{
                  background: `linear-gradient(to right, var(--accent-hover) 0%, var(--accent-hover) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.13) 100%)`,
                }}
              />
              <span className="w-8 font-mono text-[10.5px] tabular-nums text-text-muted">{Math.round(volume * 100)}%</span>
            </div>

            <div className="mt-4 rounded-[14px] border border-border-subtle bg-ink-2 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="kicker">{tr("Sleep timer", "تایمر خواب")}</p>
                  <p className="mt-1 text-[12px] text-text-secondary">{sleepAtMs ? tr("Sleeping… fade-out on", "در حال خواب؛ فید-آوٹ") : tr("Off", "خاموش")}</p>
                </div>
                <div className="flex items-center gap-2">
                  {[15, 30, 45, 60].map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      className="rounded-full border border-border-subtle px-2.5 py-1 text-[10.5px] font-medium text-text-secondary transition-colors hover:border-accent/40 hover:text-text-primary"
                      onClick={() => setSleepAt(Date.now() + minutes * 60_000)}
                    >
                      {minutes}m
                    </button>
                  ))}
                  {sleepAtMs ? (
                    <button
                      type="button"
                      className="rounded-full border border-danger/40 px-2.5 py-1 text-[10.5px] font-medium text-danger transition-colors hover:bg-danger/10"
                      onClick={() => setSleepAt(null)}
                    >
                      {tr("Stop", "توقف")}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <section className="now-playing-panel rounded-[14px] border border-border-subtle bg-ink-2 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="kicker">{tr("Play next", "پخش بعدی")}</p>
                <button type="button" className="text-[11.5px] text-text-secondary transition-colors hover:text-text-primary" onClick={() => navigate("queue")}>
                  {tr(`Full queue (${queue.length})`, `صف کامل (${queue.length})`)}
                </button>
              </div>
              {upcoming.length === 0 ? (
                <p className="px-1 py-2 text-[12px] text-text-secondary">{tr("Nothing else in the queue. Pick a track to keep the music going.", "چیز دیگری در صف نیست. یک آهنگ انتخاب کن تا پخش ادامه پیدا کند.")}</p>
              ) : (
                <ul className="flex flex-col">
                  {upcoming.slice(0, 7).map((track, index) => (
                    <li key={`${track.id}-${index}`}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-[9px] px-1.5 py-1.5 text-left transition-colors duration-150 hover:bg-white/[0.05]"
                        onClick={() => play(track, queue)}
                      >
                        <span className="w-4 shrink-0 font-mono text-[10px] text-text-muted">{index + 1}</span>
                        <Cover track={track} size="thumbnail" className="h-9 w-9 shrink-0" rounded="rounded-[6px]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium">{trackTitle(track)}</span>
                          <span className="block truncate text-[10.5px] text-text-muted">{localized(track.artist.name, track.artist.farsi_name)}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-text-muted">{formatTime(trackDuration(track))}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <SuggestedShelf seed={currentTrack} limit={10} />

            <section className="rounded-[14px] border border-border-subtle bg-ink-2 p-4">
              <p className="kicker mb-2">{tr("About this track", "درباره‌ی این آهنگ")}</p>
              <p className="text-[12px] leading-relaxed text-text-secondary">
                {currentTrack.artist.is_verified ? tr("Verified artist. ", "هنرمند تأییدشده. ") : ""}
                {tr(`${currentTrack.play_count != null ? num(currentTrack.play_count) : "—"} plays and `, `${currentTrack.play_count != null ? num(currentTrack.play_count) : "—"} پخش و`)}{" "}
                {tr(`${currentTrack.like_count != null ? num(currentTrack.like_count) : "—"} likes in the public catalogue.`, `${currentTrack.like_count != null ? num(currentTrack.like_count) : "—"} لایک در کاتالوگ عمومی.`)}
                {currentTrack.release_date_shamsi ? tr(` Released ${currentTrack.release_date_shamsi}.`, ` انتشار ${currentTrack.release_date_shamsi}.`) : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={() => navigate("artist", currentTrack.artist.slug)}>
                  {tr("Artist", "هنرمند")}
                </button>
                <button type="button" className="btn" onClick={() => navigate("album", currentTrack.slug)}>
                  {tr("Release", "انتشار")}
                </button>
                <button type="button" className="btn" onClick={() => navigate("equalizer")}>
                  {tr("Equalizer", "اکولایزر")}
                </button>
                <button type="button" className="btn" onClick={() => navigate("lyrics")}>
                  {tr("Lyrics", "متن آهنگ")}
                </button>
              </div>
            </section>

            <div className="now-playing-queue-meta flex items-center justify-between rounded-[12px] border border-border-subtle px-4 py-3 text-[11.5px] text-text-secondary">
              <span>
                {tr(`${queue.length} in queue · ${formatLongTime(queue.reduce((sum, track) => sum + trackDuration(track), 0))}`, `${queue.length} در صف · ${formatLongTime(queue.reduce((sum, track) => sum + trackDuration(track), 0))}`)}
              </span>
              <JalebiBars active={isPlaying} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
