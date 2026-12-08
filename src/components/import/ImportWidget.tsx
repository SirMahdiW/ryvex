import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  CircleAlert,
  Clock3,
  Disc3,
  Loader2,
  Music2,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { awaitImportJob, startImportJob } from "../../lib/dataClient";
import type { AppData, PlaylistImport, SpotifyRef, Track } from "../../types";
import { usePlatform } from "../../platform";
import { tr } from "../../lib/i18n";

type Provider = "spotify" | "soundcloud";

const PROVIDER_META: Record<Provider, { label: string; color: string; soft: string }> = {
  spotify: { label: "Spotify", color: "#1DB954", soft: "rgba(29, 185, 84, 0.14)" },
  soundcloud: { label: "SoundCloud", color: "#FF5500", soft: "rgba(255, 85, 0, 0.14)" },
};

function detectProvider(url: string): Provider | null {
  const value = url.trim().toLowerCase();
  if (value.includes("soundcloud")) return "soundcloud";
  if (value.includes("spotify")) return "spotify";
  return null;
}

function formatDuration(ms: number | null): string | null {
  if (!ms || ms <= 0) return null;
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Track durations are stored in seconds in both the catalogue and providers. */
function trackDurationMs(track: Track): number | null {
  const seconds = track.duration_seconds ?? track.duration;
  return seconds && seconds > 0 ? seconds * 1000 : null;
}

function artworkFor(track: Track | null): string | null {
  if (!track) return null;
  return track.cover_thumbnail_url || track.cover_medium_url || track.cover_url || null;
}

type RowStatus = "catalogue" | "preview" | "failed";

interface ImportRow {
  key: string;
  title: string;
  artist: string;
  durationMs: number | null;
  artwork: string | null;
  status: RowStatus;
  track: Track | null;
  index: number | null;
  reason: string | null;
}

interface RetryState {
  pending: boolean;
  track: Track | null;
  error: string | null;
}

function buildRows(result: PlaylistImport | null, retried: Record<string, RetryState>): ImportRow[] {
  if (!result) return [];
  const rows: ImportRow[] = [];
  for (const track of result.tracks) {
    rows.push({
      key: `track-${track.source}-${track.id}`,
      title: track.title,
      artist: track.artist?.name ?? tr("Unknown artist", "هنرمند ناشناخته"),
      durationMs: trackDurationMs(track),
      artwork: artworkFor(track),
      status: track.source === "tapseda" ? "catalogue" : "preview",
      track,
      index: null,
      reason: null,
    });
  }
  for (const ref of result.unmatched as (SpotifyRef & { index?: number })[]) {
    rows.push({
      key: `miss-${ref.index ?? `${ref.title}-${ref.artist}`}`,
      title: ref.title,
      artist: ref.artist || tr("Unknown artist", "هنرمند ناشناخته"),
      durationMs: ref.duration_ms,
      artwork: null,
      status: "failed",
      track: null,
      index: typeof ref.index === "number" ? ref.index : null,
      reason: tr("No confident match in the catalogue or the preview providers.", "هیچ هم‌مطابقتی در کاتالوگ یا پیش‌نمایش‌ها پیدا نشد."),
    });
  }
  return rows.map((row) => {
    const retry = retried[row.key];
    if (retry?.track) {
      return {
        ...row,
        title: retry.track.title,
        artist: retry.track.artist?.name ?? row.artist,
        durationMs: trackDurationMs(retry.track),
        artwork: artworkFor(retry.track),
        status: retry.track.source === "tapseda" ? "catalogue" : "preview",
        track: retry.track,
        reason: null,
      };
    }
    return row;
  });
}

export default function ImportWidget({ data }: { data: AppData }) {
  const platform = usePlatform();
  const [localUrl, setLocalUrl] = useState(data.importing.url);
  const [retried, setRetried] = useState<Record<string, RetryState>>({});
  const retryAbortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      retryAbortRef.current?.abort();
    },
    [],
  );

  const importing = data.importing;
  const isMobile = platform === "mobile";

  useEffect(() => {
    if (importing.url && importing.url !== localUrl) setLocalUrl(importing.url);
    // Only follow programmatic URL changes; typing stays local until submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importing.url]);

  const provider = detectProvider(importing.url) ?? detectProvider(localUrl);
  const meta = provider ? PROVIDER_META[provider] : null;
  const accent = meta?.color ?? "var(--accent)";

  const result = importing.result;
  const rows = useMemo(() => buildRows(result, retried), [result, retried]);

  const matched = rows.filter((row) => row.status !== "failed").length;
  const previews = rows.filter((row) => row.status === "preview").length;
  const unmatched = rows.filter((row) => row.status === "failed").length;

  const totalRows = importing.progress?.total ?? 0;
  const doneRows = importing.progress?.done ?? 0;
  const progress = totalRows > 0 ? Math.min(1, doneRows / totalRows) : 0;

  const phaseText = (() => {
    if (importing.error) return importing.error;
    switch (importing.phase) {
      case "resolving":
        return tr("Reading the playlist from the provider…", "در حال خواندن پلی‌لیست از ارائه‌دهنده…");
      case "matching":
        return tr("Matching every row against the TapSeda catalogue…", "در حال تطبیق همه‌ی ردیف‌ها با کاتالوگ تپ‌صدا…");
      case "acquiring":
        return tr("Acquiring 30-second previews for the remaining rows…", "در حال آماده‌سازی پیش‌نمایش‌های ۳۰ ثانیه برای ردیف‌های باقی‌مانده…");
      case "done":
        return tr("Import complete.", "وارد کردن کامل شد.");
      case "queued":
        return tr("Queued…", "در صف قرار گرفت…");
      default:
        return tr("Working on it…", "در حال کار…");
    }
  })();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = localUrl.trim();
    if (!value || importing.loading) return;
    setRetried({});
    data.setImportUrl(value);
    data.runImport(value);
  };

  const retryRow = async (row: ImportRow) => {
    const url = importing.url.trim();
    if (!url || row.index === null || retried[row.key]?.pending) return;
    setRetried((current) => ({ ...current, [row.key]: { pending: true, track: null, error: null } }));
    try {
      retryAbortRef.current?.abort();
      const controller = new AbortController();
      retryAbortRef.current = controller;
      const job = await startImportJob(url, provider ?? "spotify", null, row.index);
      const latest = await awaitImportJob(job.id, undefined, undefined, controller.signal);
      const track = latest.status === "done" ? latest.result?.tracks[0] ?? null : null;
      if (track) data.addImportedTrack(track);
      setRetried((current) => ({
        ...current,
        [row.key]: { pending: false, track, error: track ? null : tr("Still no confident match.", "هنوز هم‌مطابقت مطمئنی پیدا نشد.") },
      }));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setRetried((current) => ({
        ...current,
        [row.key]: {
          pending: false,
          track: null,
          error: error instanceof Error && error.message ? error.message : tr("The retry could not be completed.", "تلاش دوباره برای این ردیف کامل نشد."),
        },
      }));
    }
  };

  const statusBadge = (row: ImportRow) => {
    const retry = retried[row.key];
    if (retry?.pending) {
      return (
        <span className="badge badge-neutral">
          <Loader2 size={10} className="animate-spin" /> {tr("Retrying", "تلاش مجدد")}
        </span>
      );
    }
    if (row.status === "catalogue") {
      return (
        <span className="badge" style={{ background: "rgba(74, 222, 128, 0.12)", color: "var(--success)" }}>
          <Check size={10} /> {tr("Available", "قابل پخش")}
        </span>
      );
    }
    if (row.status === "preview") {
      return (
        <span className="badge" style={{ background: meta?.soft ?? "var(--accent-soft)", color: accent }}>
          <Check size={10} /> {tr("Downloaded · 30s", "دانلود شد · ۳۰ ثانیه")}
        </span>
      );
    }
    return (
      <span className="badge" style={{ background: "rgba(248, 113, 113, 0.12)", color: "var(--danger)" }}>
        <XCircle size={10} /> {tr("Failed", "ناموفق")}
      </span>
    );
  };

  return (
    <section
      className={`glass-panel screen-enter min-w-0 ${isMobile ? "p-4" : "p-5 sm:p-6"}`}
      aria-label={tr("Import a playlist", "ورود به پلی‌لیست")}
      data-testid="import-widget"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors duration-300"
          style={{ background: meta?.soft ?? "rgba(139, 92, 246, 0.14)", color: accent }}
        >
          <Music2 size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={isMobile ? "text-[15px] font-semibold" : "text-[16px] font-semibold"}>{tr("Import a playlist", "ورود به پلی‌لیست")}</h3>
            {meta ? (
              <span
                className="badge"
                style={{ background: meta.soft, color: meta.color, borderColor: "rgba(255,255,255,0.07)" }}
              >
                {meta.label}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">
            {tr(
              "Public Spotify or SoundCloud playlists, matched against the catalogue. Unmatched rows are listed, never invented.",
              "پلی‌لیست‌های عمومی اسپاتیفای یا ساندکلاد، مطابق با کاتالوگ. ردیف‌های نامطابق فهرست می‌شوند، هرگز از خود ساخته نمی‌شوند.",
            )}
          </p>
        </div>
      </div>

      <form className={`mt-4 flex gap-2 ${isMobile ? "flex-col" : "flex-row"}`} onSubmit={submit}>
        <input
          className="search-pill h-10 min-w-0 flex-1 px-3 text-[12px]"
          style={provider ? { borderColor: `${accent}55` } : undefined}
          value={localUrl}
          onChange={(event) => setLocalUrl(event.target.value)}
          placeholder={tr("Spotify or SoundCloud playlist link", "لینک پلی‌لیست از Spotify یا SoundCloud")}
          aria-label={tr("Playlist URL", "آدرس پلی‌لیست")}
          disabled={importing.loading}
        />
        <button type="submit" className="btn btn-primary h-10 px-4" disabled={importing.loading}>
          {importing.loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {importing.loading ? tr("Importing…", "در حال وارد کردن…") : tr("Import", "وارد کن")}
        </button>
      </form>

      {!importing.loading && !result && !importing.error && provider ? (
        <p className="mt-2 text-[11px] text-text-muted">
          {tr(`${meta?.label} link detected. Every row is checked against the catalogue before anything is added.`, `${meta?.label} تشخیص داده شد. همه‌ی ردیف‌ها پیش از افزودن با کاتالوگ بررسی می‌شوند.`)}
        </p>
      ) : null}

      {importing.error && !result ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/[0.06] px-3 py-2.5">
          <CircleAlert size={14} className="mt-0.5 shrink-0 text-danger" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] leading-relaxed text-text-primary">{importing.error}</p>
            {importing.url ? (
              <button
                type="button"
                className="mt-1.5 text-[11.5px] font-medium text-accent-hover"
                onClick={() => data.runImport(importing.url)}
              >
                {tr("Try again", "تلاش دوباره")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {importing.loading ? (
        <div className="mt-4 rounded-xl border border-border-subtle bg-white/[0.02] p-3">
          <div className="flex items-center gap-2 text-[12px] text-text-secondary" aria-live="polite">
            <span className="relative flex h-2 w-2 shrink-0">
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                style={{ background: accent }}
              />
              <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: accent }} />
            </span>
            <span className="min-w-0 flex-1 truncate">{phaseText}</span>
            {totalRows > 0 ? (
              <span className="shrink-0 text-[11px] font-medium text-text-muted">{Math.round(progress * 100)}%</span>
            ) : null}
          </div>
          <div className="progress-track mt-3">
            <div
              className="progress-fill"
              style={{ width: `${Math.max(3, progress * 100)}%`, background: accent }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-text-muted">
            {totalRows > 0 ? tr(`${doneRows} of ${totalRows} rows ready`, `${doneRows} از ${totalRows} ردیف آماده است`) : tr("Preparing the playlist…", "در حال آماده‌سازی پلی‌لیست…")}
          </p>
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 border-t border-border-subtle pt-4">
          <div className="flex items-start gap-3">
            {result.cover_url ? (
              <img
                src={result.cover_url}
                alt=""
                className="h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-16"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl sm:h-16 sm:w-16"
                style={{ background: meta?.soft ?? "var(--ink-3)", color: accent }}
              >
                <Disc3 size={22} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-text-primary">{result.name}</p>
              <p className="mt-0.5 truncate text-[12px] text-text-secondary">
                {result.creator ? tr(`By ${result.creator} · `, `ساخته‌ی ${result.creator} · `) : ""}
                {matched} {tr("of", "از")} {result.total} {tr("tracks matched", "قطعه مطابقت داشت")}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold text-text-primary">{matched}</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">{tr("Matched", "مطابقت")}</p>
            </div>
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold" style={{ color: accent }}>
                {previews}
              </p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">{tr("Preview", "پیش‌نمایش")}</p>
            </div>
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold text-text-primary">{unmatched}</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">{tr("Unmatched", "بدون مطابقت")}</p>
            </div>
          </div>
        </div>
      ) : null}

      {result && rows.length > 0 ? (
        <ul className={`mt-4 space-y-1 overflow-y-auto pr-1 ${isMobile ? "max-h-64" : "max-h-80"}`}>
          {rows.map((row) => {
            const duration = formatDuration(row.durationMs);
            return (
              <li
                key={row.key}
                className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-200 hover:bg-white/[0.04]"
                style={{ background: "rgba(255,255,255,0.02)" }}
              >
                {row.artwork ? (
                  <img
                    src={row.artwork}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      background: row.status === "failed" ? "rgba(248,113,113,0.10)" : meta?.soft ?? "var(--ink-3)",
                      color: row.status === "failed" ? "var(--danger)" : accent,
                    }}
                  >
                    <Music2 size={14} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-text-primary">{row.title}</p>
                  <p className="truncate text-[11px] text-text-secondary">{row.artist}</p>
                  {retried[row.key]?.error ? (
                    <p className="truncate text-[10.5px] text-danger">{retried[row.key].error}</p>
                  ) : null}
                </div>
                {duration ? (
                  <span className="hidden shrink-0 items-center gap-1 text-[10.5px] text-text-muted sm:flex">
                    <Clock3 size={10} /> {duration}
                  </span>
                ) : null}
                {statusBadge(row)}
                {row.status === "failed" ? (
                  <button
                    type="button"
                    className="icon-button h-8 w-8 shrink-0"
                    onClick={() => void retryRow(row)}
                    disabled={retried[row.key]?.pending || row.index === null}
                    aria-label={tr(`Retry ${row.title}`, `تلاش دوباره برای ${row.title}`)}
                    title={tr("Retry this row", "تلاش دوباره برای این ردیف")}
                  >
                    <RefreshCw size={13} className={retried[row.key]?.pending ? "animate-spin" : undefined} />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {result ? (
        <p className="mt-3 text-[11.5px] leading-relaxed text-text-muted">
          {unmatched > 0 ? (
            <>
              <CircleAlert size={12} className="mr-1 inline" /> {tr(`${unmatched} rows could not be confirmed and were not substituted with similar songs. Previews are 30-second clips from legal public APIs.`, `${unmatched} ردیف تأیید نشد و با آهنگ‌های مشابه جایگزین نشد. پیش‌نمایش‌ها کلیپ‌های ۳۰ ثانیه‌ای از APIهای عمومی قانونی هستند.`)}
            </>
          ) : (
            <>{tr("Every row was matched. Previews are 30-second clips from legal public APIs.", "همه‌ی ردیف‌ها مطابقت داشتند. پیش‌نمایش‌ها کلیپ‌های ۳۰ ثانیه‌ای از APIهای عمومی قانونی هستند.")}</>
          )}
        </p>
      ) : null}
    </section>
  );
}
