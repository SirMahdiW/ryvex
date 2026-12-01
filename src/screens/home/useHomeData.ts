import { usePlayer } from "../../context/PlayerContext";
import { useUser } from "../../context/UserContext";
import type { AppData, Track } from "../../types";
import { formatLongTime } from "../../types";

/**
 * Shared Home selectors. All three presentation layers read the same derived
 * data; only the composition differs.
 */
export function useHomeData(data: AppData) {
  const { play, currentTrack, isPlaying } = usePlayer();
  const { history, favorites, downloads } = useUser();

  const featured: Track | null = data.hotTracks[0] ?? null;
  const featuredActive = featured ? currentTrack?.id === featured.id : false;
  const historyTracks = history.map((entry) => entry.track);
  const listenSeconds = history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0);

  const madeForYou = [
    { id: "mix-1", name: "Daily mix", tracks: data.hotTracks.slice(0, 10) },
    { id: "mix-2", name: "Late shift", tracks: data.hotTracks.slice(4, 14) },
    { id: "mix-3", name: "Deep catalogue", tracks: data.hotTracks.slice(8, 18) },
  ].filter((mix) => mix.tracks.length > 0);

  return {
    featured,
    featuredActive,
    isPlaying,
    currentTrack,
    trending: data.trends,
    recent: history.slice(0, 8),
    historyTracks,
    favorites,
    downloads,
    listenSeconds,
    listenLabel: formatLongTime(listenSeconds),
    madeForYou,
    playFeatured: () => featured && play(featured, data.hotTracks),
    playTrack: (track: Track, queue: Track[]) => play(track, queue),
  };
}
