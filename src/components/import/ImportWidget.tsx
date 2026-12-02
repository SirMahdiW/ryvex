import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Check, CircleAlert, Disc3, Loader2, Music2, RefreshCw, Sparkles, XCircle } from "lucide-react";
import { awaitImportJob, startImportJob } from "../../lib/dataClient";
import type { AppData } from "../../types";
import type { Track } from "../../types";
import { usePlatform } from "../../platform";
import { ProgressBar } from "../ui";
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

type ImportRowStatus = "available" | "acquired" | "failed";

interface ImportRow {
  key: string;
  title: string;
  artist: string;
  duration_ms: number | null;
  status: ImportRowStatus;
  track: Track | null;
  reason: string | null;
  index?: number;
}

function rowsFrom(result: AppData["importing"]["result"]): ImportRow[] {
  const rows: ImportRow[] = [];
  for (const track of result?.tracks ?? []) {
    rows.push({
      key: `track-${track.id}-${track.source}`,
      title: track.title,
      artist: track.artist.name,
      duration_ms: (track.duration_seconds ?? track.duration ?? 0) * 1000,
      status: track.source === "tapseda" ? "available" : "acquired",
      track,
      reason: null,
    });
  }
  for (const ref of result?.unmatched ?? []) {
    rows.push({
      key: `unmatched-${ref.title}-${ref.artist}`,
      title: ref.title,
      artist: ref.artist,
      duration_ms: ref.duration_ms,
      status: "failed",
      track: null,
      reason: "No confident match in the catalogue or the preview providers.",
      index: ref.index ?? undefined,
    });
  }
  return rows;
}

