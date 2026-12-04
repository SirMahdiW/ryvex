import { useCallback, useMemo } from "react";
import { usePlayer } from "../../context/PlayerContext";
import { useUser } from "../../context/UserContext";
import { tr, useLanguage } from "../../lib/i18n";
import type { AppData, Track } from "../../types";
import { formatLongTime } from "../../types";

/**
 * Shared Home selectors. All three presentation layers read the same derived
 * data; only the composition differs.
 *
 * Everything derived is memoised: the history list can hold 120 entries and
 * Home re-renders on every playback and download update, so rebuilding these
 * arrays per render was pure main-thread work on the phone.
 */
export function useHomeData(data: AppData) {
  const { play, currentTrack, isPlaying } = usePlayer();
  const { history, favorites, downloads } = useUser();
  const { lang } = useLanguage();

  const featured: Track | null = data.hotTracks[0] ?? null;
  const featuredActive = featured ? currentTrack?.id === featured.id : false;

  const historyTracks = useMemo(() => history.map((entry) => entry.track), [history]);
  const listenSeconds = useMemo(
    () => history.reduce((sum, entry) => sum + (entry.track.duration_seconds ?? 0), 0),
    [history],
  );
  const recent = useMemo(() => history.slice(0, 8), [history]);

  const madeForYou = useMemo(() => {
    const hot = data.hotTracks;
    return [
      { id: "mix-1", name: tr("Daily mix", "میکس روزانه"), tracks: hot.slice(0, 10) },
      { id: "mix-2", name: tr("Late shift", "شیفت شب"), tracks: hot.slice(4, 14) },
      { id: "mix-3", name: tr("Deep catalogue", "آرشیو عمیق"), tracks: hot.slice(8, 18) },
    ].filter((mix) => mix.tracks.length > 0);
    // `lang` is a dependency so the mix names follow a language switch.
  }, [data.hotTracks, lang]);

  const playFeatured = useCallback(() => {
    if (featured) play(featured, data.hotTracks);
  }, [featured, play, data.hotTracks]);

  const playTrack = useCallback((track: Track, queue: Track[]) => play(track, queue), [play]);

  return useMemo(
    () => ({
      featured,
      featuredActive,
      isPlaying,
      currentTrack,
      trending: data.trends,
      recent,
      historyTracks,
      favorites,
      downloads,
      listenSeconds,
      listenLabel: formatLongTime(listenSeconds),
      madeForYou,
      playFeatured,
      playTrack,
    }),
    [
      featured,
      featuredActive,
      isPlaying,
      currentTrack,
      data.trends,
      recent,
      historyTracks,
      favorites,
      downloads,
      listenSeconds,
      madeForYou,
      playFeatured,
      playTrack,
    ],
  );
}
