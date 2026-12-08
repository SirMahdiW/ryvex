import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import TrackCard from "./TrackCard";
import { SectionHeading } from "./ui";
import { getRelatedTracks } from "../lib/dataClient";
import { usePlayer } from "../context/PlayerContext";
import type { Track } from "../types";
import { trackTitle } from "../types";
import { localized, tr } from "../lib/i18n";

/**
 * "More like this" shelf. Built from the track the listener is playing: same
 * artists first, then tracks that share a tag, so the shelf keeps momentum
 * instead of repeating the current list.
 */
export default function SuggestedShelf({
  seed,
  mobile = false,
  limit = 10,
  title,
}: {
  seed: Track | null;
  mobile?: boolean;
  limit?: number;
  title?: string;
}) {
  const { play, currentTrack, isPlaying, toggle } = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!seed) {
      setTracks([]);
      return;
    }
    let alive = true;
    setLoading(true);
    getRelatedTracks(seed, limit)
      .then((next) => {
        if (alive) setTracks(next);
      })
      .catch(() => {
        if (alive) setTracks([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [seed?.id, limit]);

  if (!seed) return null;
  if (!loading && tracks.length === 0) return null;

  const heading =
    title ?? tr(`Suggested from “${trackTitle(seed)}”`, `پیشنهاد بر اساس «${trackTitle(seed)}»`);

  return (
    <section aria-label={heading}>
      <SectionHeading hint={tr(`In the mood for ${localized(seed.artist?.name, seed.artist?.farsi_name) || tr("this track", "این آهنگ")}`, `هم‌حال‌وهوایی ${localized(seed.artist?.name, seed.artist?.farsi_name) || tr("this track", "این آهنگ")}`)}>        {heading}
      </SectionHeading>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-[12.5px] text-text-secondary">
          <Loader2 size={15} className="animate-spin" /> {tr("Building suggestions…", "در حال چیدن پیشنهادها…")}
        </div>
      ) : mobile ? (
        <div className="shelf no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {tracks.map((track) => {
            const active = currentTrack?.id === track.id;
            return (
              <div key={track.id} className="w-[142px] shrink-0">
                <TrackCard
                  track={track}
                  active={active}
                  playing={active && isPlaying}
                  onPlay={() => (active ? toggle() : play(track, tracks))}
                  compact
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="shelf grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tracks.slice(0, 10).map((track) => {
            const active = currentTrack?.id === track.id;
            return (
              <TrackCard
                key={track.id}
                track={track}
                active={active}
                playing={active && isPlaying}
                onPlay={() => (active ? toggle() : play(track, tracks))}
              />
            );
          })}
        </div>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-text-muted">
        <Sparkles size={12} /> {tr("Suggestions keep playing automatically when the queue ends.", "پیشنهادها با پایان صف، خودکار ادامه پیدا می‌کنند.")}
      </p>
    </section>
  );
}
