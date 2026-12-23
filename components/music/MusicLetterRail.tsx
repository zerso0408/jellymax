import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { AlphabetRail } from "@/components/library/AlphabetRail";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSidebarPane } from "@/hooks/useSidebarPane";

/** The room a music list keeps on its right for the rail: its 16 and a gap. */
export const MUSIC_RAIL_GUTTER = 28;

/**
 * The library's letter rail beside a music list (albums, artists): the same
 * index, swell and bubble as the films have, down the right edge.
 */
export const MusicLetterRail: React.FC<{
  active: string | null;
  onSelect: (letter: string) => void;
}> = ({ active, onSelect }) => {
  const insets = useSafeAreaInsets();
  const { scrollbarWidth } = useSidebarPane();
  return (
    <AlphabetRail
      active={active}
      onSelect={onSelect}
      style={{
        top: 0,
        bottom: insets.bottom,
        right: insets.right + scrollbarWidth,
      }}
    />
  );
};

/** What the rail's list hands its FlashList: paging both ways and the top row. */
export const letterListProps = (pages: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  hasPreviousPage: boolean;
  isFetchingPreviousPage: boolean;
  fetchPreviousPage: () => unknown;
  canJump: boolean;
  onScrollBeginDrag: () => void;
  onViewableItemsChanged: (info: {
    viewableItems: { item: BaseItemDto; index: number | null }[];
  }) => void;
}) => ({
  onEndReached: () => {
    if (pages.hasNextPage && !pages.isFetchingNextPage) pages.fetchNextPage();
  },
  onEndReachedThreshold: 0.5,
  // After a jump the titles ahead of the letter come in as the list is
  // scrolled back up, and stay where they belong.
  onStartReached: () => {
    if (pages.hasPreviousPage && !pages.isFetchingPreviousPage)
      pages.fetchPreviousPage();
  },
  onStartReachedThreshold: 1,
  onScrollBeginDrag: pages.onScrollBeginDrag,
  onViewableItemsChanged: pages.canJump
    ? pages.onViewableItemsChanged
    : undefined,
});
