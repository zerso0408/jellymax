import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useQueryClient } from "@tanstack/react-query";
import type React from "react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { SelectedOptions } from "@/components/ItemContent";
import { PlayButton } from "@/components/PlayButton";
import { Colors } from "@/constants/Colors";
import useDefaultPlaySettings from "@/hooks/useDefaultPlaySettings";
import { useItemQuery, useItemQueryOptions } from "@/hooks/useItemQuery";
import { useSettings } from "@/utils/atoms/settings";
import { getSeriesPlaybackTarget } from "@/utils/seriesPlaybackTarget";

const ACCENT = { primary: Colors.primary, text: "#FFFFFF" };

/** "S2:E4", as the episode rows name an episode. */
export const episodeCode = (episode: BaseItemDto): string =>
  `S${episode.ParentIndexNumber ?? 0}:E${episode.IndexNumber ?? 0}`;

/**
 * A series' Play: the episode to watch next (the one started, else the next
 * unwatched after the last watched, see getSeriesPlaybackTarget), played
 * straight from the series page with the same pill as a film's. It names the episode, and says resume for a started
 * one.
 */
export const SeriesPlayButton: React.FC<{
  episodes: BaseItemDto[];
  isOffline: boolean;
}> = ({ episodes, isOffline }) => {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const target = useMemo(() => getSeriesPlaybackTarget(episodes), [episodes]);

  // The episode with everything the player reads, as its own page fetches it:
  // the same key, so a request in flight is shared.
  const { data: full } = useItemQuery(target?.Id, isOffline, undefined, []);
  const queryClient = useQueryClient();
  const fullQuery = useItemQueryOptions(target?.Id, isOffline, undefined, []);
  const loadCompleteItem = useCallback(
    () => queryClient.fetchQuery(fullQuery),
    [queryClient, fullQuery],
  );

  const playItem = full ?? target;
  const defaults = useDefaultPlaySettings(playItem, settings);
  const selectedOptions = useMemo<SelectedOptions>(
    () => ({
      bitrate: defaults.defaultBitrate,
      mediaSource: defaults.defaultMediaSource ?? undefined,
      audioIndex: defaults.defaultAudioIndex,
      subtitleIndex: defaults.defaultSubtitleIndex ?? -1,
    }),
    [defaults],
  );

  if (!target || !playItem) return null;

  const started = (target.UserData?.PlaybackPositionTicks ?? 0) > 0;
  const title = t(
    started ? "item_card.resume_episode" : "item_card.play_episode",
    { episode: episodeCode(target) },
  );

  return (
    <View className='flex flex-row'>
      <PlayButton
        item={playItem}
        selectedOptions={selectedOptions}
        itemIsComplete={!!full}
        loadCompleteItem={loadCompleteItem}
        colors={ACCENT}
        solid
        title={title}
      />
    </View>
  );
};
