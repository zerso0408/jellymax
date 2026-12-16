import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import React, { useCallback } from "react";
import type { ViewInstance } from "react-native";
import { TVHorizontalList } from "@/components/tv/TVHorizontalList";
import { TVPosterCard } from "@/components/tv/TVPosterCard";

interface TVSeasonRowProps {
  seasons: BaseItemDto[];
  onSeasonPress: (season: BaseItemDto) => void;
  /** Setter for the first cover's ref, the focus guide's way down. */
  firstSeasonRefSetter?: (ref: ViewInstance | null) => void;
  horizontalPadding?: number;
}

/**
 * The seasons of a TV series page, a cover each, in place of a season picker:
 * a season opens its own page, with its overview and its episodes. A watched
 * season wears the green check, one with episodes left their count.
 */
export const TVSeasonRow: React.FC<TVSeasonRowProps> = ({
  seasons,
  onSeasonPress,
  firstSeasonRefSetter,
  horizontalPadding,
}) => {
  const renderItem = useCallback(
    ({ item: season, index }: { item: BaseItemDto; index: number }) => (
      <TVPosterCard
        item={season}
        orientation='vertical'
        onPress={() => onSeasonPress(season)}
        refSetter={index === 0 ? firstSeasonRefSetter : undefined}
        titleLines={1}
      />
    ),
    [firstSeasonRefSetter, onSeasonPress],
  );

  const keyExtractor = useCallback(
    (season: BaseItemDto, index: number) => season.Id ?? `season-${index}`,
    [],
  );

  return (
    <TVHorizontalList
      data={seasons}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      horizontalPadding={horizontalPadding}
    />
  );
};
