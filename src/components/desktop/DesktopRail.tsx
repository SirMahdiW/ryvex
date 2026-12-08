import { ArrowUpRight, AudioLines, Play } from "lucide-react";
import { usePlayer } from "../../context/PlayerContext";
import { useNav } from "../../context/NavContext";
import type { AppData } from "../../types";
import { formatTime, trackTitle } from "../../types";
import { Cover } from "../ui";
import { LikeButton, SeekBar, TransportControls } from "../player/Transport";
import { localized, tr } from "../../lib/i18n";

export default function DesktopRail({ data }: { data: AppData }) {
  const { currentTrack, queue, isPlaying, play, seek } = usePlayer();
  const { navigate } = useNav();

  const upNext = queue.filter((track) => track.id !== currentTrack?.id).slice(0, 6);
  const suggestion = currentTrack ? null : data.hotTracks[0] ?? null;

  return (
    <aside className="app-rail">
      <div className="flex h-12 items-center justify-between border-b border-border-subtle px-4">
        <p className="kicker">{tr("Playing", "در حال پخش")}</p>
        <button type="button" className="icon-button h-7 w-7" onClick={() => navigate("nowplaying")} aria-label={tr("Open full player", "باز کردن پخش‌کننده‌ی کامل")}>
          <ArrowUpRight size={14} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {currentTrack ? (
          <>
            <div className="relative mx-auto w-full max-w-[268px]">
              <div
                className="absolute -inset-4 rounded-[26px] opacity-40 blur-2xl transition-opacity"
                style={{ background: "radial-gradient(circle, var(--accent-glow), transparent 70%)", opacity: isPlaying ? 0.5 : 0.18 }}
              />
              <Cover
                track={currentTrack}
                size="large"
                className="jalebi-cover relative aspect-square w-full"
                rounded="rounded-[18px]"
                alt={tr(`${trackTitle(currentTrack)} artwork`, `کاور ${trackTitle(currentTrack)}`)}
              />
            </div>

            <div className="mt-5 flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <button type="button" className="block max-w-full truncate text-left text-[16px] font-semibold tracking-[-0.02em]" onClick={() => navigate("album", currentTrack.slug)}>
                  {trackTitle(currentTrack)}
                </button>
                <button
                  type="button"
                  className="mt-0.5 block max-w-full truncate text-left text-[12px] text-text-secondary transition-colors hover:text-text-primary"
                  onClick={() => navigate("artist", currentTrack.artist.slug)}
                >
                  {localized(currentTrack.artist.name, currentTrack.artist.farsi_name)}
                </button>
              </div>
              <LikeButton size={15} />
            </div>

            <div className="mt-4">
              <SeekBar />
            </div>

            <div className="mt-3">
              <TransportControls size="sm" />
            </div>

            <div className="mt-4 flex items-center justify-between text-[10.5px] text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <AudioLines size={12} />
                {currentTrack.listen_access === "preview" ? tr("Preview", "پیش‌نمایش") : tr("Full stream", "استریم کامل")}
              </span>
              <span className="font-mono">{formatTime(currentTrack.duration_seconds ?? 0)}</span>
            </div>
          </>
        ) : (
          <div className="rounded-[16px] border border-border-subtle bg-white/[0.02] p-5">
            <p className="text-[14px] font-medium">{tr("Nothing is playing", "چیزی در حال پخش نیست")}</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
              {tr("Start from the suggestion below, or after picking a track press", "از پیشنهاد پایین شروع کن، یا بعد از انتخاب آهنگ کلید")} <span className="font-mono text-text-primary">Space</span> {tr(".", "را بزن.")}
            </p>
            {suggestion ? (
              <button
                type="button"
                className="mt-4 flex w-full items-center gap-3 rounded-[12px] border border-border-subtle p-2.5 text-left transition-colors hover:border-border-strong hover:bg-white/[0.03]"
                onClick={() => play(suggestion, data.hotTracks)}
              >
                <Cover track={suggestion} size="thumbnail" className="h-11 w-11" rounded="rounded-[8px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium">{trackTitle(suggestion)}</span>
                  <span className="block truncate text-[11px] text-text-muted">{localized(suggestion.artist.name, suggestion.artist.farsi_name)}</span>
                </span>
                <span className="play-fab h-8 w-8">
                  <Play size={13} fill="currentColor" />
                </span>
              </button>
            ) : null}
          </div>
        )}

        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between">
            <p className="kicker">{tr("Next in queue", "بعدی در صف")}</p>
            <button type="button" className="text-[10.5px] text-text-muted transition-colors hover:text-text-primary" onClick={() => navigate("queue")}>
              {tr("Edit", "ویرایش")}
            </button>
          </div>
          {upNext.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-border-subtle px-3 py-4 text-[11.5px] leading-relaxed text-text-muted">
              {tr("The queue is empty. Play a track and choose Add to queue from any row's menu.", "صف خالی است. یک آهنگ پخش کن و از منوی هر ردیف «افزودن به صف» را بزن.")}
            </p>
          ) : (
            <ul className="flex flex-col">
              {upNext.map((track) => (
                <li key={track.id}>
                  <button
                    type="button"
                    className="group flex w-full items-center gap-2.5 rounded-[8px] px-1.5 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                    onClick={() => {
                      const index = queue.findIndex((item) => item.id === track.id);
                      if (index >= 0) seek(0);
                      play(track, queue);
                    }}
                  >
                    <Cover track={track} size="thumbnail" className="h-9 w-9" rounded="rounded-[6px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-text-secondary group-hover:text-text-primary">{trackTitle(track)}</span>
                      <span className="block truncate text-[10.5px] text-text-muted">{localized(track.artist.name, track.artist.farsi_name)}</span>
                    </span>
                    <span className="font-mono text-[10px] text-text-muted">{formatTime(track.duration_seconds ?? 0)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-7 rounded-[12px] border border-border-subtle p-3">
          <p className="kicker mb-2">{tr("Genres", "ژانرها")}</p>
          <div className="flex flex-wrap gap-1.5">
            {data.categories.slice(0, 6).map((category) => (
              <button key={category.slug} type="button" className="chip h-7 text-[10.5px]" onClick={() => navigate("category", category.slug)}>
                {localized(category.name, category.farsi_name)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
