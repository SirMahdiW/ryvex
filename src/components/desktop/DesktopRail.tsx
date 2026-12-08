import { useState } from "react";
import { ArrowUpRight, AudioLines, Clock3, Play, X } from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { useNav } from "../../context/NavContext";
import type { AppData } from "../../types";
import { formatTime, trackTitle } from "../../types";
import { Cover } from "../ui";
import { LikeButton, SeekBar, TransportControls } from "../player/Transport";
import { localized, num, tr } from "../../lib/i18n";

export default function DesktopRail({ data, onClose }: { data: AppData; onClose: () => void }) {
  const { currentTrack, queue, isPlaying, play, seek } = usePlayer();
  const { navigate } = useNav();
  const [tab, setTab] = useState<"now" | "queue">("now");

  const upNext = queue.filter((track) => track.id !== currentTrack?.id).slice(0, 12);
  const suggestion = currentTrack ? null : data.hotTracks[0] ?? null;

  return (
    <aside className="desk-rail" aria-label={tr("Now playing", "در حال پخش")}>
      <div className="desk-rail-head">
        <div className="desk-rail-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "now"}
            className="desk-rail-tab"
            data-active={tab === "now"}
            onClick={() => setTab("now")}
          >
            {tr("Now playing", "در حال پخش")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "queue"}
            className="desk-rail-tab"
            data-active={tab === "queue"}
            onClick={() => setTab("queue")}
          >
            {tr("Queue", "صف")} {queue.length ? `· ${num(queue.length)}` : ""}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="desk-icon-btn"
            onClick={() => navigate("nowplaying")}
            aria-label={tr("Open the full player", "باز کردن پخش‌کننده‌ی کامل")}
            title={tr("Full player", "پخش‌کننده‌ی کامل")}
          >
            <ArrowUpRight size={15} />
          </button>
          <button
            type="button"
            className="desk-icon-btn"
            onClick={onClose}
            aria-label={tr("Close the panel", "بستن پنل")}
            title={tr("Close", "بستن")}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {tab === "now" ? (
          currentTrack ? (
            <>
              <div className="relative mx-auto w-full max-w-[270px]">
                <div
                  className="absolute -inset-6 rounded-[30px] blur-3xl transition-opacity duration-500"
                  style={{
                    background: "radial-gradient(circle, var(--accent-glow), transparent 72%)",
                    opacity: isPlaying ? 0.42 : 0.16,
                  }}
                  aria-hidden="true"
                />
                <Cover
                  track={currentTrack}
                  size="large"
                  className="relative aspect-square w-full"
                  rounded="rounded-[12px]"
                  alt={tr(`${trackTitle(currentTrack)} artwork`, `کاور ${trackTitle(currentTrack)}`)}
                />
              </div>

              <div className="mt-5 flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    className="block max-w-full truncate text-left text-[17px] font-bold tracking-[-0.02em]"
                    onClick={() => navigate("album", currentTrack.slug)}
                  >
                    {trackTitle(currentTrack)}
                  </button>
                  <button
                    type="button"
                    className="mt-0.5 block max-w-full truncate text-left text-[12.5px] text-text-secondary transition-colors hover:text-text-primary"
                    onClick={() => navigate("artist", currentTrack.artist.slug)}
                  >
                    {localized(currentTrack.artist.name, currentTrack.artist.farsi_name)}
                  </button>
                </div>
                <LikeButton size={16} />
              </div>

              <div className="mt-4">
                <SeekBar />
              </div>
              <div className="mt-3">
                <TransportControls />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-[10.5px] text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <AudioLines size={12} />
                  {currentTrack.listen_access === "preview" ? tr("30s preview", "پیش‌نمایش ۳۰ ثانیه") : tr("Full stream", "استریم کامل")}
                </span>
                <span className="font-mono tabular-nums">{formatTime(currentTrack.duration_seconds ?? 0)}</span>
              </div>

              <div className="mt-6">
                <p className="desk-side-label !px-0">{tr("About this track", "درباره‌ی این آهنگ")}</p>
                <dl className="mt-1 space-y-1.5 text-[11.5px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">{tr("Plays", "پخش‌ها")}</dt>
                    <dd className="font-mono tabular-nums text-text-secondary">
                      {currentTrack.play_count != null ? num(currentTrack.play_count) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">{tr("Likes", "پسندها")}</dt>
                    <dd className="font-mono tabular-nums text-text-secondary">
                      {currentTrack.like_count != null ? num(currentTrack.like_count) : "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-text-muted">{tr("Released", "انتشار")}</dt>
                    <dd className="truncate font-mono tabular-nums text-text-secondary">
                      {currentTrack.release_date_shamsi ?? currentTrack.release_date ?? "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6">
                <p className="desk-side-label !px-0">{tr("More from this genre", "بیشتر از این سبک")}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {data.categories.slice(0, 6).map((category) => (
                    <button
                      key={category.slug}
                      type="button"
                      className="chip h-7 text-[10.5px]"
                      onClick={() => navigate("category", category.slug)}
                    >
                      {localized(category.name, category.farsi_name)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-[12px] border border-border-subtle bg-white/[0.02] p-5">
              <p className="text-[14px] font-semibold">{tr("Nothing is playing", "چیزی در حال پخش نیست")}</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
                {tr(
                  "Pick a track and it will dock here with controls, credits and the queue.",
                  "یک آهنگ انتخاب کن تا اینجا با کنترل‌ها، مشخصات و صف پخش بنشیند.",
                )}
              </p>
              {suggestion ? (
                <button
                  type="button"
                  className="mt-4 flex w-full items-center gap-3 rounded-[10px] border border-border-subtle p-2.5 text-left transition-colors hover:border-border-strong hover:bg-white/[0.03]"
                  onClick={() => play(suggestion, data.hotTracks)}
                >
                  <Cover track={suggestion} size="thumbnail" className="h-11 w-11" rounded="rounded-[8px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium">{trackTitle(suggestion)}</span>
                    <span className="block truncate text-[11px] text-text-muted">
                      {localized(suggestion.artist.name, suggestion.artist.farsi_name)}
                    </span>
                  </span>
                  <span className="play-fab h-8 w-8">
                    <Play size={13} fill="currentColor" />
                  </span>
                </button>
              ) : null}
            </div>
          )
        ) : upNext.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-border-subtle px-4 py-6 text-[12px] leading-relaxed text-text-muted">
            {tr(
              "The queue is empty. Play a track and use Add to queue from any row's menu.",
              "صف خالی است. یک آهنگ پخش کن و از منوی هر ردیف «افزودن به صف» را بزن.",
            )}
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <p className="desk-side-label !px-0">{tr("Up next", "بعدی‌ها")}</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[10.5px] text-text-muted transition-colors hover:text-text-primary"
                onClick={() => navigate("queue")}
              >
                <Clock3 size={11} /> {tr("Edit", "ویرایش")}
              </button>
            </div>
            <ul className="flex flex-col">
              {upNext.map((track, index) => (
                <li key={`${track.id}-${index}`}>
                  <button
                    type="button"
                    className="group flex w-full items-center gap-3 rounded-[8px] px-1.5 py-1.5 text-left transition-colors hover:bg-white/[0.05]"
                    onClick={() => {
                      const queueIndex = queue.findIndex((item) => item.id === track.id);
                      if (queueIndex >= 0) seek(0);
                      play(track, queue);
                    }}
                  >
                    <span className="w-4 shrink-0 text-center font-mono text-[10px] text-text-muted">{num(index + 1)}</span>
                    <Cover track={track} size="thumbnail" className="h-9 w-9" rounded="rounded-[6px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-text-secondary group-hover:text-text-primary">
                        {trackTitle(track)}
                      </span>
                      <span className="block truncate text-[10.5px] text-text-muted">
                        {localized(track.artist.name, track.artist.farsi_name)}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-text-muted">{formatTime(track.duration_seconds ?? 0)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
