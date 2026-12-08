import { ArrowLeft, ArrowUp, Loader2, MicVocal, Music2, Pause, Play, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cover } from "../components/ui";
import { useLyrics } from "../context/LyricsContext";
import { useNav } from "../context/NavContext";
import { usePlayer, usePlayerTime } from "../context/PlayerContext";
import { activeLineIndex, isRtlText } from "../lib/lyrics";
import { tr } from "../lib/i18n";
import { artistName, formatTime, trackCover, trackDuration, trackTitle } from "../types";

/** The active line, isolated so `timeupdate` only re-renders the list. */
function SyncedLyrics({ lines, karaoke = false }: { lines: { time: number; text: string }[]; karaoke?: boolean }) {
  const { currentTime } = usePlayerTime();
  const { playFrom } = usePlayer();
  const index = activeLineIndex(lines, currentTime);
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const manualUntilRef = useRef(0);
  const programmaticRef = useRef(false);
  const [manual, setManual] = useState(false);

  const activeLine = index >= 0 ? lines[index] : null;
  const nextLine = index >= 0 && index + 1 < lines.length ? lines[index + 1] : null;
  const lineProgress = activeLine
    ? Math.min(1, Math.max(0, (currentTime - activeLine.time) / Math.max(0.5, (nextLine?.time ?? activeLine.time + 5) - activeLine.time)))
    : 0;

  const onScroll = useCallback(() => {
    if (programmaticRef.current) return;
    manualUntilRef.current = Date.now() + 4500;
    setManual(true);
  }, []);

  useEffect(() => {
    if (manual && Date.now() > manualUntilRef.current) setManual(false);
  }, [currentTime, manual]);

  useEffect(() => {
    if (manual || index < 0) return;
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    const target = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
    programmaticRef.current = true;
    list.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    const handle = window.setTimeout(() => {
      programmaticRef.current = false;
    }, 500);
    return () => window.clearTimeout(handle);
  }, [index, manual]);

  const resume = () => {
    manualUntilRef.current = 0;
    setManual(false);
  };

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={listRef}
        onScroll={onScroll}
        className="app-scroll h-full overflow-y-auto px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-2"
      >
        <div className="mx-auto flex max-w-[720px] flex-col gap-1">
          {lines.map((line, lineIndex) => {
            const active = lineIndex === index;
            const rtl = isRtlText(line.text);
            return (
              <button
                key={`${line.time}-${lineIndex}`}
                ref={active ? activeRef : undefined}
                type="button"
                dir={rtl ? "rtl" : "ltr"}
                onClick={() => {
                  if (line.time >= 0) playFrom(line.time);
                }}
                className={`rounded-[8px] px-3 py-2.5 text-left transition-colors duration-200 ${
                  active
                    ? karaoke
                      ? "bg-accent-soft text-accent-hover ring-1 ring-accent/40 scale-[1.015]"
                      : "bg-white/[0.07] text-[17px] font-semibold text-text-primary"
                    : "text-[15px] text-text-secondary/75 hover:bg-white/[0.03] hover:text-text-secondary"
                }`}
                style={{ textAlign: rtl ? "right" : "left" }}
                aria-current={active ? "true" : undefined}
              >
                {line.text || " "}
                {active && karaoke ? (
                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <span
                      className="block h-full rounded-full bg-accent"
                      style={{ width: `${Math.round(lineProgress * 100)}%` }}
                    />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {manual ? (
        <button
          type="button"
          onClick={resume}
          className="absolute bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border-subtle bg-ink-2/95 px-3.5 py-2 text-[11.5px] font-medium text-text-primary shadow-lg backdrop-blur"
        >
          <ArrowUp size={13} /> {tr("Resume sync", "همگام‌سازی خودکار")}
        </button>
      ) : null}
    </div>
  );
}

function PlainLyrics({ text }: { text: string }) {
  const rtl = isRtlText(text);
  return (
    <div className="app-scroll min-h-0 flex-1 overflow-y-auto px-6 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-2">
      <div
        dir={rtl ? "rtl" : "ltr"}
        className="mx-auto max-w-[720px] whitespace-pre-wrap text-[15px] leading-[1.9] text-text-secondary"
        style={{ textAlign: rtl ? "right" : "left" }}
      >
        {text}
      </div>
    </div>
  );
}

function StatePanel({
  icon,
  title,
  body,
  onRetry,
  busy = false,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onRetry?: () => void;
  busy?: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-hover">{icon}</span>
      <h2 className="text-[16px] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="max-w-sm text-[12.5px] leading-relaxed text-text-secondary">{body}</p>
      {onRetry ? (
        <button type="button" className="btn btn-primary mt-1" onClick={onRetry} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          {tr("Try again", "تلاش دوباره")}
        </button>
      ) : null}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="min-h-0 flex-1 overflow-hidden px-5 pt-3">
      <div className="mx-auto flex max-w-[720px] flex-col gap-3">
        {[62, 88, 54, 76, 92, 48, 70, 84, 58, 66].map((width, index) => (
          <div
            key={index}
            className="h-4 animate-pulse rounded bg-white/[0.06]"
            style={{ width: `${width}%`, marginLeft: index % 3 === 1 ? "12%" : 0 }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Full-screen lyrics view. Synced lyrics highlight and auto-follow playback;
 * scrolling by hand pauses the follow for a few seconds and offers a resume
 * control, the same interaction pattern as mainstream music players.
 */
export default function LyricsScreen() {
  const { currentTrack, isPlaying, toggle } = usePlayer();
  const { navigate } = useNav();
  const { status, lines, plain, source, synced, error, retry, playLine } = useLyrics();
  const [karaoke, setKaraoke] = useState(false);
  const [query, setQuery] = useState("");

  const total = currentTrack ? trackDuration(currentTrack) : 0;
  const backdrop = currentTrack ? trackCover(currentTrack, "large") : null;

  // Keyword search over the current lyric set: "play this lyric" jumps the
  // player to the first matching line and starts playback from there.
  const visibleLines = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return lines;
    return lines.filter((line) => line.text.toLowerCase().includes(needle));
  }, [lines, query]);
  const displayLines = query.trim() ? visibleLines : lines;

  const body = useMemo(() => {
    if (!currentTrack) {
      return (
        <StatePanel
          icon={<Music2 size={24} strokeWidth={1.6} />}
          title={tr("Nothing is playing", "چیزی در حال پخش نیست")}
          body={tr("Start a track and its lyrics will appear here.", "یک آهنگ پخش کنید تا متن آن اینجا نمایش داده شود.")}
        />
      );
    }
    if (status === "loading" || status === "idle") return <LoadingSkeleton />;
    if (status === "error") {
      return (
        <StatePanel
          icon={<MicVocal size={24} strokeWidth={1.6} />}
          title={tr("Lyrics could not be loaded", "متن آهنگ بارگذاری نشد")}
          body={error ?? tr("The lyrics service did not respond. Check your connection and try again.", "سرویس متن آهنگ پاسخ نداد. اتصال خود را بررسی و دوباره تلاش کنید.")}
          onRetry={retry}
        />
      );
    }
    if (status === "instrumental") {
      return (
        <StatePanel
          icon={<Music2 size={24} strokeWidth={1.6} />}
          title={tr("Instrumental track", "قطعه‌ی بی‌کلام")}
          body={tr("This track has no lyrics.", "این آهنگ متن ندارد.")}
        />
      );
    }
    if (status === "missing") {
      return (
        <StatePanel
          icon={<MicVocal size={24} strokeWidth={1.6} />}
          title={tr("No lyrics found", "متنی پیدا نشد")}
          body={tr(
            "We could not find lyrics for this track in the open lyrics database yet.",
            "هنوز متنی برای این آهنگ در پایگاه داده‌ی آزاد متن آهنگ پیدا نشد.",
          )}
          onRetry={retry}
        />
      );
    }
    if (synced && displayLines.length > 0) return <SyncedLyrics lines={displayLines} karaoke={karaoke} />;
    return <PlainLyrics text={plain || lines.map((line) => line.text).join("\n")} />;
  }, [currentTrack, status, displayLines, lines, plain, synced, error, retry, karaoke]);

  return (
    <div className="relative flex h-full min-h-[70vh] flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.18]" aria-hidden="true">
        {backdrop ? <img src={backdrop} alt="" className="h-full w-full scale-125 object-cover blur-[70px]" /> : null}
        <div className="absolute inset-0 bg-gradient-to-b from-ink-0/60 via-ink-0/90 to-ink-0" />
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-3 pb-1 pt-2">
          <button
            type="button"
            className="icon-button mobile-touch"
            onClick={() => navigate("nowplaying")}
            aria-label={tr("Back to player", "بازگشت به پخش‌کننده")}
          >
            <ArrowLeft size={21} strokeWidth={1.8} />
          </button>
          <div className="flex flex-col items-center">
            <p className="text-[9.5px] uppercase tracking-[0.18em] text-text-muted">{tr("Lyrics", "متن آهنگ")}</p>
            <p className="max-w-[190px] truncate text-[11.5px] font-medium text-text-primary">
              {currentTrack ? trackTitle(currentTrack) : tr("Nothing playing", "چیزی در حال پخش نیست")}
            </p>
          </div>
          <span className="w-10" aria-hidden="true" />
        </div>

        {currentTrack ? (
          <div className="flex items-center gap-3 px-4 pb-3 pt-1">
            <Cover track={currentTrack} size="thumbnail" className="h-12 w-12 shrink-0" rounded="rounded-[8px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold tracking-[-0.01em]">{trackTitle(currentTrack)}</p>
              <p className="truncate text-[11.5px] text-text-secondary">{artistName(currentTrack)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-[10.5px] tabular-nums text-text-muted">
                {formatTime(total)}
              </span>
              <button
                type="button"
                className="play-fab h-9 w-9"
                onClick={toggle}
                aria-label={isPlaying ? tr("Pause", "توقف") : tr("Play", "پخش")}
              >
                {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" className="translate-x-[1px]" />}
              </button>
            </div>
          </div>
        ) : null}

        <div className="px-4 pb-2">
          <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-ink-2/60 px-3 py-1.5">
            <Search size={13} className="shrink-0 text-text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr("Search lyric text", "جستجوی متن آهنگ")}
              className="w-full bg-transparent text-[12px] text-text-primary outline-none placeholder:text-text-muted"
              aria-label={tr("Search lyric text", "جستجوی متن آهنگ")}
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="shrink-0 text-[14px] leading-none text-text-muted" aria-label={tr("Clear search", "پاک کردن جستجو")}>
                ×
              </button>
            ) : null}
          </div>
        </div>

        <div className="mx-4 mb-2 flex items-center justify-between border-t border-border-subtle pt-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.14em] text-text-muted">
              {synced && lines.length > 0
                ? tr("Synced", "همگام")
                : status === "plain"
                  ? tr("Plain text", "متن ساده")
                  : status === "loading"
                    ? tr("Loading", "در حال بارگذاری")
                    : ""}
            </span>
            {synced && lines.length > 0 ? (
              <button
                type="button"
                onClick={() => setKaraoke((value) => !value)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide transition-colors ${
                  karaoke
                    ? "border-accent/50 bg-accent-soft text-accent-hover"
                    : "border-border-subtle bg-ink-2/60 text-text-secondary hover:text-text-primary"
                }`}
                aria-pressed={karaoke}
              >
                <MicVocal size={11} className="mr-1 inline" /> {karaoke ? tr("Karaoke on", "کارکور: روشن") : tr("Karaoke", "کارکور")}
              </button>
            ) : null}
          </div>
          <span className="text-[10px] text-text-muted">
            {source ? tr(`Source: ${source}`, `منبع: ${source}`) : ""}
          </span>
        </div>

        {query.trim() ? (
          <div className="mx-4 mb-2 flex max-h-[38vh] flex-col gap-1 overflow-y-auto rounded-[12px] border border-border-subtle bg-ink-2/60 p-2">
            {visibleLines.length === 0 ? (
              <p className="px-2 py-3 text-center text-[11.5px] text-text-muted">
                {tr("No matching lyric lines", "هیچ خط متن مطابقت نداشت")}
              </p>
            ) : (
              visibleLines.map((line, lineIndex) => (
                <button
                  key={`${line.time}-${lineIndex}`}
                  type="button"
                  onClick={() => playLine(line.time)}
                  className="flex items-center gap-3 rounded-[8px] px-2 py-2 text-left transition-colors hover:bg-white/[0.05]"
                >
                  <span className="min-w-0 flex-1 text-[12.5px] leading-snug text-text-secondary">{line.text || " "}</span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-text-muted">{formatTime(Math.round(line.time))}</span>
                </button>
              ))
            )}
          </div>
        ) : null}

        {body}
      </div>
    </div>
  );
}
