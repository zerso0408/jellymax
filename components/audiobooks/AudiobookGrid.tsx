import { FlashList } from "@shopify/flash-list";
import type React from "react";
import type { ReactElement } from "react";
import { View } from "react-native";
import { AudiobookCard } from "@/components/audiobooks/AudiobookCard";
import type { useAudiobookProgressMap } from "@/hooks/useAudiobookLibrary";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import type { Audiobook } from "@/utils/audiobooks/books";

const MIN_CARD_WIDTH = 110;
const GRID_PADDING = 16;
const GRID_GAP = 14;

interface Props {
  books: Audiobook[];
  progress: ReturnType<typeof useAudiobookProgressMap>;
  libraryId?: string;
  bottomInset: number;
  refreshControl?: ReactElement;
  emptyComponent?: ReactElement;
}

/** Audiobooks in as many columns as the page has room for, beside the web sidebar too. */
export const AudiobookGrid: React.FC<Props> = ({
  books,
  progress,
  libraryId,
  bottomInset,
  refreshControl,
  emptyComponent,
}) => {
  const { listWidth } = useSidebarPane();
  const columns = Math.max(
    2,
    Math.floor(
      (listWidth - GRID_PADDING * 2 + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP),
    ),
  );
  const cardWidth =
    (listWidth - GRID_PADDING * 2 - GRID_GAP * (columns - 1)) / columns;

  return (
    <FlashList
      data={books}
      numColumns={columns}
      key={columns}
      keyExtractor={(book) => book.id}
      keyboardDismissMode='on-drag'
      contentContainerStyle={{
        paddingHorizontal: GRID_PADDING - GRID_GAP / 2,
        paddingBottom: bottomInset,
      }}
      refreshControl={refreshControl}
      ListEmptyComponent={emptyComponent}
      renderItem={({ item: book }) => {
        const entry = progress.get(book.id);
        return (
          <View style={{ paddingHorizontal: GRID_GAP / 2, marginBottom: 18 }}>
            <AudiobookCard
              book={book}
              width={cardWidth}
              libraryId={libraryId}
              progress={entry?.fraction}
              finished={entry?.point.finished}
              secondsLeft={entry ? entry.duration - entry.listened : undefined}
            />
          </View>
        );
      }}
    />
  );
};