export default function ImportWidget({ data }: { data: AppData }) {
  const platform = usePlatform();
  const [localUrl, setLocalUrl] = useState(data.importing.url);
  const [retryingKey, setRetryingKey] = useState<string | null>(null);
  const [acquiredByKey, setAcquiredByKey] = useState<Record<string, Track>>({});

  const importing = data.importing;
  const provider = detectProvider(localUrl);
  const meta = provider ? PROVIDER_META[provider] : null;
  const accent = meta?.color ?? "var(--accent)";

  const result = importing.result;
  const rows = useMemo<ImportRow[]>(() => {
    if (!result) return [];
    const tracked = new Map<string, ImportRow>();
    const merged: ImportRow[] = [];
    for (const row of rowsFrom(result)) {
      tracked.set(row.key, row);
      merged.push(row);
    }
    for (const track of Object.values(acquiredByKey)) {
      const row = tracked.get(`track-${track.id}-${track.source}`);
      if (row) {
        row.status = track.source === "tapseda" ? "available" : "acquired";
        row.track = track;
      }
    }
    return merged;
  }, [result, acquiredByKey]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = localUrl.trim();
    if (!value) return;
    data.setImportUrl(value);
    data.runImport(value);
  };

  const retryRow = async (row: ImportRow) => {
    const url = data.importing.url.trim();
    if (!url || retryingKey) return;
    const jobIndex = row.status === "failed" ? row.index ?? undefined : undefined;
    setRetryingKey(row.key);
    try {
      const job = await startImportJob(url, provider ?? "spotify", null, jobIndex ?? null);
      const latest = await awaitImportJob(job.id);
      const track = latest.status === "done" ? latest.result?.tracks[0] ?? null : null;
      if (track) {
        setAcquiredByKey((current) => ({
          ...current,
          [`track-${track.id}-${track.source}`]: track,
        }));
      }
    } catch {
      // The retry surfaced an error; the failed state stays visible.
    } finally {
      setRetryingKey(null);
    }
  };

  const phaseLabel = (() => {
    const phase = importing.phase;
    if (importing.error) return importing.error;
    if (phase === "resolving") return "Reading the playlist from the provider…";
    if (phase === "matching") return "Matching every row against the TapSeda catalogue…";
    if (phase === "acquiring") return "Acquiring previews from the free providers…";
    if (phase === "done") return "Import complete.";
    if (phase === "queued") return "Queued…";
    return "Working on it…";
  })();

  const progressValue =
    importing.progress && importing.progress.total > 0 ? Math.min(1, importing.progress.done / importing.progress.total) : 0;

  const statusPill = (status: ImportRowStatus) => {
    if (status === "available") {
      return (
        <span className="badge">
          <Check size={10} /> In catalogue
        </span>
      );
    }
    if (status === "acquired") {
      return (
        <span className="badge">
          <Check size={10} /> Acquired · 30s
        </span>
      );
    }
    return (
      <span className="badge badge-neutral">
        <XCircle size={10} /> Failed
      </span>
    );
  };

  const isMobile = platform === "mobile";

  return (
    <section
      className={`glass-panel ${isMobile ? "p-4" : "p-5 sm:p-6"}`}
      aria-label="Import a playlist"
      data-testid="import-widget"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          style={{ background: meta?.soft ?? "rgba(139, 92, 246, 0.14)", color: accent }}
        >
          <Music2 size={20} />
        </span>
        <div className="min-w-0">
          <h3 className={isMobile ? "text-[15px] font-semibold" : "text-[16px] font-semibold"}>Import a playlist</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">
            Public Spotify or SoundCloud playlists, matched against the catalogue. Unmatched rows are listed, never invented.
          </p>
        </div>
        {meta ? (
          <span
            className="badge ml-auto shrink-0"
            style={{ background: meta.soft, color: meta.color, borderColor: "rgba(255,255,255,0.07)" }}
          >
            {meta.label}
          </span>
        ) : null}
      </div>

      <form className={`mt-4 flex gap-2 ${isMobile ? "flex-col" : "flex-row"}`} onSubmit={submit}>
        <input
          className="search-pill h-10 min-w-0 flex-1 px-3 text-[12px]"
          style={provider ? { borderColor: `${accent}55` } : undefined}
          value={localUrl}
          onChange={(event) => setLocalUrl(event.target.value)}
          placeholder="Spotify or SoundCloud playlist link"
          aria-label="Playlist URL"
        />
        <button type="submit" className="btn btn-primary h-10 px-4" disabled={importing.loading}>
          {importing.loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          Import
        </button>
      </form>

      {importing.error ? <p className="mt-3 text-[12px] text-danger">{importing.error}</p> : null}

      {importing.loading ? (
        <div className="mt-4">
          <div className="flex items-center gap-2 text-[12px] text-text-secondary">
            <Loader2 size={13} className="animate-spin" style={{ color: accent }} />
            <span>{phaseLabel}</span>
          </div>
          <div className="mt-3">
            <ProgressBar value={progressValue} />
          </div>
          <p className="mt-1.5 text-[11px] text-text-muted">
            {importing.progress && importing.progress.total > 0
              ? `${importing.progress.done} of ${importing.progress.total} rows handled`
              : "Preparing the playlist…"}
          </p>
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 border-t border-border-subtle pt-4">
          <div className="flex items-start gap-3">
            <span
              className="art-frame h-14 w-14 shrink-0 sm:h-16 sm:w-16"
              style={{ background: meta ? `${meta.color}26` : "var(--ink-3)" }}
            >
              <span className="flex h-full w-full items-center justify-center" style={{ color: accent }}>
                <Disc3 size={22} />
              </span>
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-text-primary">{result.name}</p>
              <p className="mt-0.5 text-[12px] text-text-secondary">
                {meta?.label ?? "Provider"} · {result.tracks.length} of {result.total} tracks matched
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold text-text-primary">{result.tracks.length}</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">Imported</p>
            </div>
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold" style={{ color: accent }}>
                {result.tracks.filter((track) => track.source !== "tapseda").length}
              </p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">Acquired</p>
            </div>
            <div className="glass-soft px-3 py-2">
              <p className="text-[15px] font-semibold text-text-primary">{result.unmatched.length}</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-text-muted">Unmatched</p>
            </div>
          </div>
        </div>
      ) : null}

      {result && rows.length > 0 ? (
        <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto pr-1">
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex items-center gap-3 rounded-xl px-2 py-2"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <span
                className="art-frame h-9 w-9 shrink-0"
                style={{ background: meta ? `${meta.color}22` : "var(--ink-3)" }}
              >
                <span className="flex h-full w-full items-center justify-center" style={{ color: accent }}>
                  <Music2 size={14} />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium text-text-primary">{row.title}</p>
                <p className="truncate text-[11px] text-text-secondary">{row.artist}</p>
              </div>
              {statusPill(row.status)}
              {row.status === "failed" ? (
                <button
                  type="button"
                  className="icon-button h-9 w-9 shrink-0"
                  onClick={() => void retryRow(row)}
                  disabled={retryingKey !== null}
                  aria-label={`Retry ${row.title}`}
                >
                  <RefreshCw size={13} className={retryingKey === row.key ? "animate-spin" : undefined} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {!importing.loading && result && result.unmatched.length > 0 ? (
        <p className="mt-3 text-[11.5px] leading-relaxed text-text-muted">
          <CircleAlert size={12} className="mr-1 inline" /> {result.unmatched.length} row(s) could not be confirmed and were
          not substituted with similar songs.
        </p>
      ) : null}
    </section>
  );
}
