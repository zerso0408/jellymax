import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";

/**
 * Picks the episode a series-level Play action should target.
 *
 * Episodes must be supplied in playback order. A resumable episode wins,
 * then the first unplayed episode after the last played one, as Jellyfin's
 * Next Up goes on: an episode skipped early on is not where the user is
 * (the series page offered S4:E11 while Next Up offered S8:E6). With nothing
 * unplayed after it, the first unplayed episode, then the first episode when
 * the series is complete.
 */
export const getSeriesPlaybackTarget = (
  episodes: readonly BaseItemDto[],
): BaseItemDto | undefined => {
  const resumable = episodes.find(
    (episode) =>
      !episode.UserData?.Played &&
      (episode.UserData?.PlaybackPositionTicks ?? 0) > 0,
  );
  if (resumable) return resumable;

  const lastPlayed = episodes.findLastIndex(
    (episode) => episode.UserData?.Played === true,
  );
  return (
    episodes
      .slice(lastPlayed + 1)
      .find((episode) => !episode.UserData?.Played) ??
    episodes.find((episode) => !episode.UserData?.Played) ??
    episodes[0]
  );
};
